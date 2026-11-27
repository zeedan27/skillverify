import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HealthController } from './health.controller';

describe('HealthController (/api/healthz/*)', () => {
  const createController = (readyState: number, env: Record<string, string | undefined> = {}) => {
    const mockConnection: any = { readyState };
    const mockConfig: any = {
      get: jest.fn((key: string) => env[key]),
    } as unknown as ConfigService;

    return new HealthController(mockConnection, mockConfig);
  };

  it('GET /api/healthz/live returns ok status and uptime without DB access', () => {
    const controller = createController(0);
    const result = controller.live();

    expect(result.status).toBe('ok');
    expect(typeof result.uptimeSeconds).toBe('number');
    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(typeof result.timestamp).toBe('string');
  });

  it('GET /api/healthz/ready returns ready payload when DB is connected', () => {
    const controller = createController(1, {
      TOKENS_API_KEY: 'tok_live_configured',
      FIREBASE_PROJECT_ID: 'proj',
      FIREBASE_CLIENT_EMAIL: 'svc@proj.iam.gserviceaccount.com',
      FIREBASE_PRIVATE_KEY: 'key',
      FIREBASE_STORAGE_BUCKET: 'bucket',
    });

    const result = controller.ready();

    expect(result.status).toBe('ready');
    expect(result.db).toBe('connected');
    expect(result.storageMode).toBe('firebase');
    expect(result.aiTokensBdConfigured).toBe(true);
    expect(typeof result.timestamp).toBe('string');
  });

  it('GET /api/healthz/ready throws ServiceUnavailableException (503) when DB is disconnected', () => {
    const controller = createController(0, {});

    let caught: any;
    try {
      controller.ready();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ServiceUnavailableException);
    const response = caught.getResponse();
    expect(response.status).toBe('degraded');
    expect(response.db).toBe('disconnected');
    expect(response.storageMode).toBe('local-mock');
    expect(response.aiTokensBdConfigured).toBe(false);
  });
});
