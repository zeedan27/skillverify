import {
  ArgumentsHost,
  BadRequestException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter (Structured Error Logging)', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    jest.restoreAllMocks();
    process.env.NODE_ENV = originalNodeEnv;
  });

  const createMockHost = (overrides?: {
    method?: string;
    originalUrl?: string;
    headers?: Record<string, string>;
  }) => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const req = {
      method: overrides?.method ?? 'POST',
      originalUrl: overrides?.originalUrl ?? '/api/ai/generate-quiz?token=secret_query',
      headers: overrides?.headers ?? {
        authorization: 'Bearer super_secret_jwt_token',
        'x-tokens-request-id': 'req_test_123',
      },
    };

    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => req,
      }),
    } as unknown as ArgumentsHost;

    return { host, status, json };
  };

  it('redacts raw 500 error details in production and emits structured JSON error log without auth secrets', () => {
    process.env.NODE_ENV = 'production';
    const errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const filter = new HttpExceptionFilter();
    const { host, status, json } = createMockHost();

    filter.catch(new Error('Upstream failed with TOKENS_API_KEY=sk_live_secret'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 500,
        message: 'Internal server error',
      }),
    );

    expect(errorSpy).toHaveBeenCalledTimes(1);
    const loggedRaw = errorSpy.mock.calls[0][0] as string;
    expect(loggedRaw).not.toContain('super_secret_jwt_token');
    expect(loggedRaw).not.toContain('secret_query');

    const parsed = JSON.parse(loggedRaw);
    expect(parsed).toEqual(
      expect.objectContaining({
        level: 'error',
        statusCode: 500,
        method: 'POST',
        path: '/api/ai/generate-quiz',
        requestId: 'req_test_123',
        errorName: 'Error',
      }),
    );
  });

  it('returns validation ApiError envelope and logs structured JSON warn for 400 BadRequestException', () => {
    process.env.NODE_ENV = 'development';
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const filter = new HttpExceptionFilter();
    const { host, status, json } = createMockHost({
      method: 'POST',
      originalUrl: '/api/auth/login',
      headers: { 'x-request-id': 'req_val_400' },
    });

    filter.catch(new BadRequestException(['email must be an email', 'password is too short']), host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 400,
        message: 'email must be an email',
        errors: {
          validation: ['email must be an email', 'password is too short'],
        },
      }),
    );

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(warnSpy.mock.calls[0][0] as string);
    expect(parsed).toEqual(
      expect.objectContaining({
        level: 'warn',
        statusCode: 400,
        method: 'POST',
        path: '/api/auth/login',
        requestId: 'req_val_400',
      }),
    );
  });

  it('preserves structured 503 readiness errors and logs via Logger.error', () => {
    process.env.NODE_ENV = 'production';
    const errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const filter = new HttpExceptionFilter();
    const { host, status, json } = createMockHost({
      method: 'GET',
      originalUrl: '/api/healthz/ready',
      headers: {},
    });

    filter.catch(
      new ServiceUnavailableException({
        status: 'degraded',
        db: 'disconnected',
        message: 'Database unavailable',
      }),
      host,
    );

    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 503,
        message: 'Database unavailable',
      }),
    );

    expect(errorSpy).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(errorSpy.mock.calls[0][0] as string);
    expect(parsed).toEqual(
      expect.objectContaining({
        level: 'error',
        statusCode: 503,
        method: 'GET',
        path: '/api/healthz/ready',
      }),
    );
  });

  it('redacts MongoDB URI credentials, PEM private keys, and JSON secrets while bounding requestId', () => {
    process.env.NODE_ENV = 'production';
    const errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const filter = new HttpExceptionFilter();
    const { host } = createMockHost({
      method: 'GET',
      originalUrl: '/api/jobs',
      headers: {
        'x-request-id': `req_${'a'.repeat(100)}!@#`,
      },
    });

    filter.catch(
      new Error(
        'Connect mongodb+srv://dbuser:s3cr3tPass@cluster0.mongodb.net/db failed; {"apiKey":"tok_live_999"}; -----BEGIN PRIVATE KEY-----\nMIIEvAIBADAN\n-----END PRIVATE KEY-----',
      ),
      host,
    );

    const loggedRaw = errorSpy.mock.calls[0][0] as string;
    expect(loggedRaw).not.toContain('s3cr3tPass');
    expect(loggedRaw).not.toContain('tok_live_999');
    expect(loggedRaw).not.toContain('MIIEvAIBADAN');
    const parsed = JSON.parse(loggedRaw);
    expect(parsed.requestId.length).toBe(64);
    expect(parsed.requestId).not.toContain('!');
  });

  it('keeps non-empty fallback message when validation error array is empty', () => {
    process.env.NODE_ENV = 'production';
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const filter = new HttpExceptionFilter();
    const { host, status, json } = createMockHost({
      method: 'POST',
      originalUrl: '/api/auth/register-applicant',
      headers: {},
    });

    filter.catch(new BadRequestException([]), host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 400,
        message: 'Internal server error',
      }),
    );
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
