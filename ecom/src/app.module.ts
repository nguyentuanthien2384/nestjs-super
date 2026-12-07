import { Inject, Module, OnModuleDestroy } from '@nestjs/common'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { SharedModule } from 'src/shared/shared.module'
import { AuthModule } from 'src/routes/auth/auth.module'
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core'
import CustomZodValidationPipe from 'src/shared/pipes/custom-zod-validation.pipe'
import { ZodSerializerInterceptor } from 'nestjs-zod'
import { HttpExceptionFilter } from 'src/shared/filters/http-exception.filter'
import { LanguageModule } from 'src/routes/language/language.module'
import { PermissionModule } from 'src/routes/permission/permission.module'
import { RoleModule } from 'src/routes/role/role.module'
import { ProfileModule } from 'src/routes/profile/profile.module'
import { UserModule } from 'src/routes/user/user.module'
import { MediaModule } from 'src/routes/media/media.module'
import { BrandModule } from 'src/routes/brand/brand.module'
import { BrandTranslationModule } from 'src/routes/brand/brand-translation/brand-translation.module'
import { AcceptLanguageResolver, I18nModule, QueryResolver } from 'nestjs-i18n'
import fs from 'fs'
import path from 'path'
import { CategoryModule } from 'src/routes/category/category.module'
import { CategoryTranslationModule } from 'src/routes/category/category-translation/category-translation.module'
import { ProductModule } from 'src/routes/product/product.module'
import { ProductTranslationModule } from 'src/routes/product/product-translation/product-translation.module'
import { CartModule } from 'src/routes/cart/cart.module'
import { OrderModule } from 'src/routes/order/order.module'
import { PaymentModule } from 'src/routes/payment/payment.module'
import { BullModule } from '@nestjs/bullmq'
import { PaymentConsumer } from 'src/queues/payment.consumer'
import envConfig from 'src/shared/config'
import { WebsocketModule } from 'src/websockets/websocket.module'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { ThrottlerBehindProxyGuard } from 'src/shared/guards/throttler-behind-proxy.guard'
import { ReviewModule } from 'src/routes/review/review.module'
import { ScheduleModule } from '@nestjs/schedule'
import { RemoveRefreshTokenCronjob } from 'src/cronjobs/remove-refresh-token.cronjob'
import { CACHE_MANAGER, CacheModule } from '@nestjs/cache-manager'
import { Cache } from 'cache-manager'
import { createKeyv } from '@keyv/redis'
import { LoggerModule } from 'nestjs-pino'
import pino from 'pino'
import { redis } from 'src/shared/redis'

const isTestEnv = process.env.NODE_ENV === 'test'
const isProductionEnv = process.env.NODE_ENV === 'production'
const shouldLogToFile = envConfig.LOG_TO_FILE ? envConfig.LOG_TO_FILE === 'true' : !isProductionEnv
const distI18nPath = path.join(__dirname, 'i18n')
const srcI18nCandidates = [path.resolve('src/i18n'), path.resolve(__dirname, '../../src/i18n')]
const i18nPath =
  (!isProductionEnv ? [...srcI18nCandidates, distI18nPath] : [distI18nPath, ...srcI18nCandidates]).find((candidate) =>
    fs.existsSync(candidate),
  ) ?? distI18nPath

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: isTestEnv
        ? {
            level: 'silent',
          }
        : {
            serializers: {
              req(req: any) {
                return {
                  method: req.method,
                  url: req.url,
                  query: req.query,
                  params: req.params,
                }
              },
              res(res: any) {
                return {
                  statusCode: res.statusCode,
                }
              },
            },
            ...(shouldLogToFile
              ? {
                  stream: pino.destination({
                    dest: path.resolve('logs/app.log'),
                    sync: false, // Asynchronous logging
                    mkdir: true, // Create the directory if it doesn't exist
                  }),
                }
              : {}),
          },
    }),
    CacheModule.registerAsync({
      isGlobal: true,
      useFactory: () => {
        return {
          stores: [createKeyv(envConfig.REDIS_URL)],
        }
      },
    }),
    ScheduleModule.forRoot(),
    BullModule.forRoot({
      connection: {
        url: envConfig.REDIS_URL,
      },
    }),
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: {
        path: i18nPath,
        watch: !isProductionEnv && !isTestEnv,
      },
      resolvers: [{ use: QueryResolver, options: ['lang'] }, AcceptLanguageResolver],
      ...(isProductionEnv ? {} : { typesOutputPath: path.resolve('src/generated/i18n.generated.ts') }),
    }),
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: 'short',
          ttl: 60000, // 1 minute
          limit: 120,
        },
        {
          name: 'long',
          ttl: 120000, // 2 minutes
          limit: 240,
        },
      ],
    }),
    WebsocketModule,
    SharedModule,
    AuthModule,
    LanguageModule,
    PermissionModule,
    RoleModule,
    ProfileModule,
    UserModule,
    MediaModule,
    BrandModule,
    BrandTranslationModule,
    CategoryModule,
    CategoryTranslationModule,
    ProductModule,
    ProductTranslationModule,
    CartModule,
    OrderModule,
    PaymentModule,
    ReviewModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_PIPE,
      useClass: CustomZodValidationPipe,
    },
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerBehindProxyGuard,
    },
    PaymentConsumer,
    RemoveRefreshTokenCronjob,
  ],
})
export class AppModule implements OnModuleDestroy {
  constructor(@Inject(CACHE_MANAGER) private readonly cacheManager: Cache) {}

  async onModuleDestroy() {
    const cacheWithStores = this.cacheManager as unknown as {
      disconnect?: () => Promise<void>
      stores?: Array<{ disconnect?: () => Promise<void> }>
    }
    if (typeof cacheWithStores.disconnect === 'function') {
      await cacheWithStores.disconnect().catch(() => {})
    }
    if (Array.isArray(cacheWithStores.stores)) {
      await Promise.all(cacheWithStores.stores.map((store) => store.disconnect?.().catch(() => {})))
    }
    if (redis.status !== 'end' && redis.status !== 'wait') {
      await redis.quit().catch(() => redis.disconnect())
    }
  }
}
