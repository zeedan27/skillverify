import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import * as express from 'express';
import * as path from 'path';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { securityHeadersMiddleware } from './common/middleware/security-headers';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const httpInstance = app.getHttpAdapter().getInstance();
  if (typeof httpInstance?.set === 'function') {
    httpInstance.set('trust proxy', 1);
    httpInstance.disable?.('x-powered-by');
  }

  app.use(securityHeadersMiddleware);
  app.use(json({ limit: '5mb' }));
  app.use(urlencoded({ extended: true, limit: '5mb' }));

  const isProd = process.env.NODE_ENV === 'production';
  const rawClientUrl = process.env.CLIENT_URL;
  const allowedOrigins = rawClientUrl
    ? rawClientUrl
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : isProd
    ? []
    : ['http://localhost:5173'];

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  if (!isProd) {
    const mockUploadsDir = path.resolve(process.cwd(), '.data/uploads');
    app.use(
      '/storage-mock',
      express.static(mockUploadsDir, { dotfiles: 'deny', index: false }),
    );
  }

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();

  const port = process.env.PORT || 3001;
  const server = await app.listen(port, '0.0.0.0');
  if (server && typeof server.keepAliveTimeout === 'number') {
    server.keepAliveTimeout = 65000;
    server.headersTimeout = 66000;
  }
  console.log(`🚀 SkillVerify Backend is listening on: http://localhost:${port}`);
}

bootstrap();
