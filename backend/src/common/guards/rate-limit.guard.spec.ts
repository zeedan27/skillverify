import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AppThrottlerGuard } from './rate-limit.guard';

describe('AppThrottlerGuard', () => {
  const createGuard = (verifiedSub?: string) => {
    const guard = Object.create(AppThrottlerGuard.prototype) as AppThrottlerGuard;
    (guard as any).jwtService = {
      verify: jest.fn((token: string) => {
        if (verifiedSub && token === 'valid.jwt.token') {
          return { sub: verifiedSub };
        }
        throw new Error('invalid token');
      }),
    } as unknown as JwtService;
    (guard as any).configService = {
      get: jest.fn().mockReturnValue('test-secret'),
    } as unknown as ConfigService;
    return guard;
  };

  it('tracks authenticated requests by user:<subId> when req.user is populated', async () => {
    const guard = createGuard();

    await expect(
      (guard as any).getTracker({ user: { sub: 'user-42' }, ip: '10.0.0.1' }),
    ).resolves.toBe('user:user-42');
  });

  it('verifies Bearer token when APP_GUARD runs before JwtAuthGuard and falls back to IP on invalid tokens', async () => {
    const guard = createGuard('user-99');

    await expect(
      (guard as any).getTracker({
        headers: { authorization: 'Bearer valid.jwt.token' },
        ip: '10.0.0.2',
      }),
    ).resolves.toBe('user:user-99');

    await expect(
      (guard as any).getTracker({
        headers: { authorization: 'Bearer forged.token' },
        ip: '10.0.0.3',
      }),
    ).resolves.toBe('10.0.0.3');

    await expect((guard as any).getTracker({})).resolves.toBe('unknown');
  });
});
