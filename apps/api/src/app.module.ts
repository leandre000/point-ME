import { Controller, Get, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_VERSION } from '@pointme/shared';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { StaffController } from './admin/staff.js';
import { TodayController } from './admin/today.js';
import { AdminController } from './admin/admin.js';
import { AlertsController, AlertsService } from './alerts/alerts.js';
import { AuthController, AuthService, SignInController } from './auth/auth.js';
import { PasswordService } from './auth/passwords.js';
import { StaffDoor, StaffDoorController } from './auth/staff-door.js';
import { BillingController, BillingService } from './billing/billing.js';
import { PublicRatingsController, RatingsController, RatingsService, StaffRatingsController } from './ratings/ratings.js';
import { GoldController, GoldService, PublicGoldController, StaffGoldController } from './billing/gold.js';
import { ProfilesController, ProfilesService, PublicProfilesController, StaffProfilesController } from './profiles/profiles.js';
import { ChecksController, ChecksService, StaffChecksController } from './checks/checks.js';
import { InvitesController, InvitesService, PublicInvitesController, StaffInvitesController } from './invites/invites.js';
import { AuthGuard, Public } from './common/auth.js';
import { CatalogInterceptor } from './common/catalog.js';
import { ErrorFilter } from './common/error-filter.js';
import { ClientThrottler } from './common/http.js';
import { canEmail, config, isSandbox, VERSION } from './config.js';
import { dataSourceOptions } from './db/data-source.js';
import { ENTITIES } from './db/entities.js';
import { EmailBudget } from './integrations/email-budget.js';
import { aiOn, AiService, EmailService, GoogleService, PaymentGateway, PushService, SmsService } from './integrations/integrations.js';
import { StorageService } from './integrations/storage.js';
import { JobsController, JobsService } from './jobs/jobs.js';
import { PhotosController, PhotosService } from './jobs/photos.js';
import { VoiceController, VoiceService } from './jobs/voice.js';
import { MaintenanceService } from './maintenance/maintenance.js';
import { ProblemsController, ProblemsService } from './problems/problems.js';
import { RealtimeGateway } from './realtime/realtime.js';
import { SupportController, SupportInboxController, SupportService } from './support/support.js';
import { BlocksController, BlocksService } from './users/blocks.js';
import { FaceController, FaceService } from './users/face.js';
import { UsersController, UsersService } from './users/users.js';
import { WaitsController, WaitsService } from './users/waits.js';

@Public() @Controller('health')
class HealthController {
  constructor(private readonly db: DataSource) {}
  /** Liveness. Must not touch the database, so uptime pings do not keep Neon's compute awake. */
  @Get() live() { return { ok: true }; }
  @Get('ready') async ready() { await this.db.query('SELECT 1'); return { ok: true, version: VERSION }; }
}

/** Lets both apps say plainly when money and test accounts are pretend. */
@Public() @Controller('site')
class SiteController { @Get() site() { return { sandbox: isSandbox(), email: canEmail() || config().SANDBOX_EMAILS.length > 0, google: Boolean(config().GOOGLE_CLIENT_ID), helpAi: aiOn(), plansFree: config().PLANS_FREE, appVersion: APP_VERSION }; } }

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: () => ({ ...dataSourceOptions(), retryAttempts: 5 }) }),
    TypeOrmModule.forFeature(ENTITIES),
    JwtModule.registerAsync({ useFactory: () => ({ secret: config().JWT_SECRET, signOptions: { expiresIn: '15m' } }) }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 600 }]),
  ],
  controllers: [RatingsController, PublicRatingsController, StaffRatingsController, InvitesController, PublicInvitesController, StaffInvitesController, ProfilesController, PublicProfilesController, StaffProfilesController, ChecksController, StaffChecksController, HealthController, ProblemsController, SiteController, StaffDoorController, AuthController, SignInController, WaitsController, BlocksController, FaceController, UsersController, JobsController, PhotosController, VoiceController, AlertsController, GoldController, PublicGoldController, StaffGoldController, BillingController, AdminController, StaffController, TodayController, SupportController, SupportInboxController],
  providers: [
    AuthGuard, RatingsService, InvitesService, ProblemsService, PasswordService, StaffDoor, AuthService, WaitsService, BlocksService, FaceService, UsersService, JobsService, PhotosService, VoiceService, AlertsService, MaintenanceService, BillingService, GoldService, RealtimeGateway, SmsService, EmailService, EmailBudget, GoogleService, PushService, PaymentGateway, AiService, StorageService, SupportService, ChecksService, ProfilesService,
    { provide: APP_GUARD, useClass: ClientThrottler }, { provide: APP_GUARD, useExisting: AuthGuard }, { provide: APP_FILTER, useClass: ErrorFilter }, { provide: APP_INTERCEPTOR, useClass: CatalogInterceptor },
  ],
})
export class AppModule {}
