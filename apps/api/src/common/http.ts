import { ArgumentsHost, Body, Catch, ExceptionFilter, ExecutionContext, HttpException, Injectable, Logger, PipeTransform, Query } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { z, type ZodType } from 'zod';
import { config } from '../config.js';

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

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const requestId = res.locals['requestId'] as string | undefined;
    // The framework reports a body over the limit in one of two shapes, so both end here.
    const tooLarge = () => {
      const type = ctx.getRequest<Request>().headers['content-type'] ?? '';
      const [code, message] = type.startsWith('image/jpeg') ? ['PHOTO_INVALID', 'Use a JPEG photo under 600 KB.'] : type.startsWith('audio/') ? ['VOICE_INVALID', 'Record a voice note of 1 to 60 seconds.'] : ['HTTP_413', 'We could not read that request.'];
      return res.status(413).json({ code, message, requestId });
    };
    if (error instanceof AppError) return res.status(error.getStatus()).json({ code: error.code, message: error.message, details: error.details, requestId });
    if (error instanceof HttpException) {
      const status = error.getStatus();
      if (status === 413) return tooLarge();
      return res.status(status).json({ code: status === 429 ? 'RATE_LIMITED' : `HTTP_${status}`, message: status === 429 ? 'Too many attempts. Wait a minute and try again.' : error.message, requestId });
    }
    // Body parser errors (too large, cut off) carry their own status.
    const status = (error as { statusCode?: unknown } | null)?.statusCode;
    if (typeof status === 'number' && status >= 400 && status < 500) {
      if (status === 413) return tooLarge();
      return res.status(status).json({ code: `HTTP_${status}`, message: 'We could not read that request.', requestId });
    }
    log.error(JSON.stringify({ requestId, error: error instanceof Error ? error.stack : String(error) }));
    return res.status(500).json({ code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.', requestId });
  }
}

/** Structured access log. Never logs bodies, phone numbers or tokens. */
export function requestLog(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  const requestId = randomUUID();
  res.locals['requestId'] = requestId;
  res.setHeader('x-request-id', requestId);
  // The host asks for /health every few seconds. Only a failure is worth a line.
  res.on('finish', () => (req.path.startsWith('/health') && res.statusCode < 400) || log.log(JSON.stringify({ requestId, method: req.method, path: req.path, status: res.statusCode, ms: Date.now() - start })));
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
