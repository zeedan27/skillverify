import { Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerGuard } from '@nestjs/throttler';

const LEGACY_JWT_PLACEHOLDER = 'skillverify_jwt_super_secret_key_2026_cse4181';

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  @Optional()
  @Inject(JwtService)
  private readonly jwtService?: JwtService;

  @Optional()
  @Inject(ConfigService)
  private readonly configService?: ConfigService;

  protected async getTracker(req: Record<string, any>): Promise<string> {
    if (req?.user?.sub) {
      return `user:${req.user.sub}`;
    }

    const authHeader: string | undefined = req?.headers?.authorization;
    if (authHeader && authHeader.startsWith('Bearer ') && this.jwtService) {
      const token = authHeader.slice(7).trim();
      if (token) {
        try {
          const secret =
            this.configService?.get<string>('JWT_SECRET') || LEGACY_JWT_PLACEHOLDER;
          const payload = this.jwtService.verify<{ sub?: string }>(token, { secret });
          if (payload?.sub) {
            return `user:${payload.sub}`;
          }
        } catch {
          // Invalid or expired token falls back to IP tracking
        }
      }
    }

    return req?.ip || 'unknown';
  }
}
