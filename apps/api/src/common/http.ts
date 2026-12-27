import { Body, ExecutionContext, HttpException, Injectable, Logger, PipeTransform, Query } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { z, type ZodType } from 'zod';
import { config, VERSION } from '../config.js';

/** One error shape everywhere: { code, message, requestId, details? } */
export class AppError extends HttpException {
  constructor(status: number, public readonly code: string, message: string, public readonly details?: unknown) {
    super({ code, message, details }, status);
  }
}

@Injectable()
export class ZodPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}
  transform(value: unknown) {
    const r = this.schema.safeParse(value);
    if (!r.success) throw new AppError(422, 'VALIDATION', 'Please check the highlighted fields.', z.flattenError(r.error).fieldErrors);
    return r.data;
  }
}
export const ZBody = (schema: ZodType) => Body(new ZodPipe(schema));
export const ZQuery = (schema: ZodType) => Query(new ZodPipe(schema));

const log = new Logger('HTTP');

/** The pattern, such as /v1/jobs/:id. An address nobody serves is not written down, because anything can stand in it. */
export const routeOf = (req: Request) => (req.route as { path?: string } | undefined)?.path ?? 'none';

/** Structured access log. Never logs bodies, phone numbers or tokens. */
export function requestLog(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  const requestId = randomUUID();
  res.locals['requestId'] = requestId;
  res.setHeader('x-request-id', requestId);
  // The host asks for /health every few seconds. Only a failure is worth a line.
  res.on('finish', () => (req.path.startsWith('/health') && res.statusCode < 400) || log.log(JSON.stringify({ requestId, at: new Date(start).toISOString(), version: VERSION, method: req.method, route: routeOf(req), status: res.statusCode, ms: Date.now() - start })));
  next();
}

/**
 * Render has several proxies of its own, so the nearest address is not the visitor's. Cloudflare, in front of Render,
 * always overwrites this header. Elsewhere anyone could write it, so it only counts when Render's own marker is set.
 */
function hostVisitor(req: Request): string {
  const real = req.headers['cf-connecting-ip'];
  return process.env['RENDER'] === 'true' && typeof real === 'string' && real ? real : (req.ip ?? 'unknown');
}

/** All web traffic arrives from the web server's IP. When it proves itself, we count the visitor behind it. */
export function visitor(req: Request): string {
  const secret = config().WEB_PROXY_SECRET;
  const forwarded = req.headers['x-pm-client-ip'];
  return secret && req.headers['x-pm-proxy'] === secret && typeof forwarded === 'string' && forwarded ? forwarded : hostVisitor(req);
}
@Injectable()
export class ClientThrottler extends ThrottlerGuard {
  /** Socket messages have no HTTP request to count. They only join rooms, and every write goes through REST. */
  protected override async shouldSkip(ctx: ExecutionContext): Promise<boolean> { return ctx.getType() !== 'http'; }
  protected override async getTracker(req: Request): Promise<string> { return visitor(req); }
}
