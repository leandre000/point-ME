import { type CallHandler, type ExecutionContext, Injectable, type NestInterceptor } from '@nestjs/common';
import { CATALOG_HEADER, type CategoryId, isCategory, knownTo } from '@pointme/shared';
import type { Request } from 'express';
import { map, type Observable } from 'rxjs';

/** Apps from before the header know version 1. */
export const catalogOf = (req: Request): number => Number(req.headers[CATALOG_HEADER]) || 1;

/** Rewrites `category` and `skills` anywhere in an answer. An unknown service would crash an older app. */
function translate(value: unknown, version: number): unknown {
  if (Array.isArray(value)) return value.map((v) => translate(v, version));
  if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(Object.entries(value).map(([key, v]) => {
    if (key === 'category' && typeof v === 'string' && isCategory(v)) return [key, knownTo(v, version)];
    if (key === 'skills' && Array.isArray(v)) { const known = (v as CategoryId[]).filter((s) => knownTo(s, version) === s); return [key, known.length || !v.length ? known : ['other']]; }
    return [key, translate(v, version)];
  }));
}

@Injectable()
export class CatalogInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http') return next.handle();
    const version = catalogOf(ctx.switchToHttp().getRequest<Request>());
    return next.handle().pipe(map((v) => translate(v, version)));
  }
}
