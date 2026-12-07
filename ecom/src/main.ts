import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { NestExpressApplication } from '@nestjs/platform-express'
import { WebsocketAdapter } from 'src/websockets/websocket.adapter'
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger'
import { cleanupOpenApiDoc } from 'nestjs-zod'
import helmet from 'helmet'
import envConfig, { getCorsOrigins, getTrustProxy } from 'src/shared/config'
// import { LoggingInterceptor } from 'src/shared/interceptor/logging.interceptor'
import { Logger } from 'nestjs-pino'

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true })
  app.useLogger(app.get(Logger))
  app.enableShutdownHooks()
  app.set('trust proxy', getTrustProxy())
  app.enableCors({
    origin: getCorsOrigins(),
    credentials: true,
  })
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
  // app.useGlobalInterceptors(new LoggingInterceptor())

  const enableSwagger =
    envConfig.ENABLE_SWAGGER !== undefined ? envConfig.ENABLE_SWAGGER === 'true' : envConfig.NODE_ENV !== 'production'
  if (enableSwagger) {
    const builder = new DocumentBuilder()
      .setTitle('Ecommerce API')
      .setDescription('The API for the ecommerce application')
      .setVersion('1.0')
      .addBearerAuth()
      .addApiKey(
        {
          name: 'authorization',
          type: 'apiKey',
          in: 'header',
        },
        'payment-api-key',
      )
    if (envConfig.SWAGGER_SERVER_URL) {
      builder.addServer(envConfig.SWAGGER_SERVER_URL)
    }
    const config = builder.build()
    const documentFactory = SwaggerModule.createDocument(app, config)
    SwaggerModule.setup('api', app, cleanupOpenApiDoc(documentFactory), {
      swaggerOptions: {
        persistAuthorization: true,
      },
    })
  }

  const websocketAdapter = new WebsocketAdapter(app)
  await websocketAdapter.connectToRedis()
  app.useWebSocketAdapter(websocketAdapter)

  await app.listen(envConfig.PORT, '0.0.0.0')
}
void bootstrap()
