import { Controller, Get, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AdminController } from './admin/admin.js';
import { AuthController, AuthService } from './auth/auth.js';
import { BillingController, BillingService } from './billing/billing.js';
import { AuthGuard, Public } from './common/auth.js';
import { ClientThrottler, ErrorFilter } from './common/http.js';
import { config } from './config.js';
import { dataSourceOptions } from './db/data-source.js';
import { ENTITIES } from './db/entities.js';
import { AiService, EmailService, PaymentGateway, PushService, SmsService, StorageService } from './integrations/integrations.js';
import { JobsController, JobsService } from './jobs/jobs.js';
import { RealtimeGateway } from './realtime/realtime.js';
import { UsersController, UsersService } from './users/users.js';

@Public() @Controller('health')
class HealthController {
  constructor(private readonly db: DataSource) {}
  /** Liveness. Must not touch the database, so uptime pings do not keep Neon's compute awake. */
  @Get() live() { return { ok: true }; }
  @Get('ready') async ready() { await this.db.query('SELECT 1'); return { ok: true }; }
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: () => ({ ...dataSourceOptions(), retryAttempts: 5 }) }),
    TypeOrmModule.forFeature(ENTITIES),
    JwtModule.registerAsync({ useFactory: () => ({ secret: config().JWT_SECRET, signOptions: { expiresIn: '15m' } }) }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
  ],
  controllers: [HealthController, AuthController, UsersController, JobsController, BillingController, AdminController],
  providers: [
    AuthGuard, AuthService, UsersService, JobsService, BillingService, RealtimeGateway, SmsService, EmailService, PushService, PaymentGateway, AiService, StorageService,
    { provide: APP_GUARD, useClass: ClientThrottler }, { provide: APP_GUARD, useExisting: AuthGuard }, { provide: APP_FILTER, useClass: ErrorFilter },
  ],
})
export class AppModule {}
