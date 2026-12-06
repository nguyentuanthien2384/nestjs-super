import { BadRequestException, Injectable } from '@nestjs/common'
import { parse } from 'date-fns'
import { WebhookPaymentBodyType } from 'src/routes/payment/payment.model'
import { PaymentProducer } from 'src/routes/payment/payment.producer'
import { OrderStatus } from 'src/shared/constants/order.constant'
import { PREFIX_PAYMENT_CODE } from 'src/shared/constants/other.constant'
import { PaymentStatus } from 'src/shared/constants/payment.constant'
import { SerializeAll } from 'src/shared/constants/serialize.decorator'
import { MessageResType } from 'src/shared/models/response.model'
import { OrderIncludeProductSKUSnapshotType } from 'src/shared/models/shared-order.model'
import { PrismaService } from 'src/shared/services/prisma.service'

@Injectable()
@SerializeAll()
export class PaymentRepo {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly paymentProducer: PaymentProducer,
  ) {}

  private getTotalPrice(orders: OrderIncludeProductSKUSnapshotType[]): number {
    return orders.reduce((total, order) => {
      const orderTotal = order.items.reduce((totalPrice, productSku) => {
        return totalPrice + productSku.skuPrice * productSku.quantity
      }, 0)
      return total + orderTotal
    }, 0)
  }

  async receiver(body: WebhookPaymentBodyType): Promise<number> {
    // 1. Thêm thông tin giao dịch vào DB
    // Tham khảo: https://docs.sepay.vn/lap-trinh-webhooks.html
    if (body.transferType !== 'in') {
      throw new BadRequestException('Only incoming transfers are supported')
    }
    const amountIn = body.transferAmount
    const amountOut = 0

    let parsedDate = parse(body.transactionDate, 'yyyy-MM-dd HH:mm:ss', new Date())
    if (isNaN(parsedDate.getTime())) {
      parsedDate = new Date(body.transactionDate)
      if (isNaN(parsedDate.getTime())) {
        throw new BadRequestException('Invalid transactionDate')
      }
    }

    const paymentTransaction = await this.prismaService.paymentTransaction.findUnique({
      where: {
        id: body.id,
      },
    })
    if (paymentTransaction) {
      throw new BadRequestException('Transaction already exists')
    }
    const { userId, paymentId } = await this.prismaService.$transaction(async (tx) => {
      await tx.paymentTransaction.create({
        data: {
          id: body.id,
          gateway: body.gateway,
          transactionDate: parsedDate,
          accountNumber: body.accountNumber,
          subAccount: body.subAccount,
          amountIn,
          amountOut,
          accumulated: body.accumulated,
          code: body.code,
          transactionContent: body.content,
          referenceNumber: body.referenceCode,
          body: body.description,
        },
      })

      // 2. Kiểm tra nội dung chuyển khoản và tổng số tiền có khớp hay không
      const paymentIdRegex = new RegExp(`${PREFIX_PAYMENT_CODE}(\\d+)`, 'i')
      const match = body.code?.match(paymentIdRegex) ?? body.content?.match(paymentIdRegex)
      const paymentId = match ? Number(match[1]) : NaN
      if (isNaN(paymentId)) {
        throw new BadRequestException('Cannot get payment id from content')
      }

      const payment = await tx.payment.findUnique({
        where: {
          id: paymentId,
        },
        include: {
          orders: {
            where: {
              deletedAt: null,
            },
            include: {
              items: true,
            },
          },
        },
      })
      if (!payment || payment.orders.length === 0) {
        throw new BadRequestException(`Cannot find payment with id ${paymentId}`)
      }
      if (payment.status !== PaymentStatus.PENDING) {
        throw new BadRequestException(`Payment ${paymentId} is no longer pending`)
      }
      const { orders } = payment
      if (orders.some((order) => order.status !== OrderStatus.PENDING_PAYMENT)) {
        throw new BadRequestException(`Payment ${paymentId} contains non-pending orders`)
      }
      const userId = orders[0].userId
      const totalPrice = this.getTotalPrice(orders as any)
      if (totalPrice !== body.transferAmount) {
        throw new BadRequestException(`Price not match, expected ${totalPrice} but got ${body.transferAmount}`)
      }

      // 3. Cập nhật trạng thái đơn hàng
      await Promise.all([
        tx.payment.update({
          where: {
            id: paymentId,
          },
          data: {
            status: PaymentStatus.SUCCESS,
          },
        }),
        tx.order.updateMany({
          where: {
            id: {
              in: orders.map((order) => order.id),
            },
            status: OrderStatus.PENDING_PAYMENT,
          },
          data: {
            status: OrderStatus.PENDING_PICKUP,
          },
        }),
      ])
      return { userId, paymentId }
    })

    await this.paymentProducer.removeJob(paymentId).catch(() => {})

    return userId
  }
}
