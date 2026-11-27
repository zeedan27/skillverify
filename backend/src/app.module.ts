import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppThrottlerGuard } from './common/guards/rate-limit.guard';
import { getDatabaseUri } from './database.helper';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { QuizModule } from './modules/quiz/quiz.module';
import { CourseModule } from './modules/course/course.module';
import { ProgressModule } from './modules/progress/progress.module';
import { CVModule } from './modules/cv/cv.module';
import { LeaderboardModule } from './modules/leaderboard/leaderboard.module';
import { AdminModule } from './modules/admin/admin.module';
import { StorageModule } from './modules/storage/storage.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { BadgesModule } from './modules/badges/badges.module';
import { PublicModule } from './modules/public/public.module';
import { MessagesModule } from './modules/messages/messages.module';
import { AiModule } from './modules/ai/ai.module';
import { HealthController } from './modules/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const uri = await getDatabaseUri();
        return { uri };
      },
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => [
        {
          name: 'default',
          ttl: Number(configService.get<string>('THROTTLE_TTL_MS') || 60000),
          limit: Number(configService.get<string>('THROTTLE_LIMIT_DEFAULT') || 120),
        },
      ],
    }),
    StorageModule,
    NotificationsModule,
    BadgesModule,
    PublicModule,
    MessagesModule,
    AiModule,
    AuthModule,
    UsersModule,
    JobsModule,
    QuizModule,
    CourseModule,
    ProgressModule,
    CVModule,
    LeaderboardModule,
    AdminModule,
    AnalyticsModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard,
    },
  ],
})
export class AppModule {}
