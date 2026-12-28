import { prisma } from '../../../lib/prisma';
import { CustomerProfileDTO, CustomerDashboardDTO, RetailOrderSummaryDTO } from '@riverridge/shared-types';
import { UpdateCustomerProfileInput } from '@riverridge/validation';
import { formatPaise } from '../../../lib/format';

export class CustomerProfileService {
  async getProfile(customerId: string): Promise<CustomerProfileDTO> {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      const err = new Error('Customer account not found.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_CUSTOMER_NOT_FOUND';
      throw err;
    }

    return {
      id: customer.id,
      email: customer.email,
      firstName: customer.firstName,
      lastName: customer.lastName,
      phone: customer.phone,
      status: customer.status,
      isVerified: customer.isVerified,
      createdAt: customer.createdAt.toISOString(),
    };
  }

  async updateProfile(customerId: string, input: UpdateCustomerProfileInput): Promise<CustomerProfileDTO> {
    const existing = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!existing) {
      const err = new Error('Customer account not found.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_CUSTOMER_NOT_FOUND';
      throw err;
    }

    const updated = await prisma.customer.update({
      where: { id: customerId },
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone !== undefined ? input.phone : existing.phone,
      },
    });

    return {
      id: updated.id,
      email: updated.email,
      firstName: updated.firstName,
      lastName: updated.lastName,
      phone: updated.phone,
      status: updated.status,
      isVerified: updated.isVerified,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async getDashboard(customerId: string): Promise<CustomerDashboardDTO> {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      const err = new Error('Customer account not found.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_CUSTOMER_NOT_FOUND';
      throw err;
    }

    const [recentOrders, totalOrdersCount, savedAddressesCount, wishlist, activeReturnsCount] = await Promise.all([
      prisma.retailOrder.findMany({
        where: { customerId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: {
          items: true,
        },
      }),
      prisma.retailOrder.count({ where: { customerId } }),
      prisma.customerAddress.count({ where: { customerId, isArchived: false } }),
      prisma.wishlist.findFirst({
        where: { customerId },
        include: { items: true },
      }),
      prisma.returnRequest.count({
        where: {
          customerId,
          status: { in: ['REQUESTED', 'APPROVED', 'RECEIVED', 'INSPECTED'] },
        },
      }),
    ]);

    const formattedOrders: RetailOrderSummaryDTO[] = recentOrders.map((o) => {
      const totalQuantity = o.items.reduce((sum, item) => sum + item.quantity, 0);
      return {
        id: o.id,
        orderNumber: o.orderNumber,
        customerId: o.customerId,
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        totalAmountPaise: o.totalAmountPaise,
        totalAmountInr: formatPaise(o.totalAmountPaise),
        totalQuantity,
        itemCount: o.items.length,
        items: o.items.map((i) => ({
          productName: i.productName,
          color: i.color,
          size: i.size,
          quantity: i.quantity,
          unitPriceInr: formatPaise(i.unitPricePaise),
        })),
        createdAt: o.createdAt.toISOString(),
      };
    });

    return {
      customer: {
        id: customer.id,
        email: customer.email,
        firstName: customer.firstName,
        lastName: customer.lastName,
        phone: customer.phone,
        status: customer.status,
        isVerified: customer.isVerified,
        createdAt: customer.createdAt.toISOString(),
      },
      recentOrders: formattedOrders,
      totalOrdersCount,
      savedAddressesCount,
      wishlistItemCount: wishlist ? wishlist.items.length : 0,
      activeReturnsCount,
    };
  }
}
