import { Controller, Get, HttpCode, Injectable, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { STAFF_OPEN_HOURS, SUPER_PASSWORD_MIN, staffDoorSchema, type StaffDoorInput, type StaffDoorResult, type StaffDoorView } from '@pointme/shared';
import type { Request } from 'express';
import { createHmac, randomBytes } from 'node:crypto';
import { DataSource, MoreThan } from 'typeorm';
import { CurrentUser, SessionId } from '../common/auth.js';
import { deviceName } from '../common/device.js';
import { AppError, visitor, ZBody } from '../common/http.js';
import { roleOf } from '../common/roles.js';
import { config } from '../config.js';
import { AuditLog, RefreshToken, StaffDevice, User } from '../db/entities.js';
import { AuthService } from './auth.js';
import { PasswordService } from './passwords.js';

/** The staff pages of a super admin open with a password, however the person signed in. A new device also needs a code by email. */
@Injectable()
export class StaffDoor {
  constructor(private readonly db: DataSource, private readonly auth: AuthService, private readonly passwords: PasswordService) {}

  private only(u: User): string {
    if (roleOf(u) !== 'super') throw new AppError(403, 'FORBIDDEN', 'You do not have access to this.');
    if (!u.loginEmail) throw new AppError(409, 'ACCOUNT_STATE', 'Add your email address in Settings first.');
    return u.loginEmail;
  }
  private hash(token: string): string { return createHmac('sha256', config().OTP_PEPPER).update(`staff-device:${token}`).digest('hex'); }

  async state(u: User, sessionId: string | null): Promise<StaffDoorView> {
    const email = this.only(u);
    const open = sessionId !== null && await this.db.getRepository(RefreshToken).existsBy({ familyId: sessionId, userId: u.id, staffAt: MoreThan(new Date(Date.now() - STAFF_OPEN_HOURS * 3_600_000)) });
    return { open, hasPassword: (await this.passwords.of(u.id))?.long ?? false, email };
  }

  private async check(u: User, email: string, password: string, from: string): Promise<void> {
    if (!(await this.passwords.of(u.id))?.long) throw new AppError(409, 'STAFF_PASSWORD_NEEDED', 'Set a password of at least 14 characters first.');
    await this.passwords.countTry(email, from);
    if (!await this.passwords.matches(u.id, password)) throw new AppError(403, 'PASSWORD_WRONG', 'That password is not right.');
    await this.passwords.forgive(email, from);
  }
  /** One code does two things for a new device: it proves the address, and it lets a password be chosen here. */
  async open(u: User, sessionId: string | null, b: StaffDoorInput, from: string, device: string): Promise<StaffDoorResult> {
    const email = this.only(u);
    if (!sessionId) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in again.');
    if (b.set) this.auth.goodPassword(b.password, { email, name: u.name, min: SUPER_PASSWORD_MIN });
    else await this.check(u, email, b.password, from);
    const devices = this.db.getRepository(StaffDevice);
    const known = b.device && !b.set ? (await devices.update({ tokenHash: this.hash(b.device), userId: u.id }, { usedAt: new Date() })).affected : 0;
    if (!known && !b.code) {
      // A code made for this door opens nothing else, and a sign-in code does not open this door.
      await this.auth.requestOtp({ email, locale: u.locale }, from, `staff:${u.id}`);
      return { needsCode: true };
    }
    let token: string | undefined;
    if (!known) {
      await this.auth.useCode(email, b.code!, `staff:${u.id}`);
      if (b.set) await this.auth.keepPassword(u, b.password, sessionId);
      token = randomBytes(32).toString('base64url');
      await this.db.transaction(async (tx) => {
        await tx.insert(StaffDevice, { tokenHash: this.hash(token!), userId: u.id, name: device });
        await tx.insert(AuditLog, { actorId: u.id, action: 'staff.device', targetId: u.id, data: { note: device } });
      });
      void this.auth.tellByEmail(u, 'device', device);
    }
    await this.db.getRepository(RefreshToken).update({ familyId: sessionId, userId: u.id }, { staffAt: new Date() });
    return { needsCode: false, ...(token ? { device: token } : {}) };
  }
}

@ApiTags('auth') @ApiBearerAuth() @Controller('me/staff-door')
export class StaffDoorController {
  constructor(private readonly door: StaffDoor) {}
  @Get() state(@CurrentUser() u: User, @SessionId() sid: string | null) { return this.door.state(u, sid); }
  @Post() @HttpCode(200) @Throttle({ default: { limit: 60, ttl: 600_000 } }) open(@CurrentUser() u: User, @SessionId() sid: string | null, @ZBody(staffDoorSchema) b: StaffDoorInput, @Req() req: Request) { return this.door.open(u, sid, b, visitor(req), deviceName(req.headers)); }
}
