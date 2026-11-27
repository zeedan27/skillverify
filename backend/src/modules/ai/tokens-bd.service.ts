import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AiEngineProvider,
  AiGatewayStatusResponse,
  TokensModelOption,
} from '@skillverify/shared';

export const CURATED_TOKENS_MODELS: TokensModelOption[] = [
  {
    id: 'deepseek-ai/deepseek-v4.1-flash-1017',
    name: 'DeepSeek V4.1 Flash 1017',
    provider: 'DeepSeek',
    contextWindow: '1M',
    usdPer1M: { input: 0.3, output: 1.2 },
    bdtPer1M: { input: 37.5, output: 150 },
    recommendedFor: 'Default fast structured JSON',
  },
  {
    id: 'z-ai/glm-5.3-flash',
    name: 'GLM-5.3 Flash',
    provider: 'Z.ai',
    contextWindow: '1M',
    usdPer1M: { input: 0.17, output: 0.55 },
    bdtPer1M: { input: 20.63, output: 68.75 },
    recommendedFor: 'Ultra-low-cost high-reliability',
  },
  {
    id: 'openai/gpt-6-luna',
    name: 'GPT-6 Luna',
    provider: 'OpenAI',
    contextWindow: '1.1M',
    usdPer1M: { input: 0.15, output: 0.6 },
    bdtPer1M: { input: 13.75, output: 68.75 },
    recommendedFor: 'Budget OpenAI JSON schema',
  },
  {
    id: 'claude-haiku-5-5',
    name: 'Claude Haiku 5.5',
    provider: 'Anthropic',
    contextWindow: '1M',
    usdPer1M: { input: 0.12, output: 0.55 },
    bdtPer1M: { input: 15, output: 68.75 },
    recommendedFor: 'Fast Anthropic tier',
  },
  {
    id: 'minimax/minimax-m3',
    name: 'MiniMax M3',
    provider: 'MiniMax',
    contextWindow: '1M',
    usdPer1M: { input: 0.33, output: 1.32 },
    bdtPer1M: { input: 41.25, output: 165 },
    recommendedFor: 'High-uptime general reasoning',
  },
  {
    id: 'z-ai/glm-5.3',
    name: 'GLM-5.3',
    provider: 'Z.ai',
    contextWindow: '1M',
    usdPer1M: { input: 1.25, output: 4.0 },
    bdtPer1M: { input: 156.25, output: 500 },
    recommendedFor: 'Balanced curriculum drafting',
  },
  {
    id: 'anthropic/claude-sonnet-5.5',
    name: 'Claude Sonnet 5.5',
    provider: 'Anthropic',
    contextWindow: '1M',
    usdPer1M: { input: 2.2, output: 11.0 },
    bdtPer1M: { input: 275, output: 1375 },
    recommendedFor: 'Frontier technical assessment',
  },
  {
    id: 'moonshotai/kimi-k3.1-pro',
    name: 'Kimi K3.1 Pro',
    provider: 'Moonshot',
    contextWindow: '1M',
    usdPer1M: { input: 3.0, output: 12.0 },
    bdtPer1M: { input: 312.5, output: 1375 },
    recommendedFor: 'Deep architecture reasoning',
  },
];

interface CachedStatusProbe {
  expiresAt: number;
  reachable: boolean;
  availableIds: Set<string>;
  planName: string | null;
  planTier: string | null;
  walletBalanceUsd: number | null;
  monthlySpendCapUsd: number | null;
  warning?: string;
}

export interface ChatJsonCompletionOptions {
  model?: string;
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

export interface ChatJsonCompletionResult<T> {
  data: T;
  modelUsed: string;
  requestId?: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

@Injectable()
export class TokensBdGatewayService {
  private readonly logger = new Logger(TokensBdGatewayService.name);
  private statusCache: CachedStatusProbe | null = null;
  private inFlightProbe: Promise<CachedStatusProbe> | null = null;
  private readonly statusCacheTtlMs = 60_000;

