import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { VERSION } from '../config.js';
import { ProblemsService } from '../problems/problems.js';
import { AppError, routeOf } from './http.js';
import { safeError } from './safe-error.js';

const log = new Logger('HTTP');

@Catch()
export class ErrorFilter implements ExceptionFilter {
  constructor(private readonly problems: ProblemsService) {}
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
    const req = ctx.getRequest<Request>();
    const keep = (what: string) => void this.problems.keep('server', { what: what.slice(0, 80), place: `${req.method} ${routeOf(req)}`.slice(0, 160), requestId, version: VERSION });
    // Another service let us down: the person sees a clear message, and staff must know.
    if (error instanceof AppError && error.getStatus() >= 500) keep(error.code);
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
    const safe = safeError(error);
    log.error(JSON.stringify({ requestId, version: VERSION, error: safe }));
    keep([safe.name, safe.code, safe.rule].filter(Boolean).join(' '));
    return res.status(500).json({ code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.', requestId });
  }
}
