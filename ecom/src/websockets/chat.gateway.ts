import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets'
import { Server, Socket } from 'socket.io'
import { generateRoomUserId } from 'src/shared/helpers'

@WebSocketGateway({ namespace: 'chat' })
export class ChatGateway {
  @WebSocketServer()
  server: Server

  @SubscribeMessage('send-message')
  handleEvent(
    @ConnectedSocket() socket: Socket,
    @MessageBody() data: { toUserId: number; content: string },
  ) {
    const fromUserId = socket.data?.userId as number | undefined
    if (
      !fromUserId ||
      typeof data?.toUserId !== 'number' ||
      !Number.isInteger(data.toUserId) ||
      data.toUserId <= 0 ||
      typeof data?.content !== 'string' ||
      data.content.trim().length === 0
    ) {
      return { sent: false }
    }
    this.server.to(generateRoomUserId(data.toUserId)).emit('receive-message', {
      fromUserId,
      content: data.content,
    })
    return { sent: true }
  }
}