  constructor(private readonly configService: ConfigService) {}

  private getApiKey(): string {
    return (this.configService.get<string>('TOKENS_API_KEY') || '').trim();
  }

  getBaseUrl(): string {
    return (
      this.configService.get<string>('TOKENS_BASE_URL') || 'https://tokens.bd/v1'
    ).replace(/\/+$/, '');
  }

  getOllamaConfig() {
    return {
      host: (
        this.configService.get<string>('OLLAMA_HOST') || 'http://127.0.0.1:11434'
      ).replace(/\/+$/, ''),
      cloudModel:
        this.configService.get<string>('OLLAMA_CLOUD_MODEL') || 'gemma4:31b-cloud',
      localModel:
        this.configService.get<string>('OLLAMA_LOCAL_MODEL') || 'llama3:latest',
    };
  }

  isConfigured(): boolean {
    return this.getApiKey().length > 0;
  }

  isAllowedModel(modelId: string): boolean {
    return CURATED_TOKENS_MODELS.some((m) => m.id === modelId);
  }

  validateModelIfProvided(provider: AiEngineProvider, model?: string): void {
    const trimmed = model?.trim();
    if (!trimmed) return;
    if (provider === 'auto' || provider === 'tokens-bd') {
      if (!this.isAllowedModel(trimmed)) {
        throw new BadRequestException(
          `RULE-025: Model "${trimmed}" is not in the server-approved Tokens.bd catalog.`,
        );
      }
    }
  }

  getDefaultModel(): string {
    const configured = (
      this.configService.get<string>('TOKENS_DEFAULT_MODEL') || ''
    ).trim();
    if (configured && this.isAllowedModel(configured)) {
      return configured;
    }
    return CURATED_TOKENS_MODELS[0].id;
  }

  async getGatewayStatus(options?: {
    redactBilling?: boolean;
  }): Promise<AiGatewayStatusResponse> {
    const configured = this.isConfigured();
    const defaultModel = this.getDefaultModel();
    const ollama = this.getOllamaConfig();

    if (!configured) {
      return {
        tokensBd: {
          configured: false,
          reachable: false,
          defaultModel,
          planName: null,
          planTier: null,
          walletBalanceUsd: null,
          monthlySpendCapUsd: null,
          models: CURATED_TOKENS_MODELS.map((m) => ({ ...m })),
          warning: 'TOKENS_API_KEY is not configured; using Ollama / built-in template fallback.',
        },
        ollama,
      };
    }

    const probe = await this.getOrRefreshProbe();
    const redact = Boolean(options?.redactBilling);

    return {
      tokensBd: {
        configured: true,
        reachable: probe.reachable,
        defaultModel,
        planName: redact ? null : probe.planName,
        planTier: redact ? null : probe.planTier,
        walletBalanceUsd: redact ? null : probe.walletBalanceUsd,
        monthlySpendCapUsd: redact ? null : probe.monthlySpendCapUsd,
        models: CURATED_TOKENS_MODELS.map((m) => ({
          ...m,
          availableOnKey: probe.reachable ? probe.availableIds.has(m.id) : undefined,
        })),
        warning: probe.warning,
      },
      ollama,
    };
  }

