import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection } from '@nestjs/mongoose';
import { SkipThrottle } from '@nestjs/throttler';
import { Connection } from 'mongoose';

@Controller('api/healthz')
@SkipThrottle()
export class HealthController {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly configService: ConfigService,
  ) {}

  @Get('live')
  live() {
    return {
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  ready() {
    const dbConnected = this.connection?.readyState === 1;
    const firebaseConfigured = Boolean(
      this.configService.get<string>('FIREBASE_PROJECT_ID') &&
        this.configService.get<string>('FIREBASE_CLIENT_EMAIL') &&
        this.configService.get<string>('FIREBASE_PRIVATE_KEY') &&
        this.configService.get<string>('FIREBASE_STORAGE_BUCKET'),
    );
    const aiTokensBdConfigured = Boolean(
      this.configService.get<string>('TOKENS_API_KEY')?.trim(),
    );

    const payload = {
      status: dbConnected ? 'ready' : 'degraded',
      db: dbConnected ? 'connected' : 'disconnected',
      storageMode: firebaseConfigured ? 'firebase' : 'local-mock',
      aiTokensBdConfigured,
      timestamp: new Date().toISOString(),
    };

    if (!dbConnected) {
      throw new ServiceUnavailableException(payload);
    }

    return payload;
  }
}
