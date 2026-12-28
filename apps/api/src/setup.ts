import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { MAX_PHOTO_BYTES, MAX_VOICE_BYTES, VOICE_TYPES } from '@pointme/shared';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { requestLog } from './common/http.js';
import { config } from './config.js';

export function setup(app: NestExpressApplication): void {
  const c = config();
  app.set('trust proxy', 1); // Render terminates TLS one hop away; needed for correct rate limiting by IP.
  app.use(helmet());
  app.use(requestLog);
  // Otherwise the web framework writes its own error page here, with weaker rules than ours.
  app.use((req: Request, res: Response, next: NextFunction) => { if (/^\/(v1|health|docs)/.test(req.path)) next(); else res.status(404).json({ code: 'NOT_FOUND', message: 'Nothing here.' }); });
  app.useBodyParser('raw', { type: 'image/jpeg', limit: MAX_PHOTO_BYTES });
  app.useBodyParser('raw', { type: Object.values(VOICE_TYPES), limit: MAX_VOICE_BYTES });
  app.enableCors({ origin: c.CORS_ORIGINS.split(',') });
  app.setGlobalPrefix('v1', { exclude: ['health', 'health/ready'] });
  app.enableShutdownHooks();
  if (c.NODE_ENV !== 'production') SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('PointMe API').setVersion('1').addBearerAuth().build()));
}
