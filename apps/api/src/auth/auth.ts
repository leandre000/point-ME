import { Controller, HttpCode, Injectable, Post } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { refreshSchema, requestOtpSchema, verifyOtpSchema, type Tokens } from '@pointme/shared';
import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { IsNull, Repository } from 'typeorm';
import { Public } from '../common/auth.js';
import { AppError, ZBody } from '../common/http.js';
import { config } from '../config.js';
import { OtpCode, RefreshToken, User } from '../db/entities.js';
import { SmsService } from '../integrations/integrations.js';

const MIN = 60_000;
const hash = (v: string) => createHmac('sha256', config().OTP_PEPPER).update(v).digest('hex');

@Injectable()
export class AuthService {
  constructor(private readonly jwt: JwtService, private readonly sms: SmsService, @InjectRepository(OtpCode) private readonly otps: Repository<OtpCode>, @InjectRepository(User) private readonly users: Repository<User>, @InjectRepository(RefreshToken) private readonly refresh: Repository<RefreshToken>) {}

  async requestOtp(phone: string): Promise<{ sent: true }> {
    const last = await this.otps.findOneBy({ phone });
    if (last && Date.now() - last.sentAt.getTime() < MIN) throw new AppError(429, 'OTP_TOO_SOON', 'A code was just sent. Wait one minute before asking for another.');
    const code = this.sms.code(phone, randomInt(0, 1_000_000).toString().padStart(6, '0'));
    await this.otps.save({ phone, codeHash: hash(`${phone}:${code}`), attempts: 0, sentAt: new Date(), expiresAt: new Date(Date.now() + 5 * MIN) });
    try { await this.sms.send(phone, `${code} is your PointMe code. It expires in 5 minutes. Never share it.`); } catch (e) { await this.otps.delete({ phone }); throw e; } // Nothing arrived, so the one-minute wait does not apply.
    return { sent: true };
  }

  async verifyOtp(phone: string, code: string): Promise<Tokens> {
    // Count the attempt first, atomically, so parallel guesses cannot beat the limit.
    const counted = await this.otps.createQueryBuilder().update().set({ attempts: () => '"attempts" + 1' }).where('phone = :phone AND attempts < 5 AND "expiresAt" > now()', { phone }).execute();
    const row = counted.affected ? await this.otps.findOneBy({ phone }) : null;
    const given = Buffer.from(hash(`${phone}:${code}`));
    if (!row || !timingSafeEqual(given, Buffer.from(row.codeHash))) throw new AppError(401, 'OTP_INVALID', 'That code is wrong or has expired.');
    const used = await this.otps.delete({ phone, codeHash: row.codeHash });
    if (!used.affected) throw new AppError(401, 'OTP_INVALID', 'That code is wrong or has expired.');
    await this.users.createQueryBuilder().insert().values({ phone }).orIgnore().execute();
    const user = await this.users.findOneByOrFail({ phone });
    if (user.suspendedAt) throw new AppError(403, 'SUSPENDED', 'This account is suspended. Contact support.');
    return this.issue(user.id, randomUUID());
  }

  private async issue(userId: string, familyId: string): Promise<Tokens> {
    const refreshToken = randomBytes(32).toString('base64url');
    await this.refresh.insert({ tokenHash: hash(refreshToken), familyId, userId, expiresAt: new Date(Date.now() + 30 * 24 * 60 * MIN), usedAt: null });
    return { accessToken: await this.jwt.signAsync({ sub: userId }), refreshToken };
  }

  /** Each refresh token works once. Reusing one means it leaked, so the whole session family is revoked. */
  async rotate(token: string): Promise<Tokens> {
    const tokenHash = hash(token);
    const row = await this.refresh.findOneBy({ tokenHash });
    if (!row || row.expiresAt < new Date()) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in again.');
    const claimed = await this.refresh.update({ tokenHash, usedAt: IsNull() }, { usedAt: new Date() });
    if (!claimed.affected) { await this.refresh.delete({ familyId: row.familyId }); throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in again.'); }
    return this.issue(row.userId, row.familyId);
  }

  async logout(token: string): Promise<void> {
    const row = await this.refresh.findOneBy({ tokenHash: hash(token) });
    if (row) await this.refresh.delete({ familyId: row.familyId });
  }
}

@ApiTags('auth') @Public() @Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('otp') @HttpCode(200) @Throttle({ default: { limit: 30, ttl: 10 * MIN } }) request(@ZBody(requestOtpSchema) b: { phone: string }) { return this.auth.requestOtp(b.phone); }
  @Post('verify') @HttpCode(200) @Throttle({ default: { limit: 60, ttl: 10 * MIN } }) verify(@ZBody(verifyOtpSchema) b: { phone: string; code: string }) { return this.auth.verifyOtp(b.phone, b.code); }
  @Post('refresh') @HttpCode(200) rotate(@ZBody(refreshSchema) b: { refreshToken: string }) { return this.auth.rotate(b.refreshToken); }
  @Post('logout') @HttpCode(204) logout(@ZBody(refreshSchema) b: { refreshToken: string }) { return this.auth.logout(b.refreshToken); }
}
