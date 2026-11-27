import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    if (req?.user?.sub) {
      return `user:${req.user.sub}`;
    }
    return req?.ip || 'unknown';
  }
}
