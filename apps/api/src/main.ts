import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { config } from './config.js';
import { setup } from './setup.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
setup(app);
await app.listen(config().PORT, '0.0.0.0');
