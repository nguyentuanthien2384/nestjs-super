import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import {
  CreateReviewBodyType,
  CreateReviewResType,
  GetReviewsType,
  UpdateReviewBodyType,
  UpdateReviewResType,
} from 'src/routes/review/review.model'
import { OrderStatus } from 'src/shared/constants/order.constant'
import { SerializeAll } from 'src/shared/constants/serialize.decorator'
import { isNotFoundPrismaError, isUniqueConstraintPrismaError } from 'src/shared/helpers'
import { PaginationQueryType } from 'src/shared/models/request.model'
import { PrismaService } from 'src/shared/services/prisma.service'

@Injectable()
@SerializeAll()
export class ReviewRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async list(productId: number, pagination: PaginationQueryType): Promise<GetReviewsType> {
    const skip = (pagination.page - 1) * pagination.limit
    const take = pagination.limit

    const [totalItems, data] = await Promise.all([
      this.prismaService.review.count({
        where: {
          productId,
        },
      }),
      this.prismaService.review.findMany({
        where: {
          productId,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              avatar: true,
            },
          },
          medias: true,
        },
        skip,
        take,
        orderBy: {
          createdAt: 'desc',
        },
      }),
    ])
    return {
      data,
      totalItems,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(totalItems / pagination.limit),
    } as any
  }

  private async validateOrder({ orderId, userId, productId }: { orderId: number; userId: number; productId: number }) {
    const order = await this.prismaService.order.findUnique({
      where: {
        id: orderId,
        userId,
        deletedAt: null,
      },
      include: {
        items: true,
      },
    })
    // Mua hàng thì mới được review
    if (!order) {
      throw new BadRequestException('Đơn hàng không tồn tại hoặc không thuộc về bạn')
    }

    // Đơn hàng đã giao thì mới được review
    if (order.status !== OrderStatus.DELIVERED) {
      throw new BadRequestException('Đơn hàng chưa được giao')
    }

    const hasProduct = order.items.some((item) => item.productId === productId)
    if (!hasProduct) {
      throw new BadRequestException('Sản phẩm không thuộc đơn hàng này')
    }
    return order
  }

  private async validateUpdateReview({ reviewId, userId }: { reviewId: number; userId: number }) {
    const review = await this.prismaService.review.findUnique({
      where: {
        id: reviewId,
        userId,
      },
    })
    if (!review) {
      throw new NotFoundException('Đánh giá không tồn tại hoặc không thuộc về bạn')
    }
    if (review.updateCount >= 1) {
      throw new BadRequestException('Bạn chỉ được phép sửa đánh giá 1 lần')
    }
    return review
  }

  async create(userId: number, body: CreateReviewBodyType): Promise<CreateReviewResType> {
    const { content, medias, productId, orderId, rating } = body
    await this.validateOrder({
      orderId,
      userId,
      productId,
    })
    return this.prismaService.$transaction(async (tx) => {
      const review = await tx.review
        .create({
          data: {
            content,
            rating,
            productId,
            orderId,
            userId,
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
              },
            },
          },
        })
        .catch((error) => {
          if (isUniqueConstraintPrismaError(error)) {
            throw new ConflictException('Bạn đã đánh giá sản phẩm này rồi')
          }
          throw error
        })
      const reviewMedias =
        medias.length > 0
          ? await tx.reviewMedia.createManyAndReturn({
              data: medias.map((media) => ({
                url: media.url,
                type: media.type,
                reviewId: review.id,
              })),
            })
          : []
      return {
        ...review,
        medias: reviewMedias,
      } as any
    })
  }

  async update({
    userId,
    reviewId,
    body,
  }: {
    userId: number
    reviewId: number
    body: UpdateReviewBodyType
  }): Promise<UpdateReviewResType> {
    const { content, medias, productId, orderId, rating } = body
    const [, existingReview] = await Promise.all([
      this.validateOrder({
        orderId,
        userId,
        productId,
      }),
      this.validateUpdateReview({
        reviewId,
        userId,
      }),
    ])
    if (existingReview.orderId !== orderId || existingReview.productId !== productId) {
      throw new BadRequestException('Không thể thay đổi đơn hàng hoặc sản phẩm của đánh giá')
    }
    return this.prismaService.$transaction(async (tx) => {
      const review = await tx.review
        .update({
          where: {
            id: reviewId,
            userId,
            updateCount: {
              lt: 1,
            },
          },
          data: {
            content,
            rating,
            updateCount: {
              increment: 1,
            },
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
              },
            },
          },
        })
        .catch((error) => {
          if (isNotFoundPrismaError(error)) {
            throw new BadRequestException('Bạn chỉ được phép sửa đánh giá 1 lần')
          }
          throw error
        })

      await tx.reviewMedia.deleteMany({
        where: {
          reviewId,
        },
      })
      const reviewMedias =
        medias.length > 0
          ? await tx.reviewMedia.createManyAndReturn({
              data: medias.map((media) => ({
                url: media.url,
                type: media.type,
                reviewId: review.id,
              })),
            })
          : []
      return {
        ...review,
        medias: reviewMedias,
      } as any
    }) as any
  }
}
