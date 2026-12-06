import { INestApplicationContext } from '@nestjs/common'
import { IoAdapter } from '@nestjs/platform-socket.io'
import { ServerOptions, Server, Socket } from 'socket.io'
import { generateRoomUserId } from 'src/shared/helpers'
import { SharedWebsocketRepository } from 'src/shared/repositories/shared-websocket.repo'
import { TokenService } from 'src/shared/services/token.service'
import { createAdapter } from '@socket.io/redis-adapter'
import { createClient } from 'redis'
import envConfig, { getCorsOrigins } from 'src/shared/config'

export class WebsocketAdapter extends IoAdapter {
  private readonly sharedWebsocketRepository: SharedWebsocketRepository
  private readonly tokenService: TokenService
  private adapterConstructor: ReturnType<typeof createAdapter>
  private pubClient?: ReturnType<typeof createClient>
  private subClient?: ReturnType<typeof createClient>
  constructor(app: INestApplicationContext) {
    super(app)
    this.sharedWebsocketRepository = app.get(SharedWebsocketRepository)
    this.tokenService = app.get(TokenService)
  }

  async connectToRedis(): Promise<void> {
    this.pubClient = createClient({ url: envConfig.REDIS_URL })
    this.subClient = this.pubClient.duplicate()

    await Promise.all([this.pubClient.connect(), this.subClient.connect()])

    this.adapterConstructor = createAdapter(this.pubClient, this.subClient)
  }

  async close(): Promise<void> {
    await Promise.all([
      this.pubClient?.quit().catch(() => {}),
      this.subClient?.quit().catch(() => {}),
    ])
  }

  createIOServer(port: number, options?: ServerOptions) {
    const server: Server = super.createIOServer(port, {
      ...options,
      cors: {
        origin: getCorsOrigins(),
        credentials: true,
      },
    })

    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor)
    }

    server.of(/.*/).use((socket, next) => {
      this.authMiddleware(socket, next)
        .then(() => {})
        .catch(() => {})
    })
    return server
  }

  async authMiddleware(socket: Socket, next: (err?: any) => void) {
    const rawAuth =
      (typeof socket.handshake.auth?.token === 'string' && socket.handshake.auth.token) ||
      socket.handshake.headers.authorization
    if (!rawAuth) {
      return next(new Error('Thiếu Authorization header'))
    }
    const accessToken = rawAuth.startsWith('Bearer ') ? rawAuth.split(' ')[1] : rawAuth
    if (!accessToken) {
      return next(new Error('Thiếu access token'))
    }
    try {
      const { userId } = await this.tokenService.verifyAccessToken(accessToken)
      socket.data.userId = userId
      await socket.join(generateRoomUserId(userId))
      // await this.sharedWebsocketRepository.create({
      //   id: socket.id,
      //   userId,
      // })
      // socket.on('disconnect', async () => {
      //   await this.sharedWebsocketRepository.delete(socket.id).catch(() => {})
      // })
      next()
    } catch (error) {
      next(error)
    }
  }
}
