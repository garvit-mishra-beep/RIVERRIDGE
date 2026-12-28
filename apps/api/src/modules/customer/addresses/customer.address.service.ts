import { prisma } from '../../../lib/prisma';
import { CustomerAddressDTO } from '@riverridge/shared-types';
import { CreateAddressInput, UpdateAddressInput } from '@riverridge/validation';

export class CustomerAddressService {
  async listAddresses(customerId: string): Promise<CustomerAddressDTO[]> {
    const addresses = await prisma.customerAddress.findMany({
      where: {
        customerId,
        isArchived: false,
      },
      orderBy: [
        { isDefaultShipping: 'desc' },
        { isDefaultBilling: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    return addresses.map(this.toDTO);
  }

  async createAddress(customerId: string, input: CreateAddressInput): Promise<CustomerAddressDTO> {
    // 1. Check address limit (max 5 active addresses)
    const existingCount = await prisma.customerAddress.count({
      where: { customerId, isArchived: false },
    });

    if (existingCount >= 5) {
      const err = new Error('Maximum address limit reached (5 saved addresses allowed).');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_ADDRESS_LIMIT_EXCEEDED';
      throw err;
    }

    // 2. If this is the customer's very first address, default it to both shipping and billing
    const isFirstAddress = existingCount === 0;
    const shouldDefaultShipping = isFirstAddress || input.isDefaultShipping;
    const shouldDefaultBilling = isFirstAddress || input.isDefaultBilling;

    // 3. Transactional creation with default address management
    const created = await prisma.$transaction(async (tx) => {
      if (shouldDefaultShipping) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefaultShipping: true },
          data: { isDefaultShipping: false },
        });
      }

      if (shouldDefaultBilling) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefaultBilling: true },
          data: { isDefaultBilling: false },
        });
      }

      return tx.customerAddress.create({
        data: {
          customerId,
          recipientName: input.recipientName,
          phone: input.phone,
          addressLine1: input.addressLine1,
          addressLine2: input.addressLine2 || null,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          country: input.country || 'IN',
          addressType: input.addressType || 'HOME',
          isDefaultShipping: shouldDefaultShipping,
          isDefaultBilling: shouldDefaultBilling,
          isArchived: false,
        },
      });
    });

    return this.toDTO(created);
  }

  async updateAddress(
    customerId: string,
    addressId: string,
    input: UpdateAddressInput
  ): Promise<CustomerAddressDTO> {
    const existing = await prisma.customerAddress.findFirst({
      where: { id: addressId, customerId, isArchived: false },
    });

    if (!existing) {
      const err = new Error('Address not found or does not belong to the current customer.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_ADDRESS_NOT_FOUND';
      throw err;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (input.isDefaultShipping) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefaultShipping: true, id: { not: addressId } },
          data: { isDefaultShipping: false },
        });
      }

      if (input.isDefaultBilling) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefaultBilling: true, id: { not: addressId } },
          data: { isDefaultBilling: false },
        });
      }

      return tx.customerAddress.update({
        where: { id: addressId },
        data: {
          ...(input.recipientName !== undefined && { recipientName: input.recipientName }),
          ...(input.phone !== undefined && { phone: input.phone }),
          ...(input.addressLine1 !== undefined && { addressLine1: input.addressLine1 }),
          ...(input.addressLine2 !== undefined && { addressLine2: input.addressLine2 }),
          ...(input.city !== undefined && { city: input.city }),
          ...(input.state !== undefined && { state: input.state }),
          ...(input.postalCode !== undefined && { postalCode: input.postalCode }),
          ...(input.country !== undefined && { country: input.country }),
          ...(input.addressType !== undefined && { addressType: input.addressType }),
          ...(input.isDefaultShipping !== undefined && { isDefaultShipping: input.isDefaultShipping }),
          ...(input.isDefaultBilling !== undefined && { isDefaultBilling: input.isDefaultBilling }),
        },
      });
    });

    return this.toDTO(updated);
  }

  async setDefaultAddress(
    customerId: string,
    addressId: string,
    purpose: 'SHIPPING' | 'BILLING' | 'BOTH'
  ): Promise<CustomerAddressDTO> {
    const existing = await prisma.customerAddress.findFirst({
      where: { id: addressId, customerId, isArchived: false },
    });

    if (!existing) {
      const err = new Error('Address not found or does not belong to the current customer.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_ADDRESS_NOT_FOUND';
      throw err;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (purpose === 'SHIPPING' || purpose === 'BOTH') {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefaultShipping: true, id: { not: addressId } },
          data: { isDefaultShipping: false },
        });
      }

      if (purpose === 'BILLING' || purpose === 'BOTH') {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefaultBilling: true, id: { not: addressId } },
          data: { isDefaultBilling: false },
        });
      }

      return tx.customerAddress.update({
        where: { id: addressId },
        data: {
          ...(purpose === 'SHIPPING' && { isDefaultShipping: true }),
          ...(purpose === 'BILLING' && { isDefaultBilling: true }),
          ...(purpose === 'BOTH' && { isDefaultShipping: true, isDefaultBilling: true }),
        },
      });
    });

    return this.toDTO(updated);
  }

  async deleteAddress(customerId: string, addressId: string): Promise<void> {
    const existing = await prisma.customerAddress.findFirst({
      where: { id: addressId, customerId, isArchived: false },
    });

    if (!existing) {
      const err = new Error('Address not found or does not belong to the current customer.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_ADDRESS_NOT_FOUND';
      throw err;
    }

    await prisma.$transaction(async (tx) => {
      // Soft-delete to preserve any potential database constraints
      await tx.customerAddress.update({
        where: { id: addressId },
        data: {
          isArchived: true,
          isDefaultShipping: false,
          isDefaultBilling: false,
        },
      });

      // If this address was default, promote the next oldest active address if one exists
      if (existing.isDefaultShipping) {
        const nextActive = await tx.customerAddress.findFirst({
          where: { customerId, isArchived: false, id: { not: addressId } },
          orderBy: { createdAt: 'asc' },
        });
        if (nextActive) {
          await tx.customerAddress.update({
            where: { id: nextActive.id },
            data: { isDefaultShipping: true },
          });
        }
      }

      if (existing.isDefaultBilling) {
        const nextActive = await tx.customerAddress.findFirst({
          where: { customerId, isArchived: false, id: { not: addressId } },
          orderBy: { createdAt: 'asc' },
        });
        if (nextActive) {
          await tx.customerAddress.update({
            where: { id: nextActive.id },
            data: { isDefaultBilling: true },
          });
        }
      }
    });
  }

  private toDTO(address: any): CustomerAddressDTO {
    return {
      id: address.id,
      customerId: address.customerId,
      recipientName: address.recipientName,
      phone: address.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
      addressType: address.addressType,
      isDefaultShipping: address.isDefaultShipping,
      isDefaultBilling: address.isDefaultBilling,
      createdAt: address.createdAt.toISOString(),
      updatedAt: address.updatedAt.toISOString(),
    };
  }
}
