import { AppThrottlerGuard } from './rate-limit.guard';

describe('AppThrottlerGuard', () => {
  it('tracks authenticated requests by user:<subId> and unauthenticated requests by IP', async () => {
    const guard = Object.create(AppThrottlerGuard.prototype) as AppThrottlerGuard;

    await expect(
      (guard as any).getTracker({ user: { sub: 'user-42' }, ip: '10.0.0.1' }),
    ).resolves.toBe('user:user-42');

    await expect(
      (guard as any).getTracker({ ip: '192.168.1.50' }),
    ).resolves.toBe('192.168.1.50');

    await expect((guard as any).getTracker({})).resolves.toBe('unknown');
  });
});