  private async getOrRefreshProbe(): Promise<CachedStatusProbe> {
    if (this.statusCache && this.statusCache.expiresAt > Date.now()) {
      return this.statusCache;
    }
    if (this.inFlightProbe) {
      return this.inFlightProbe;
    }

    this.inFlightProbe = (async () => {
      const apiKey = this.getApiKey();
      const baseUrl = this.getBaseUrl();
      const headers = { Authorization: `Bearer ${apiKey}` };
      const availableIds = new Set<string>();
      let reachable = false;
      let planName: string | null = null;
      let planTier: string | null = null;
      let walletBalanceUsd: number | null = null;
      let monthlySpendCapUsd: number | null = null;
      let warning: string | undefined;

      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        try {
          const [modelsRes, usageRes] = await Promise.all([
            fetch(`${baseUrl}/models`, { headers, signal: controller.signal }),
            fetch(`${baseUrl}/tokens/usage`, { headers, signal: controller.signal }),
          ]);

          if (modelsRes.ok) {
            reachable = true;
            const modelsJson: any = await modelsRes.json().catch(() => ({}));
            if (Array.isArray(modelsJson?.data)) {
              for (const item of modelsJson.data) {
                if (typeof item?.id === 'string') {
                  availableIds.add(item.id);
                }
              }
            }
          } else {
            warning = `Tokens.bd /models returned HTTP ${modelsRes.status}`;
          }

          if (usageRes.ok) {
            reachable = true;
            const usageJson: any = await usageRes.json().catch(() => ({}));
            planName = usageJson?.plan?.name ?? null;
            planTier = usageJson?.plan?.tier ?? null;
            walletBalanceUsd =
              typeof usageJson?.wallet?.balanceUsd === 'number'
                ? usageJson.wallet.balanceUsd
                : null;
            monthlySpendCapUsd =
              typeof usageJson?.key?.monthlySpendCapUsd === 'number'
                ? usageJson.key.monthlySpendCapUsd
                : null;
          } else if (!warning) {
            warning = `Tokens.bd /tokens/usage returned HTTP ${usageRes.status}`;
          }
        } finally {
          clearTimeout(timeout);
        }
      } catch (err: any) {
        warning = `Tokens.bd gateway unreachable (${err?.message || 'network error'})`;
        this.logger.warn(warning);
      }

      const probe: CachedStatusProbe = {
        expiresAt: Date.now() + this.statusCacheTtlMs,
        reachable,
        availableIds,
        planName,
        planTier,
        walletBalanceUsd,
        monthlySpendCapUsd,
        warning,
      };
      this.statusCache = probe;
      return probe;
    })();

    try {
      return await this.inFlightProbe;
    } finally {
      this.inFlightProbe = null;
    }
  }

