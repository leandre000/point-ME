import { Logger } from '@nestjs/common';
import { ConnectedSocket, MessageBody, OnGatewayConnection, SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { InjectRepository } from '@nestjs/typeorm';
import type { Server, Socket } from 'socket.io';
import { Repository } from 'typeorm';
import { AuthGuard } from '../common/auth.js';
import { Job } from '../db/entities.js';

/** Delivery only. All writes go through REST, so there is one place for validation and permissions. */
@WebSocketGateway({ cors: { origin: (process.env['CORS_ORIGINS'] ?? 'http://localhost:3000').split(',') } })
export class RealtimeGateway implements OnGatewayConnection {
  private readonly log = new Logger('Realtime');
  @WebSocketServer() server: Server;
  constructor(private readonly guard: AuthGuard, @InjectRepository(Job) private readonly jobs: Repository<Job>) {}

  async handleConnection(socket: Socket) {
    try {
      const { user, sessionId } = await this.guard.authenticate(String(socket.handshake.auth['token'] ?? ''));
      socket.data.userId = user.id;
      await socket.join([`user:${user.id}`, ...(sessionId ? [`session:${sessionId}`] : [])]);
      socket.emit('ready');
    } catch { this.log.debug('rejected socket'); socket.disconnect(true); }
  }

  @SubscribeMessage('job:join')
  async join(@ConnectedSocket() socket: Socket, @MessageBody() jobId: string): Promise<{ ok: boolean }> {
    const job = /^[0-9a-f-]{36}$/.test(String(jobId)) ? await this.jobs.findOneBy({ id: jobId }) : null;
    const userId = socket.data.userId as string | undefined;
    if (!job || !userId || (job.clientId !== userId && job.workerId !== userId)) return { ok: false };
    await socket.join(`job:${jobId}`);
    return { ok: true };
  }

  toJob(jobId: string, event: string, data: unknown) { this.server?.to(`job:${jobId}`).emit(event, data); }
  /** A suspended person must not keep listening on an old connection. */
  disconnect(userId: string) { this.server?.in(`user:${userId}`).disconnectSockets(true); }
  endSession(id: string) { this.server?.in(`session:${id}`).disconnectSockets(true); }
  toUser(userId: string, event: string, data: unknown) { this.server?.to(`user:${userId}`).emit(event, data); }
}
