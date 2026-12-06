import { Injectable } from '@nestjs/common'
import {
  GetProductTranslationDetailResType,
  CreateProductTranslationBodyType,
  UpdateProductTranslationBodyType,
} from 'src/routes/product/product-translation/product-translation.model'
import { SerializeAll } from 'src/shared/constants/serialize.decorator'
import { ProductTranslationType } from 'src/shared/models/shared-product-translation.model'
import { PrismaService } from 'src/shared/services/prisma.service'

@Injectable()
@SerializeAll()
export class ProductTranslationRepo {
  constructor(private prismaService: PrismaService) {}

  findById(id: number): Promise<GetProductTranslationDetailResType | null> {
    return this.prismaService.productTranslation.findUnique({
      where: {
        id,
        deletedAt: null,
      },
    }) as any
  }

  findProductOwnerId(productId: number): Promise<{ createdById: number } | null> {
    return this.prismaService.product.findUnique({
      where: {
        id: productId,
        deletedAt: null,
      },
      select: {
        createdById: true,
      },
    })
  }

  findTranslationWithOwner(id: number): Promise<{ id: number; product: { createdById: number } } | null> {
    return this.prismaService.productTranslation.findUnique({
      where: {
        id,
        deletedAt: null,
      },
      select: {
        id: true,
        product: {
          select: {
            createdById: true,
          },
        },
      },
    })
  }

  create({
    createdById,
    data,
  }: {
    createdById: number | null
    data: CreateProductTranslationBodyType
  }): Promise<ProductTranslationType> {
    return this.prismaService.productTranslation.create({
      data: {
        ...data,
        createdById,
      },
    }) as any
  }

  update({
    id,
    updatedById,
    data,
  }: {
    id: number
    updatedById: number
    data: UpdateProductTranslationBodyType
  }): Promise<ProductTranslationType> {
    return this.prismaService.productTranslation.update({
      where: {
        id,
        deletedAt: null,
      },
      data: {
        ...data,
        updatedById,
      },
    }) as any
  }

  delete(
    {
      id,
      deletedById,
    }: {
      id: number
      deletedById: number
    },
    isHard?: boolean,
  ): Promise<ProductTranslationType> {
    return (
      isHard
        ? this.prismaService.productTranslation.delete({
            where: {
              id,
            },
          })
        : this.prismaService.productTranslation.update({
            where: {
              id,
              deletedAt: null,
            },
            data: {
              deletedAt: new Date(),
              deletedById,
            },
          })
    ) as any
  }
}