  async chatJsonCompletion<T>(
    opts: ChatJsonCompletionOptions,
  ): Promise<ChatJsonCompletionResult<T>> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Tokens.bd gateway is not configured (TOKENS_API_KEY missing).',
      );
    }

    const model = (opts.model || this.getDefaultModel()).trim();
    if (!this.isAllowedModel(model)) {
      throw new BadRequestException(
        `RULE-025: Model "${model}" is not in the server-approved Tokens.bd catalog.`,
      );
    }

    const rawEnvCap = Number(this.configService.get<string>('TOKENS_MAX_OUTPUT_TOKENS'));
    const envCap = Number.isFinite(rawEnvCap) && rawEnvCap > 0 ? rawEnvCap : 4096;
    const maxCap = Math.min(envCap, 4096);
    const maxTokens = Math.min(Math.max(opts.maxTokens || maxCap, 256), maxCap);
    const timeoutMs = opts.timeoutMs || 30_000;
    const baseUrl = this.getBaseUrl();
    const apiKey = this.getApiKey();

    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            temperature: opts.temperature ?? 0.3,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: opts.systemPrompt },
              { role: 'user', content: opts.userPrompt },
            ],
          }),
          signal: controller.signal,
        });

        const requestId = res.headers?.get?.('x-tokens-request-id') || undefined;

        if (!res.ok) {
          const errBody: any = await res.json().catch(() => ({}));
          const errCode = errBody?.error?.code || `http_${res.status}`;
          const errMessage = errBody?.error?.message || `Tokens.bd HTTP ${res.status}`;

          this.logger.warn(
            `Tokens.bd request failed status=${res.status} code=${errCode} requestId=${requestId || 'none'}`,
          );

          const isShortRateLimit =
            res.status === 429 &&
            ['rate_limited', 'concurrency_limit', 'rate_limit_exceeded'].includes(errCode);
          const isRetryable5xx = res.status >= 500;

          if (attempt === 0 && (isShortRateLimit || isRetryable5xx)) {
            const retryAfterSec = Number(res.headers?.get?.('retry-after') || 0);
            const delayMs = isShortRateLimit
              ? Math.min(Math.max((retryAfterSec || 1) * 1000, 300), 2500)
              : 250 + Math.floor(Math.random() * 200);
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            continue;
          }

          if (res.status === 402) {
            throw new ServiceUnavailableException(
              `Tokens.bd billing error (${errCode}): ${errMessage}. Top up at https://tokens.bd/dashboard/billing (requestId: ${requestId || 'n/a'}).`,
            );
          }
          if (res.status === 403 || res.status === 400 || res.status === 404) {
            throw new BadRequestException(
              `Tokens.bd rejected request (${errCode}): ${errMessage} (requestId: ${requestId || 'n/a'}).`,
            );
          }

          throw new ServiceUnavailableException(
            `Tokens.bd upstream error (${errCode}): ${errMessage} (requestId: ${requestId || 'n/a'}).`,
          );
        }

        const payload: any = await res.json();
        const choice = payload?.choices?.[0];
        if (!choice) {
          throw new ServiceUnavailableException(
            `Tokens.bd returned empty choices (requestId: ${requestId || 'n/a'}).`,
          );
        }

        if (choice.finish_reason === 'length') {
          throw new BadRequestException(
            `Tokens.bd JSON response truncated at max_tokens (${maxTokens}); retry or choose a concise setting (requestId: ${requestId || 'n/a'}).`,
          );
        }

        const rawContent: string = choice?.message?.content || '';
        const cleaned = this.stripJsonFences(rawContent);
        let parsed: T;
        try {
          parsed = JSON.parse(cleaned) as T;
        } catch {
          throw new ServiceUnavailableException(
            `Tokens.bd returned malformed JSON (requestId: ${requestId || 'n/a'}).`,
          );
        }

        return {
          data: parsed,
          modelUsed: payload?.model || model,
          requestId,
          usage: payload?.usage
            ? {
                promptTokens: payload.usage.prompt_tokens,
                completionTokens: payload.usage.completion_tokens,
                totalTokens: payload.usage.total_tokens,
              }
            : undefined,
        };
      } catch (err: any) {
        if (err instanceof BadRequestException || err instanceof ServiceUnavailableException) {
          throw err;
        }
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 250));
          continue;
        }
        throw new ServiceUnavailableException(
          `Tokens.bd gateway failure: ${err?.message || 'unknown error'}`,
        );
      } finally {
        clearTimeout(timeout);
      }
    }

    throw new ServiceUnavailableException('Tokens.bd gateway exhausted retries.');
  }

  async callOllamaJson<T>(opts: {
    model: string;
    systemPrompt: string;
    userPrompt: string;
    numPredict?: number;
    temperature?: number;
    timeoutMs?: number;
  }): Promise<T | null> {
    const { host } = this.getOllamaConfig();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), opts.timeoutMs || 30_000);

    try {
      const response = await fetch(`${host}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: opts.model,
          prompt: `${opts.systemPrompt}\n\n${opts.userPrompt}`,
          stream: false,
          format: 'json',
          options: {
            temperature: opts.temperature ?? 0.3,
            num_predict: opts.numPredict ?? 4096,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new ServiceUnavailableException(`Ollama returned HTTP ${response.status}`);
      }

      const data: any = await response.json();
      if (!data?.response) return null;
      const cleaned = this.stripJsonFences(String(data.response));
      return JSON.parse(cleaned) as T;
    } catch (err: any) {
      if (err instanceof ServiceUnavailableException) throw err;
      throw new ServiceUnavailableException(
        `Ollama (${opts.model}) failed: ${err?.message || 'unreachable'}`,
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private stripJsonFences(raw: string): string {
    const trimmed = raw.trim();
    const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    return fenceMatch ? fenceMatch[1].trim() : trimmed;
  }
}
