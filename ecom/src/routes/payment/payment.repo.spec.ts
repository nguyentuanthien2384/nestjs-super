import { BadRequestException } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { PaymentProducer } from 'src/routes/payment/payment.producer'
import { PaymentRepo } from 'src/routes/payment/payment.repo'
import { OrderStatus } from 'src/shared/constants/order.constant'
import { PaymentStatus } from 'src/shared/constants/payment.constant'
import { PrismaService } from 'src/shared/services/prisma.service'

describe('PaymentRepo', () => {
  let repo: PaymentRepo
  const mockTx = {
    paymentTransaction: { create: jest.fn() },
    payment: { findUnique: jest.fn(), update: jest.fn() },
    order: { updateMany: jest.fn() },
  }
  const mockPrisma = {
    paymentTransaction: { findUnique: jest.fn() },
    $transaction: jest.fn((cb: (tx: typeof mockTx) => Promise<any>) => cb(mockTx)),
  }
  const mockProducer = {
    removeJob: jest.fn().mockResolvedValue(undefined),
  }

  const basePayload = {
    id: 1001,
    gateway: 'Vietcombank',
    transactionDate: '2026-12-06 10:00:00',
    accountNumber: '123456',
    code: 'DH42',
    content: 'DH42',
    transferType: 'in' as const,
    transferAmount: 200000,
    accumulated: 500000,
    subAccount: null,
    referenceCode: 'REF1',
    description: 'DH42',
  }

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentRepo,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: PaymentProducer, useValue: mockProducer },
      ],
    }).compile()

    repo = module.get(PaymentRepo)
  })

  it('rejects outgoing transfers', async () => {
    await expect(repo.receiver({ ...basePayload, transferType: 'out' })).rejects.toThrow(BadRequestException)
  })

  it('rejects duplicate transaction ids', async () => {
    mockPrisma.paymentTransaction.findUnique.mockResolvedValue({ id: 1001 })
    await expect(repo.receiver(basePayload)).rejects.toThrow(BadRequestException)
  })

  it('rejects mismatched transfer amounts', async () => {
    mockPrisma.paymentTransaction.findUnique.mockResolvedValue(null)
    mockTx.payment.findUnique.mockResolvedValue({
      id: 42,
      status: PaymentStatus.PENDING,
      orders: [
        {
          id: 1,
          userId: 7,
          status: OrderStatus.PENDING_PAYMENT,
          items: [{ skuPrice: 100000, quantity: 3 }],
        },
      ],
    })

    await expect(repo.receiver(basePayload)).rejects.toThrow(BadRequestException)
    expect(mockProducer.removeJob).not.toHaveBeenCalled()
  })

  it('updates payment/orders and removes cancel job after transaction resolves', async () => {
    mockPrisma.paymentTransaction.findUnique.mockResolvedValue(null)
    mockTx.payment.findUnique.mockResolvedValue({
      id: 42,
      status: PaymentStatus.PENDING,
      orders: [
        {
          id: 1,
          userId: 7,
          status: OrderStatus.PENDING_PAYMENT,
          items: [{ skuPrice: 100000, quantity: 2 }],
        },
      ],
    })
    mockTx.payment.update.mockResolvedValue({ id: 42, status: PaymentStatus.SUCCESS })
    mockTx.order.updateMany.mockResolvedValue({ count: 1 })

    const callOrder: string[] = []
    mockPrisma.$transaction.mockImplementationOnce(async (cb) => {
      const res = await cb(mockTx)
      callOrder.push('tx-committed')
      return res
    })
    mockProducer.removeJob.mockImplementationOnce(() => {
      callOrder.push('remove-job')
      return Promise.resolve()
    })

    const userId = await repo.receiver(basePayload)
    expect(userId).toBe(7)
    expect(callOrder).toEqual(['tx-committed', 'remove-job'])
    expect(mockProducer.removeJob).toHaveBeenCalledWith(42)
  })
})
