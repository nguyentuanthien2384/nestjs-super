import { ForbiddenException } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { ManageOrderService } from 'src/routes/order/manage-order.service'
import {
  InvalidOrderStatusTransitionException,
  OrderNotFoundException,
  OrderStatusChangedException,
} from 'src/routes/order/order.error'
import { OrderProducer } from 'src/routes/order/order.producer'
import { OrderRepo } from 'src/routes/order/order.repo'
import { OrderStatus } from 'src/shared/constants/order.constant'
import { RoleName } from 'src/shared/constants/role.constant'
import { PrismaService } from 'src/shared/services/prisma.service'

describe('ManageOrderService & OrderRepo.updateStatus', () => {
  describe('ManageOrderService', () => {
    let service: ManageOrderService
    const mockOrderRepo = {
      listForManagement: jest.fn(),
      findById: jest.fn(),
      updateStatus: jest.fn(),
    }

    beforeEach(async () => {
      jest.clearAllMocks()
      const module: TestingModule = await Test.createTestingModule({
        providers: [ManageOrderService, { provide: OrderRepo, useValue: mockOrderRepo }],
      }).compile()

      service = module.get(ManageOrderService)
    })

    it('restricts seller listing to their own shopId', async () => {
      await expect(
        service.list({
          query: { page: 1, limit: 10, shopId: 99 },
          userIdRequest: 10,
          roleNameRequest: RoleName.Seller,
        }),
      ).rejects.toThrow(ForbiddenException)

      mockOrderRepo.listForManagement.mockResolvedValue({ data: [], totalItems: 0, page: 1, limit: 10, totalPages: 0 })
      await service.list({
        query: { page: 1, limit: 10 },
        userIdRequest: 10,
        roleNameRequest: RoleName.Seller,
      })
      expect(mockOrderRepo.listForManagement).toHaveBeenCalledWith({ page: 1, limit: 10, shopId: 10 })
    })

    it('allows Admin to view and update orders of any shop', async () => {
      mockOrderRepo.findById.mockResolvedValue({ id: 5, shopId: 10, status: OrderStatus.PENDING_PICKUP })
      mockOrderRepo.updateStatus.mockResolvedValue({ id: 5, status: OrderStatus.PENDING_DELIVERY })

      const res = await service.updateStatus({
        orderId: 5,
        status: OrderStatus.PENDING_DELIVERY,
        userIdRequest: 1,
        roleNameRequest: RoleName.Admin,
      })
      expect(res.status).toBe(OrderStatus.PENDING_DELIVERY)
    })

    it('throws OrderNotFoundException when order does not exist and ForbiddenException for non-owner seller', async () => {
      mockOrderRepo.findById.mockResolvedValueOnce(null)
      await expect(
        service.detail({ orderId: 1, userIdRequest: 10, roleNameRequest: RoleName.Seller }),
      ).rejects.toBe(OrderNotFoundException)

      mockOrderRepo.findById.mockResolvedValueOnce({ id: 1, shopId: 20 })
      await expect(
        service.updateStatus({
          orderId: 1,
          status: OrderStatus.PENDING_DELIVERY,
          userIdRequest: 10,
          roleNameRequest: RoleName.Seller,
        }),
      ).rejects.toThrow(ForbiddenException)
    })
  })

  describe('OrderRepo.updateStatus', () => {
    let repo: OrderRepo
    const mockTx = {
      order: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
        count: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      sKU: {
        updateMany: jest.fn(),
      },
      payment: {
        update: jest.fn(),
      },
    }
    const mockPrisma = {
      $transaction: jest.fn((cb: (tx: typeof mockTx) => Promise<any>) => cb(mockTx)),
    }
    const mockProducer = {
      removeCancelPaymentJob: jest.fn().mockResolvedValue(undefined),
    }

    beforeEach(async () => {
      jest.clearAllMocks()
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          OrderRepo,
          { provide: PrismaService, useValue: mockPrisma },
          { provide: OrderProducer, useValue: mockProducer },
        ],
      }).compile()

      repo = module.get(OrderRepo)
    })

    it('rejects invalid state transitions', async () => {
      mockTx.order.findUnique.mockResolvedValue({
        id: 1,
        status: OrderStatus.PENDING_PAYMENT,
        paymentId: 10,
        items: [],
      })

      await expect(
        repo.updateStatus({ orderId: 1, status: OrderStatus.DELIVERED, updatedById: 2 }),
      ).rejects.toBe(InvalidOrderStatusTransitionException)
    })

    it('transitions PENDING_PICKUP -> PENDING_DELIVERY -> DELIVERED', async () => {
      mockTx.order.findUnique.mockResolvedValueOnce({
        id: 1,
        status: OrderStatus.PENDING_PICKUP,
        paymentId: 10,
        items: [],
      })
      mockTx.order.updateMany.mockResolvedValueOnce({ count: 1 })
      mockTx.order.findUniqueOrThrow.mockResolvedValueOnce({ id: 1, status: OrderStatus.PENDING_DELIVERY })

      const step1 = await repo.updateStatus({
        orderId: 1,
        status: OrderStatus.PENDING_DELIVERY,
        updatedById: 2,
      })
      expect(step1.status).toBe(OrderStatus.PENDING_DELIVERY)

      mockTx.order.findUnique.mockResolvedValueOnce({
        id: 1,
        status: OrderStatus.PENDING_DELIVERY,
        paymentId: 10,
        items: [],
      })
      mockTx.order.updateMany.mockResolvedValueOnce({ count: 1 })
      mockTx.order.findUniqueOrThrow.mockResolvedValueOnce({ id: 1, status: OrderStatus.DELIVERED })

      const step2 = await repo.updateStatus({
        orderId: 1,
        status: OrderStatus.DELIVERED,
        updatedById: 2,
      })
      expect(step2.status).toBe(OrderStatus.DELIVERED)
    })

    it('rejects a concurrent status change before restoring stock', async () => {
      mockTx.order.findUnique.mockResolvedValueOnce({
        id: 1,
        status: OrderStatus.PENDING_DELIVERY,
        paymentId: 10,
        items: [{ skuId: 77, quantity: 3 }],
      })
      mockTx.order.updateMany.mockResolvedValueOnce({ count: 0 })

      await expect(
        repo.updateStatus({
          orderId: 1,
          status: OrderStatus.RETURNED,
          expectedStatus: OrderStatus.PENDING_DELIVERY,
          updatedById: 2,
        }),
      ).rejects.toBe(OrderStatusChangedException)
      expect(mockTx.sKU.updateMany).not.toHaveBeenCalled()
    })

    it('restores SKU stock on RETURNED or CANCELLED', async () => {
      mockTx.order.findUnique.mockResolvedValue({
        id: 1,
        status: OrderStatus.PENDING_PICKUP,
        paymentId: 10,
        items: [{ skuId: 77, quantity: 3 }],
      })
      mockTx.order.updateMany.mockResolvedValue({ count: 1 })
      mockTx.sKU.updateMany.mockResolvedValue({ count: 1 })
      mockTx.order.findUniqueOrThrow.mockResolvedValue({ id: 1, status: OrderStatus.CANCELLED })

      const res = await repo.updateStatus({
        orderId: 1,
        status: OrderStatus.CANCELLED,
        updatedById: 2,
      })
      expect(res.status).toBe(OrderStatus.CANCELLED)
      expect(mockTx.sKU.updateMany).toHaveBeenCalledWith({
        where: { id: 77 },
        data: { stock: { increment: 3 } },
      })
    })
  })
})
