import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { AppModule } from './../src/app.module'
import envConfig from 'src/shared/config'
import { UserStatus } from 'src/shared/constants/auth.constant'
import { OrderStatus } from 'src/shared/constants/order.constant'
import { RoleName } from 'src/shared/constants/role.constant'
import { HashingService } from 'src/shared/services/hashing.service'
import { PrismaService } from 'src/shared/services/prisma.service'

describe('E-commerce API (e2e)', () => {
  let app: INestApplication<App>
  let prisma: PrismaService
  let hashingService: HashingService

  const uniqueTag = Date.now()
  const testPassword = 'TestPassword123!'
  const sellerEmail = `e2e-seller-${uniqueTag}@example.com`
  const clientEmail = `e2e-client-${uniqueTag}@example.com`

  let sellerUserId: number
  let clientUserId: number
  let sellerAccessToken = ''
  let clientAccessToken = ''
  let clientRefreshToken = ''

  let createdBrandId: number | null = null
  let createdCategoryId: number | null = null
  let brandIdToUse: number
  let categoryIdToUse: number
  let createdProductId: number | null = null
  let createdSkuId: number
  let firstOrderId: number
  let firstPaymentId: number
  let secondOrderId: number
  let secondPaymentId: number
  const paymentTxId = Math.floor(uniqueTag % 1_000_000_000) + 900_000

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()

    prisma = app.get(PrismaService)
    hashingService = app.get(HashingService)

    const [sellerRole, clientRole, existingBrand, existingCategory] = await Promise.all([
      prisma.role.findFirstOrThrow({ where: { name: RoleName.Seller, deletedAt: null } }),
      prisma.role.findFirstOrThrow({ where: { name: RoleName.Client, deletedAt: null } }),
      prisma.brand.findFirst({ where: { deletedAt: null } }),
      prisma.category.findFirst({ where: { deletedAt: null } }),
    ])

    const passwordHash = await hashingService.hash(testPassword)
    const [sellerUser, clientUser] = await Promise.all([
      prisma.user.create({
        data: {
          email: sellerEmail,
          name: 'E2E Seller',
          password: passwordHash,
          phoneNumber: '0901000001',
          roleId: sellerRole.id,
          status: UserStatus.ACTIVE,
        },
      }),
      prisma.user.create({
        data: {
          email: clientEmail,
          name: 'E2E Client',
          password: passwordHash,
          phoneNumber: '0901000002',
          roleId: clientRole.id,
          status: UserStatus.ACTIVE,
        },
      }),
    ])
    sellerUserId = sellerUser.id
    clientUserId = clientUser.id

    if (existingBrand) {
      brandIdToUse = existingBrand.id
    } else {
      const tempBrand = await prisma.brand.create({
        data: { name: `E2E Brand ${uniqueTag}`, logo: 'https://example.com/logo.png', createdById: sellerUserId },
      })
      createdBrandId = tempBrand.id
      brandIdToUse = tempBrand.id
    }

    if (existingCategory) {
      categoryIdToUse = existingCategory.id
    } else {
      const tempCategory = await prisma.category.create({
        data: { name: `E2E Category ${uniqueTag}`, createdById: sellerUserId },
      })
      createdCategoryId = tempCategory.id
      categoryIdToUse = tempCategory.id
    }
  })

  afterAll(async () => {
    if (prisma) {
      const userIds = [sellerUserId, clientUserId].filter(Boolean)
      const orderIds = [firstOrderId, secondOrderId].filter(Boolean)
      const paymentIds = [firstPaymentId, secondPaymentId].filter(Boolean)

      if (createdProductId) {
        const reviews = await prisma.review.findMany({
          where: { productId: createdProductId },
          select: { id: true },
        })
        const reviewIds = reviews.map((r) => r.id)
        if (reviewIds.length > 0) {
          await prisma.reviewMedia.deleteMany({ where: { reviewId: { in: reviewIds } } })
          await prisma.review.deleteMany({ where: { id: { in: reviewIds } } })
        }
      }

      if (orderIds.length > 0) {
        await prisma.productSKUSnapshot.deleteMany({ where: { orderId: { in: orderIds } } })
        await prisma.order.deleteMany({ where: { id: { in: orderIds } } })
      }
      if (paymentIds.length > 0) {
        await prisma.payment.deleteMany({ where: { id: { in: paymentIds } } })
      }
      await prisma.paymentTransaction.deleteMany({ where: { id: paymentTxId } })

      if (userIds.length > 0) {
        await prisma.cartItem.deleteMany({ where: { userId: { in: userIds } } })
      }
      if (createdProductId) {
        await prisma.sKU.deleteMany({ where: { productId: createdProductId } })
        await prisma.productTranslation.deleteMany({ where: { productId: createdProductId } })
        await prisma.product.deleteMany({ where: { id: createdProductId } })
      }
      if (createdCategoryId) {
        await prisma.category.deleteMany({ where: { id: createdCategoryId } })
      }
      if (createdBrandId) {
        await prisma.brand.deleteMany({ where: { id: createdBrandId } })
      }
      if (userIds.length > 0) {
        await prisma.refreshToken.deleteMany({ where: { userId: { in: userIds } } })
        await prisma.device.deleteMany({ where: { userId: { in: userIds } } })
        await prisma.user.deleteMany({ where: { id: { in: userIds } } })
      }
    }

    if (app) {
      await app.close()
    }
  })

  describe('Public endpoints & Security hardening', () => {
    it('allows public catalog GET requests', async () => {
      await request(app.getHttpServer()).get('/products').expect(200)
      await request(app.getHttpServer()).get('/categories').expect(200)
      await request(app.getHttpServer()).get('/brands').expect(200)
    })

    it('rejects unauthenticated presigned URL request', async () => {
      await request(app.getHttpServer())
        .post('/media/images/upload/presigned-url')
        .send({ filename: 'test.png', filesize: 1024 })
        .expect(401)
    })

    it('blocks path traversal on /media/static', async () => {
      await request(app.getHttpServer()).get('/media/static/..%2F.env').expect(404)
    })

    it('rejects payment webhook without API key', async () => {
      await request(app.getHttpServer()).post('/payment/receiver').send({}).expect(401)
    })
  })

  describe('Auth, Refresh Token Rotation & Blocked User', () => {
    it('logs in Seller and Client users', async () => {
      const sellerRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: sellerEmail, password: testPassword })
        .expect(201)
      sellerAccessToken = sellerRes.body.accessToken
      expect(sellerAccessToken).toBeTruthy()

      const clientRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: clientEmail, password: testPassword })
        .expect(201)
      clientAccessToken = clientRes.body.accessToken
      clientRefreshToken = clientRes.body.refreshToken
      expect(clientAccessToken).toBeTruthy()
      expect(clientRefreshToken).toBeTruthy()
    })

    it('rotates refresh token and rejects replay of old token', async () => {
      const oldToken = clientRefreshToken
      const refreshRes = await request(app.getHttpServer())
        .post('/auth/refresh-token')
        .send({ refreshToken: oldToken })
        .expect(200)

      clientAccessToken = refreshRes.body.accessToken
      clientRefreshToken = refreshRes.body.refreshToken
      expect(clientRefreshToken).not.toBe(oldToken)

      await request(app.getHttpServer()).post('/auth/refresh-token').send({ refreshToken: oldToken }).expect(401)
    })

    it('blocks both login and refresh-token when user status is BLOCKED', async () => {
      await prisma.user.update({
        where: { id: clientUserId },
        data: { status: UserStatus.BLOCKED },
      })

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: clientEmail, password: testPassword })
        .expect(401)

      await request(app.getHttpServer())
        .post('/auth/refresh-token')
        .send({ refreshToken: clientRefreshToken })
        .expect(401)

      await prisma.user.update({
        where: { id: clientUserId },
        data: { status: UserStatus.ACTIVE },
      })
    })

    it('fetches authenticated profile', async () => {
      const res = await request(app.getHttpServer())
        .get('/profile')
        .set('Authorization', `Bearer ${clientAccessToken}`)
        .expect(200)
      expect(res.body.email).toBe(clientEmail)
    })
  })

  describe('RBAC & Order -> Payment -> Status Transitions -> Review -> Cancel', () => {
    it('enforces RBAC on /manage-order/orders', async () => {
      await request(app.getHttpServer())
        .get('/manage-order/orders')
        .set('Authorization', `Bearer ${clientAccessToken}`)
        .expect(403)

      await request(app.getHttpServer())
        .get('/manage-order/orders')
        .set('Authorization', `Bearer ${sellerAccessToken}`)
        .expect(200)
    })

    it('runs complete order, payment webhook, delivery transition, review, and cancellation flows', async () => {
      // 1. Seller creates published product with stock = 5
      const createProductRes = await request(app.getHttpServer())
        .post('/manage-product/products')
        .set('Authorization', `Bearer ${sellerAccessToken}`)
        .send({
          publishedAt: new Date(Date.now() - 60_000).toISOString(),
          name: `E2E Test Product ${uniqueTag}`,
          basePrice: 150000,
          virtualPrice: 180000,
          brandId: brandIdToUse,
          images: ['https://example.com/p.png'],
          variants: [{ value: 'Color', options: ['Red'] }],
          categories: [categoryIdToUse],
          skus: [{ value: 'Red', price: 150000, stock: 5, image: 'https://example.com/p.png' }],
        })
        .expect(201)

      createdProductId = createProductRes.body.id
      createdSkuId = createProductRes.body.skus[0].id
      expect(createdProductId).toBeTruthy()
      expect(createdSkuId).toBeTruthy()

      // 2. Client adds qty = 2 to cart and creates first order (stock 5 -> 3)
      const cart1Res = await request(app.getHttpServer())
        .post('/cart')
        .set('Authorization', `Bearer ${clientAccessToken}`)
        .send({ skuId: createdSkuId, quantity: 2 })
        .expect(201)

      const order1Res = await request(app.getHttpServer())
        .post('/orders')
        .set('Authorization', `Bearer ${clientAccessToken}`)
        .send([
          {
            shopId: sellerUserId,
            cartItemIds: [cart1Res.body.id],
            receiver: { name: 'Client E2E', phone: '0901000002', address: 'Hanoi' },
          },
        ])
        .expect(201)

      firstOrderId = order1Res.body.orders[0].id
      firstPaymentId = order1Res.body.paymentId
      expect(order1Res.body.orders[0].status).toBe(OrderStatus.PENDING_PAYMENT)

      const skuAfterOrder1 = await prisma.sKU.findUniqueOrThrow({ where: { id: createdSkuId } })
      expect(skuAfterOrder1.stock).toBe(3)

      // 3. Review before delivery is rejected
      await request(app.getHttpServer())
        .post('/reviews')
        .set('Authorization', `Bearer ${clientAccessToken}`)
        .send({
          content: 'Too early',
          rating: 5,
          productId: createdProductId,
          orderId: firstOrderId,
          medias: [],
        })
        .expect(400)

      // 4. Payment webhook moves order to PENDING_PICKUP
      await request(app.getHttpServer())
        .post('/payment/receiver')
        .set('Authorization', `Apikey ${envConfig.PAYMENT_API_KEY}`)
        .send({
          id: paymentTxId,
          gateway: 'Vietcombank',
          transactionDate: '2026-12-06 12:00:00',
          accountNumber: '123456',
          code: `DH${firstPaymentId}`,
          content: `Thanh toan DH${firstPaymentId}`,
          transferType: 'in',
          transferAmount: 300000,
          accumulated: 300000,
          subAccount: null,
          referenceCode: `REF${uniqueTag}`,
          description: `DH${firstPaymentId}`,
        })
        .expect(201)

      const orderAfterPayment = await request(app.getHttpServer())
        .get(`/orders/${firstOrderId}`)
        .set('Authorization', `Bearer ${clientAccessToken}`)
        .expect(200)
      expect(orderAfterPayment.body.status).toBe(OrderStatus.PENDING_PICKUP)
      expect(orderAfterPayment.body).not.toHaveProperty('nextStatuses')

      const managementDetail = await request(app.getHttpServer())
        .get(`/manage-order/orders/${firstOrderId}`)
        .set('Authorization', `Bearer ${sellerAccessToken}`)
        .expect(200)
      expect(managementDetail.body.nextStatuses).toEqual([OrderStatus.PENDING_DELIVERY, OrderStatus.CANCELLED])

      // A cancellation prepared before payment must not apply to the paid order.
      const staleCancellation = await request(app.getHttpServer())
        .put(`/manage-order/orders/${firstOrderId}/status`)
        .set('Authorization', `Bearer ${sellerAccessToken}`)
        .send({ status: OrderStatus.CANCELLED, expectedStatus: OrderStatus.PENDING_PAYMENT })
        .expect(409)
      expect(staleCancellation.body.message).toBe('Error.OrderStatusChanged')

      // 5. Invalid transition PENDING_PICKUP -> DELIVERED fails
      await request(app.getHttpServer())
        .put(`/manage-order/orders/${firstOrderId}/status`)
        .set('Authorization', `Bearer ${sellerAccessToken}`)
        .send({ status: OrderStatus.DELIVERED })
        .expect(400)

      // 6. Valid transitions PENDING_PICKUP -> PENDING_DELIVERY -> DELIVERED
      const pickupToDelivery = await request(app.getHttpServer())
        .put(`/manage-order/orders/${firstOrderId}/status`)
        .set('Authorization', `Bearer ${sellerAccessToken}`)
        .send({ status: OrderStatus.PENDING_DELIVERY, expectedStatus: OrderStatus.PENDING_PICKUP })
        .expect(200)
      expect(pickupToDelivery.body.status).toBe(OrderStatus.PENDING_DELIVERY)

      const deliveryToDelivered = await request(app.getHttpServer())
        .put(`/manage-order/orders/${firstOrderId}/status`)
        .set('Authorization', `Bearer ${sellerAccessToken}`)
        .send({ status: OrderStatus.DELIVERED })
        .expect(200)
      expect(deliveryToDelivered.body.status).toBe(OrderStatus.DELIVERED)

      // 7. Client submits review after delivery
      const reviewRes = await request(app.getHttpServer())
        .post('/reviews')
        .set('Authorization', `Bearer ${clientAccessToken}`)
        .send({
          content: 'Great product!',
          rating: 5,
          productId: createdProductId,
          orderId: firstOrderId,
          medias: [],
        })
        .expect(201)
      expect(reviewRes.body.content).toBe('Great product!')

      const listReviewsRes = await request(app.getHttpServer())
        .get(`/reviews/products/${createdProductId}`)
        .expect(200)
      expect(listReviewsRes.body.totalItems).toBe(1)

      // 8. Second order & cancel restores stock (3 -> 2 -> 3)
      const cart2Res = await request(app.getHttpServer())
        .post('/cart')
        .set('Authorization', `Bearer ${clientAccessToken}`)
        .send({ skuId: createdSkuId, quantity: 1 })
        .expect(201)

      const order2Res = await request(app.getHttpServer())
        .post('/orders')
        .set('Authorization', `Bearer ${clientAccessToken}`)
        .send([
          {
            shopId: sellerUserId,
            cartItemIds: [cart2Res.body.id],
            receiver: { name: 'Client E2E', phone: '0901000002', address: 'Hanoi' },
          },
        ])
        .expect(201)

      secondOrderId = order2Res.body.orders[0].id
      secondPaymentId = order2Res.body.paymentId

      const skuDuringOrder2 = await prisma.sKU.findUniqueOrThrow({ where: { id: createdSkuId } })
      expect(skuDuringOrder2.stock).toBe(2)

      const cancelRes = await request(app.getHttpServer())
        .put(`/orders/${secondOrderId}`)
        .set('Authorization', `Bearer ${clientAccessToken}`)
        .send({})
        .expect(200)
      expect(cancelRes.body.status).toBe(OrderStatus.CANCELLED)

      const skuAfterCancel = await prisma.sKU.findUniqueOrThrow({ where: { id: createdSkuId } })
      expect(skuAfterCancel.stock).toBe(3)
    })
  })
})
