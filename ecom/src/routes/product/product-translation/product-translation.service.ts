import { ForbiddenException, Injectable } from '@nestjs/common'
import { NotFoundRecordException } from 'src/shared/error'
import {
  isForeignKeyConstraintPrismaError,
  isNotFoundPrismaError,
  isUniqueConstraintPrismaError,
} from 'src/shared/helpers'
import { ProductTranslationRepo } from 'src/routes/product/product-translation/product-translation.repo'
import { ProductTranslationAlreadyExistsException } from 'src/routes/product/product-translation/product-translation.error'
import {
  CreateProductTranslationBodyType,
  UpdateProductTranslationBodyType,
} from 'src/routes/product/product-translation/product-translation.model'
import { RoleName } from 'src/shared/constants/role.constant'

@Injectable()
export class ProductTranslationService {
  constructor(private productTranslationRepo: ProductTranslationRepo) {}

  private validatePrivilege({
    userIdRequest,
    roleNameRequest,
    createdById,
  }: {
    userIdRequest: number
    roleNameRequest: string
    createdById: number
  }) {
    if (userIdRequest !== createdById && roleNameRequest !== RoleName.Admin) {
      throw new ForbiddenException()
    }
  }

  async findById(id: number) {
    const product = await this.productTranslationRepo.findById(id)
    if (!product) {
      throw NotFoundRecordException
    }
    return product
  }

  async create({
    data,
    createdById,
    roleNameRequest,
  }: {
    data: CreateProductTranslationBodyType
    createdById: number
    roleNameRequest: string
  }) {
    const product = await this.productTranslationRepo.findProductOwnerId(data.productId)
    if (!product) {
      throw NotFoundRecordException
    }
    this.validatePrivilege({
      userIdRequest: createdById,
      roleNameRequest,
      createdById: product.createdById,
    })
    try {
      return await this.productTranslationRepo.create({
        createdById,
        data,
      })
    } catch (error) {
      if (isUniqueConstraintPrismaError(error)) {
        throw ProductTranslationAlreadyExistsException
      }
      if (isForeignKeyConstraintPrismaError(error)) {
        throw NotFoundRecordException
      }
      throw error
    }
  }

  async update({
    id,
    data,
    updatedById,
    roleNameRequest,
  }: {
    id: number
    data: UpdateProductTranslationBodyType
    updatedById: number
    roleNameRequest: string
  }) {
    const existing = await this.productTranslationRepo.findTranslationWithOwner(id)
    if (!existing) {
      throw NotFoundRecordException
    }
    this.validatePrivilege({
      userIdRequest: updatedById,
      roleNameRequest,
      createdById: existing.product.createdById,
    })
    const targetProduct = await this.productTranslationRepo.findProductOwnerId(data.productId)
    if (!targetProduct) {
      throw NotFoundRecordException
    }
    this.validatePrivilege({
      userIdRequest: updatedById,
      roleNameRequest,
      createdById: targetProduct.createdById,
    })
    try {
      const product = await this.productTranslationRepo.update({
        id,
        updatedById,
        data,
      })
      return product
    } catch (error) {
      if (isUniqueConstraintPrismaError(error)) {
        throw ProductTranslationAlreadyExistsException
      }
      if (isNotFoundPrismaError(error) || isForeignKeyConstraintPrismaError(error)) {
        throw NotFoundRecordException
      }
      throw error
    }
  }

  async delete({
    id,
    deletedById,
    roleNameRequest,
  }: {
    id: number
    deletedById: number
    roleNameRequest: string
  }) {
    const existing = await this.productTranslationRepo.findTranslationWithOwner(id)
    if (!existing) {
      throw NotFoundRecordException
    }
    this.validatePrivilege({
      userIdRequest: deletedById,
      roleNameRequest,
      createdById: existing.product.createdById,
    })
    try {
      await this.productTranslationRepo.delete({
        id,
        deletedById,
      })
      return {
        message: 'Delete successfully',
      }
    } catch (error) {
      if (isNotFoundPrismaError(error)) {
        throw NotFoundRecordException
      }
      throw error
    }
  }
}
