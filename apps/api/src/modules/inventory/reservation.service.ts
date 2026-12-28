import { prisma } from '../../lib/prisma';
import { randomUUID } from 'crypto';

export interface ReservationRequestItem {
  variantId: string;
  quantity: number;
}

export interface ReservationResultItem {
  id: string;
  reservationNumber: string;
  variantId: string;
  warehouseId: string;
  pool: 'ONLINE' | 'SHARED';
  quantity: number;
  status: 'PENDING';
  expiresAt: Date;
}

export class ReservationService {
  /**
   * Deterministic, transactionally-safe stock reservation with row-level locks.
   * Priority: ONLINE pool first, then SHARED pool. Wholesale pool is strictly protected.
   */
  async reserveStock(
    checkoutSessionId: string,
    items: ReservationRequestItem[],
    txClient?: any
  ): Promise<ReservationResultItem[]> {
    if (items.length === 0) {
      return [];
    }

    // Sort items by variantId ASC to guarantee global lock acquisition order (prevents deadlocks)
    const sortedItems = [...items].sort((a, b) => a.variantId.localeCompare(b.variantId));

    const runner = async (tx: any) => {
      const createdReservations: ReservationResultItem[] = [];
      const expirationDate = new Date(Date.now() + 15 * 60 * 1000); // 15-minute TTL

      for (const item of sortedItems) {
        let remainingNeeded = item.quantity;

        // Fetch eligible stock rows with FOR UPDATE pessimistic lock
        // Priority: ONLINE first, then SHARED
        const stockRows: Array<{
          id: string;
          warehouse_id: string;
          variant_id: string;
          pool: 'ONLINE' | 'SHARED';
          saleable_on_hand: number;
          reserved: number;
          committed: number;
          available: number;
        }> = await tx.$queryRaw`
          SELECT id, warehouse_id, variant_id, pool, saleable_on_hand, reserved, committed, available
          FROM stock_positions
          WHERE variant_id::text = ${item.variantId}
            AND pool::text IN ('ONLINE', 'SHARED')
          ORDER BY CASE WHEN pool::text = 'ONLINE' THEN 1 ELSE 2 END, id ASC
          FOR UPDATE
        `;

        const totalAvailable = stockRows.reduce((sum, row) => sum + row.available, 0);

        if (totalAvailable < item.quantity) {
          const err = new Error(
            `Insufficient stock for variant ${item.variantId}. Requested: ${item.quantity}, Available: ${totalAvailable}`
          );
          (err as any).statusCode = 409;
          (err as any).code = 'ERR_INSUFFICIENT_STOCK';
          throw err;
        }

        // Allocate across available rows
        for (const row of stockRows) {
          if (remainingNeeded <= 0) break;
          if (row.available <= 0) continue;

          const allocateQty = Math.min(remainingNeeded, row.available);
          const newReserved = row.reserved + allocateQty;
          const newAvailable = row.available - allocateQty;

          // Update stock position atomically
          await tx.$executeRaw`
            UPDATE stock_positions
            SET reserved = ${newReserved},
                available = ${newAvailable},
                updated_at = NOW()
            WHERE id::text = ${row.id}
          `;

          // Generate business reservation number
          const reservationNumber = `RES-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 8).toUpperCase()}`;

          // Create stock reservation record
          const reservation = await tx.stockReservation.create({
            data: {
              reservationNumber,
              checkoutSessionId,
              variantId: item.variantId,
              warehouseId: row.warehouse_id,
              pool: row.pool,
              quantity: allocateQty,
              status: 'PENDING',
              expiresAt: expirationDate,
            },
          });

          // Create immutable stock movement ledger entry
          const movementNumber = `MOV-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 8).toUpperCase()}`;
          await tx.stockMovement.create({
            data: {
              movementNumber,
              movementType: 'RESERVATION',
              variantId: item.variantId,
              destWarehouseId: row.warehouse_id,
              destPool: row.pool,
              quantity: allocateQty,
              referenceType: 'RESERVATION',
              referenceId: reservation.id,
              reason: 'Checkout temporary stock reservation (15m hold)',
            },
          });

          createdReservations.push({
            id: reservation.id,
            reservationNumber: reservation.reservationNumber,
            variantId: reservation.variantId,
            warehouseId: reservation.warehouseId,
            pool: reservation.pool as 'ONLINE' | 'SHARED',
            quantity: reservation.quantity,
            status: 'PENDING',
            expiresAt: reservation.expiresAt,
          });

          remainingNeeded -= allocateQty;
        }
      }

      return createdReservations;
    };

    if (txClient) {
      return runner(txClient);
    } else {
      return prisma.$transaction(runner, { timeout: 10000 });
    }
  }

