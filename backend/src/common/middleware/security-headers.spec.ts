import { InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { securityHeadersMiddleware } from './security-headers';
import { StorageService } from '../../modules/storage/storage.service';

describe('Security Headers Middleware & Production Storage Guard (Slice 5.6)', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    jest.restoreAllMocks();
  });

  const runMiddleware = (urlPath: string, nodeEnv = 'development') => {
    process.env.NODE_ENV = nodeEnv;
    const headers: Record<string, string> = {};
    const req: any = { originalUrl: urlPath, url: urlPath };
    const res: any = {
      setHeader: jest.fn((key: string, value: string) => {
        headers[key] = value;
      }),
    };
    const next = jest.fn();

    securityHeadersMiddleware(req, res, next);
    return { headers, next };
  };

  it('sets required HTTP security headers and private no-store cache control on API routes', () => {
    const { headers, next } = runMiddleware('/api/auth/login?foo=1', 'development');

    expect(next).toHaveBeenCalledTimes(1);
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Content-Security-Policy']).toBe("frame-ancestors 'none'");
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Permissions-Policy']).toBe('camera=(), microphone=(), geolocation=(), payment=()');
    expect(headers['Cache-Control']).toBe('private, no-store');
    expect(headers['Pragma']).toBe('no-cache');
    expect(headers['Strict-Transport-Security']).toBeUndefined();
  });

  it('adds HSTS in production and omits no-store cache headers on /api/healthz probes', () => {
    const { headers } = runMiddleware('/api/healthz/ready', 'production');

    expect(headers['Strict-Transport-Security']).toBe('max-age=2592000');
    expect(headers['Cache-Control']).toBeUndefined();
  });

  it('fails loudly in StorageService during production when Firebase Storage is unconfigured', async () => {
    process.env.NODE_ENV = 'production';
    const mockConfig = { get: jest.fn().mockReturnValue(undefined) } as unknown as ConfigService;
    const storage = new StorageService(mockConfig);

    await expect(
      storage.uploadFile(Buffer.from('pdf'), 'cvs/u1/cv.pdf', 'application/pdf'),
    ).rejects.toThrow(InternalServerErrorException);

    await expect(storage.getDownloadUrl('cvs/u1/cv.pdf')).rejects.toThrow(
      InternalServerErrorException,
    );
  });
});
