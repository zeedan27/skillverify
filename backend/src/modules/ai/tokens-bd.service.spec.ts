import { BadRequestException, ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@skillverify/shared';
import { Job } from '../jobs/schemas/job.schema';
import { QuizGeneratorService } from './quiz-generator.service';
import { CURATED_TOKENS_MODELS, TokensBdGatewayService } from './tokens-bd.service';

describe('TokensBdGatewayService & QuizGeneratorService (Slice 3.6A)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  const createGateway = (env: Record<string, string | undefined> = {}) => {
    const configService = {
      get: jest.fn((key: string) => env[key]),
    } as unknown as ConfigService;
    return new TokensBdGatewayService(configService);
  };

  describe('TokensBdGatewayService.getGatewayStatus', () => {
    it('returns 8 curated models, populates billing & availability from /v1/models + /v1/tokens/usage, and caches for 60s', async () => {
      const fetchMock = jest.fn(async (url: string) => {
        if (url.endsWith('/models')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers({ 'x-tokens-request-id': 'req-models-1' }),
            json: async () => ({
              object: 'list',
              data: [
                { id: 'deepseek-ai/deepseek-v4.1-flash-1017' },
                { id: 'anthropic/claude-sonnet-5.5' },
              ],
            }),
          } as any;
        }
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'x-tokens-request-id': 'req-usage-1' }),
          json: async () => ({
            object: 'tokens.usage',
            plan: { name: 'Pro Monthly', tier: 'monthly' },
            wallet: { balanceUsd: 12.5 },
            key: { monthlySpendCapUsd: 25 },
          }),
        } as any;
      });
      global.fetch = fetchMock as any;

      const gateway = createGateway({
        TOKENS_API_KEY: 'tok_live_secret_do_not_leak',
        TOKENS_BASE_URL: 'https://tokens.bd/v1',
        TOKENS_DEFAULT_MODEL: 'deepseek-ai/deepseek-v4.1-flash-1017',
      });

      const status = await gateway.getGatewayStatus();

      expect(CURATED_TOKENS_MODELS).toHaveLength(8);
      expect(status.tokensBd.configured).toBe(true);
      expect(status.tokensBd.reachable).toBe(true);
      expect(status.tokensBd.walletBalanceUsd).toBe(12.5);
      expect(status.tokensBd.monthlySpendCapUsd).toBe(25);
      expect(status.tokensBd.planTier).toBe('monthly');
      expect(status.tokensBd.models).toHaveLength(8);
      expect(
        status.tokensBd.models.find((m) => m.id === 'deepseek-ai/deepseek-v4.1-flash-1017')
          ?.availableOnKey,
      ).toBe(true);
      expect(
        status.tokensBd.models.find((m) => m.id === 'z-ai/glm-5.3')?.availableOnKey,
      ).toBe(false);
      expect(JSON.stringify(status)).not.toContain('tok_live_secret_do_not_leak');

      // Second call within 60s uses cache
      await gateway.getGatewayStatus();
      expect(fetchMock).toHaveBeenCalledTimes(2);

      // Applicant redaction strips wallet/spend caps
      const redacted = await gateway.getGatewayStatus({ redactBilling: true });
      expect(redacted.tokensBd.walletBalanceUsd).toBeNull();
      expect(redacted.tokensBd.monthlySpendCapUsd).toBeNull();
    });
  });

  describe('TokensBdGatewayService.chatJsonCompletion', () => {
    it('rejects non-allowlisted models per RULE-025', async () => {
      const gateway = createGateway({ TOKENS_API_KEY: 'tok_live_abc' });

      await expect(
        gateway.chatJsonCompletion({
          model: 'unapproved/custom-model',
          systemPrompt: 'sys',
          userPrompt: 'usr',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('captures x-tokens-request-id, strips markdown fences, and returns parsed JSON + usage', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'x-tokens-request-id': 'tok-req-123' }),
        json: async () => ({
          model: 'deepseek-ai/deepseek-v4.1-flash-1017',
          choices: [
            {
              finish_reason: 'stop',
              message: { content: '```json\n{"ok":true}\n```' },
            },
          ],
          usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
        }),
      }) as any;

      const gateway = createGateway({ TOKENS_API_KEY: 'tok_live_abc' });
      const result = await gateway.chatJsonCompletion<{ ok: boolean }>({
        systemPrompt: 'Reply in JSON',
        userPrompt: 'Return ok: true',
      });

      expect(result.data).toEqual({ ok: true });
      expect(result.requestId).toBe('tok-req-123');
      expect(result.usage).toEqual({
        promptTokens: 10,
        completionTokens: 20,
        totalTokens: 30,
      });
    });

    it('fails cleanly when finish_reason is length (truncated JSON)', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'x-tokens-request-id': 'tok-req-len' }),
        json: async () => ({
          choices: [{ finish_reason: 'length', message: { content: '{"ok":' } }],
        }),
      }) as any;

      const gateway = createGateway({ TOKENS_API_KEY: 'tok_live_abc' });
      await expect(
        gateway.chatJsonCompletion({ systemPrompt: 'JSON', userPrompt: 'test' }),
      ).rejects.toThrow(/truncated/i);
    });

    it('maps 402 insufficient_credits and 429 window_exhausted without looping', async () => {
      const fetchMock = jest
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 402,
          headers: new Headers({ 'x-tokens-request-id': 'req-402' }),
          json: async () => ({
            error: { code: 'insufficient_credits', message: 'Low balance' },
          }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          headers: new Headers({
            'x-tokens-request-id': 'req-429',
            'retry-after': '3600',
          }),
          json: async () => ({
            error: { code: 'window_exhausted', message: '5h window reached' },
          }),
        });
      global.fetch = fetchMock as any;

      const gateway = createGateway({ TOKENS_API_KEY: 'tok_live_abc' });

      await expect(
        gateway.chatJsonCompletion({ systemPrompt: 'JSON', userPrompt: 'test' }),
      ).rejects.toThrow(/insufficient_credits/i);

      await expect(
        gateway.chatJsonCompletion({ systemPrompt: 'JSON', userPrompt: 'test' }),
      ).rejects.toThrow(/window_exhausted/i);

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('QuizGeneratorService Provider Routing', () => {
    it('routes template provider deterministically with RULE-024 warning and throws on unconfigured explicit tokens-bd', async () => {
      const mockJobModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({
            _id: 'job-1',
            employerId: 'emp-1',
            title: 'Senior TypeScript Engineer',
            requiredSkills: ['TypeScript', 'NestJS'],
          }),
        }),
      };

      const gateway = createGateway({});

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          QuizGeneratorService,
          { provide: getModelToken(Job.name), useValue: mockJobModel },
          { provide: TokensBdGatewayService, useValue: gateway },
        ],
      }).compile();

      const quizGenerator = module.get<QuizGeneratorService>(QuizGeneratorService);
      const employer = { sub: 'emp-1', email: 'emp@test.com', role: Role.EMPLOYER };
      const nonOwner = { sub: 'emp-2', email: 'other@test.com', role: Role.EMPLOYER };

      await expect(
        quizGenerator.generateQuestions(nonOwner, { jobId: 'job-1' }),
      ).rejects.toThrow(ForbiddenException);

      const templateRes = await quizGenerator.generateQuestions(employer, {
        jobId: 'job-1',
        count: 10,
        provider: 'template',
      });
      expect(templateRes.source).toBe('template');
      expect(templateRes.questions).toHaveLength(10);
      expect(templateRes.warnings?.some((w) => w.includes('RULE-024'))).toBe(true);

      await expect(
        quizGenerator.generateQuestions(employer, {
          jobId: 'job-1',
          provider: 'tokens-bd',
        }),
      ).rejects.toThrow(ServiceUnavailableException);

      // Issue #2: RULE-025 allowlist BadRequestException must NOT be swallowed in auto mode
      await expect(
        quizGenerator.generateQuestions(employer, {
          jobId: 'job-1',
          provider: 'auto',
          model: 'unapproved/custom-model',
        }),
      ).rejects.toThrow(BadRequestException);

      // Issue #1: Explicit ollama-cloud failure throws ServiceUnavailableException (503), not raw Error (500)
      global.fetch = jest.fn().mockRejectedValue(new Error('connect ECONNREFUSED')) as any;
      await expect(
        quizGenerator.generateQuestions(employer, {
          jobId: 'job-1',
          provider: 'ollama-cloud',
        }),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });
});