  /**
   * Release reservation atomically and restore availability.
   * Idempotent: safe against duplicate release attempts.
   */
  async releaseReservation(reservationId: string, reason: string, txClient?: any): Promise<boolean> {
    const runner = async (tx: any) => {
      // Lock reservation row
      const reservations: Array<{
        id: string;
        variant_id: string;
        warehouse_id: string;
        pool: string;
        quantity: number;
        status: string;
      }> = await tx.$queryRaw`
        SELECT id, variant_id, warehouse_id, pool, quantity, status
        FROM stock_reservations
        WHERE id::text = ${reservationId}
        FOR UPDATE
      `;

      if (reservations.length === 0) return false;
      const res = reservations[0];

      // Only PENDING reservations can be released
      if (res.status !== 'PENDING') return false;

      // Update reservation status
      await tx.stockReservation.update({
        where: { id: res.id },
        data: {
          status: 'RELEASED',
          releasedReason: reason,
        },
      });

      // Lock stock position row and restore availability
      const positions: Array<{ id: string; reserved: number; available: number }> = await tx.$queryRaw`
        SELECT id, reserved, available
        FROM stock_positions
        WHERE variant_id::text = ${res.variant_id}
          AND warehouse_id::text = ${res.warehouse_id}
          AND pool::text = ${res.pool}
        FOR UPDATE
      `;

      if (positions.length > 0) {
        const pos = positions[0];
        const newReserved = Math.max(0, pos.reserved - res.quantity);
        const newAvailable = pos.available + res.quantity;

        await tx.$executeRaw`
          UPDATE stock_positions
          SET reserved = ${newReserved},
              available = ${newAvailable},
              updated_at = NOW()
          WHERE id::text = ${pos.id}
        `;

        // Ledger movement
        const movementNumber = `MOV-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 8).toUpperCase()}`;
        await tx.stockMovement.create({
          data: {
            movementNumber,
            movementType: 'RESERVATION_RELEASE',
            variantId: res.variant_id,
            sourceWarehouseId: res.warehouse_id,
            sourcePool: res.pool as any,
            quantity: res.quantity,
            referenceType: 'RESERVATION_RELEASE',
            referenceId: res.id,
            reason: reason || 'Stock reservation released',
          },
        });
      }

      return true;
    };

    if (txClient) {
      return runner(txClient);
    } else {
      return prisma.$transaction(runner, { timeout: 10000 });
    }
  }

  /**
   * Release all pending reservations associated with a checkout session.
   */
  async releaseCheckoutReservations(checkoutSessionId: string, reason: string): Promise<number> {
    const pendingReservations = await prisma.stockReservation.findMany({
      where: {
        checkoutSessionId,
        status: 'PENDING',
      },
      select: { id: true },
    });

    let count = 0;
    for (const res of pendingReservations) {
      const released = await this.releaseReservation(res.id, reason);
      if (released) count++;
    }
    return count;
  }

  /**
   * Background release of expired reservations.
   * Atomic, non-blocking cleanup using SKIP LOCKED.
   */
  async releaseExpiredReservations(): Promise<number> {
    return prisma.$transaction(async (tx) => {
      const expired: Array<{ id: string }> = await tx.$queryRaw`
        SELECT id
        FROM stock_reservations
        WHERE status = 'PENDING'
          AND expires_at < NOW()
        FOR UPDATE SKIP LOCKED
      `;

      let count = 0;
      for (const item of expired) {
        const released = await this.releaseReservation(item.id, 'RESERVATION_EXPIRED', tx);
        if (released) count++;
      }
      return count;
    });
  }

  /**
   * Convert pending stock reservations to committed stock upon successful order confirmation.
   * Atomic transition: reserved -= qty, committed += qty. On-hand physical stock remains unchanged.
   */
  async commitReservationsForOrder(orderId: string, checkoutSessionId: string, tx: any): Promise<void> {
    const reservations: Array<{
      id: string;
      variant_id: string;
      warehouse_id: string;
      pool: string;
      quantity: number;
      status: string;
    }> = await tx.$queryRaw`
      SELECT id, variant_id, warehouse_id, pool, quantity, status
      FROM stock_reservations
      WHERE checkout_session_id::text = ${checkoutSessionId}
        AND status = 'PENDING'
      FOR UPDATE
    `;

    if (reservations.length === 0) {
      throw new Error(`No pending stock reservations found for checkout session ${checkoutSessionId}.`);
    }

    for (const res of reservations) {
      // 1. Transition reservation record
      await tx.stockReservation.update({
        where: { id: res.id },
        data: {
          status: 'COMMITTED',
          orderId,
        },
      });

      // 2. Lock stock position & adjust quantities
      const positions: Array<{ id: string; reserved: number; committed: number; available: number }> =
        await tx.$queryRaw`
          SELECT id, reserved, committed, available
          FROM stock_positions
          WHERE variant_id::text = ${res.variant_id}
            AND warehouse_id::text = ${res.warehouse_id}
            AND pool::text = ${res.pool}
          FOR UPDATE
        `;

      if (positions.length > 0) {
        const pos = positions[0];
        const newReserved = Math.max(0, pos.reserved - res.quantity);
        const newCommitted = pos.committed + res.quantity;

        await tx.$executeRaw`
          UPDATE stock_positions
          SET reserved = ${newReserved},
              committed = ${newCommitted},
              updated_at = NOW()
          WHERE id::text = ${pos.id}
        `;

        // 3. Create stock movement ledger entry
        const movementNumber = `MOV-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 8).toUpperCase()}`;
        await tx.stockMovement.create({
          data: {
            movementNumber,
            movementType: 'COMMITMENT',
            variantId: res.variant_id,
            destWarehouseId: res.warehouse_id,
            destPool: res.pool as any,
            quantity: res.quantity,
            referenceType: 'ORDER',
            referenceId: orderId,
            reason: `Order commitment for confirmed order ${orderId}`,
          },
        });
      }
    }
  }
}
