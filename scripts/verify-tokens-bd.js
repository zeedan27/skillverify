// scripts/verify-tokens-bd.js
// Non-destructive Phase 2 handshake for Auth/Env readiness, Tokens.bd API, Ollama fallback, and dev memory DB.
// NEVER prints or logs raw secret values.

require('dotenv').config();

const CURATED_MODELS = [
  'deepseek-ai/deepseek-v4.1-flash-1017',
  'z-ai/glm-5.3-flash',
  'openai/gpt-6-luna',
  'claude-haiku-5-5',
  'minimax/minimax-m3',
  'z-ai/glm-5.3',
  'anthropic/claude-sonnet-5.5',
  'moonshotai/kimi-k3.1-pro',
];

const LEGACY_PLACEHOLDERS = new Set([
  'skillverify_jwt_super_secret_key_2026_cse4181',
  'skillverify_jwt_refresh_secret_key_2026_cse4181',
]);

async function checkEnvAndAuth() {
  console.log('----------------------------------------------------');
  console.log('🔍 SkillVerify [Phase 2] - Auth, AI & Env Handshake');
  console.log('----------------------------------------------------');

  const jwtSecret = process.env.JWT_SECRET || '';
  const refreshSecret = process.env.JWT_REFRESH_SECRET || '';

  console.log(`NODE_ENV: ${process.env.NODE_ENV || 'unset'}`);
  console.log(`CLIENT_URL: ${process.env.CLIENT_URL || 'unset'}`);
  console.log(
    `JWT_SECRET: configured=${Boolean(jwtSecret)}, lengthOk=${jwtSecret.length >= 32}, isLegacyPlaceholder=${LEGACY_PLACEHOLDERS.has(jwtSecret)}`,
  );
  console.log(
    `JWT_REFRESH_SECRET: configured=${Boolean(refreshSecret)}, lengthOk=${refreshSecret.length >= 32}, isLegacyPlaceholder=${LEGACY_PLACEHOLDERS.has(refreshSecret)}`,
  );

  let memoryServerAvailable = false;
  try {
    require.resolve('mongodb-memory-server');
    memoryServerAvailable = true;
  } catch {
    memoryServerAvailable = false;
  }
  console.log(`mongodb-memory-server resolvable: ${memoryServerAvailable}`);
}

async function checkTokensBd() {
  console.log('\n--- Tokens.bd Gateway Discovery ---');
  try {
    const cfgRes = await fetch('https://tokens.bd/api/gateway/config', {
      signal: AbortSignal.timeout(8000),
    });
    const cfgBody = await cfgRes.json().catch(() => null);
    console.log(
      `GET /api/gateway/config -> HTTP ${cfgRes.status}, openaiBaseUrl=${cfgBody?.openaiBaseUrl || 'n/a'}, anthropicBaseUrl=${cfgBody?.anthropicBaseUrl || 'n/a'}`,
    );
  } catch (err) {
    console.warn(`⚠️ Gateway discovery failed: ${err.message}`);
  }

  console.log('\n--- Tokens.bd Authenticated Handshake ---');
  const apiKey = (process.env.TOKENS_API_KEY || '').trim();
  const baseUrl = (process.env.TOKENS_BASE_URL || 'https://tokens.bd/v1').replace(/\/+$/, '');

  if (!apiKey) {
    console.log('tokensBdAuth: NOT_CONFIGURED');
    console.log(
      'ℹ️ NOTICE: TOKENS_API_KEY is not set in .env. Tokens.bd live inference is inactive; Ollama/Template fallback path remains ready.',
    );
    return;
  }

  const headers = { Authorization: `Bearer ${apiKey}` };

  try {
    const modelsRes = await fetch(`${baseUrl}/models`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    const reqId = modelsRes.headers.get('x-tokens-request-id') || 'none';
    const modelsBody = await modelsRes.json().catch(() => ({}));

    if (modelsRes.ok && Array.isArray(modelsBody?.data)) {
      const availableIds = new Set(modelsBody.data.map((m) => m.id));
      const curatedCount = CURATED_MODELS.filter((id) => availableIds.has(id)).length;
      console.log(
        `GET /v1/models -> HTTP ${modelsRes.status} (x-tokens-request-id=${reqId}), totalModels=${modelsBody.data.length}, curatedAvailable=${curatedCount}/${CURATED_MODELS.length}`,
      );
    } else {
      console.warn(
        `⚠️ GET /v1/models -> HTTP ${modelsRes.status} (x-tokens-request-id=${reqId}), errorCode=${modelsBody?.error?.code || 'unknown'}`,
      );
    }
  } catch (err) {
    console.warn(`⚠️ GET /v1/models request failed: ${err.message}`);
  }

  try {
    const usageRes = await fetch(`${baseUrl}/tokens/usage`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    const reqId = usageRes.headers.get('x-tokens-request-id') || 'none';
    const usageBody = await usageRes.json().catch(() => ({}));

    if (usageRes.ok) {
      console.log(
        `GET /v1/tokens/usage -> HTTP ${usageRes.status} (x-tokens-request-id=${reqId}), plan=${usageBody?.plan?.name || 'PAYG'} (${usageBody?.plan?.tier || 'none'}), walletUsd=${usageBody?.wallet?.balanceUsd ?? 'n/a'}, capUsd=${usageBody?.key?.monthlySpendCapUsd ?? 'uncapped'}, windows=${Array.isArray(usageBody?.windows) ? usageBody.windows.length : 0}`,
      );
    } else {
      console.warn(
        `⚠️ GET /v1/tokens/usage -> HTTP ${usageRes.status} (x-tokens-request-id=${reqId}), errorCode=${usageBody?.error?.code || 'unknown'}`,
      );
    }
  } catch (err) {
    console.warn(`⚠️ GET /v1/tokens/usage request failed: ${err.message}`);
  }
}

async function checkOllama() {
  console.log('\n--- Ollama Fallback Check ---');
  const ollamaHost = (process.env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  try {
    const res = await fetch(`${ollamaHost}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const count = Array.isArray(data?.models) ? data.models.length : 0;
      console.log(`Ollama (${ollamaHost}): ONLINE (${count} models listed)`);
    } else {
      console.log(`Ollama (${ollamaHost}): HTTP ${res.status} (deterministic template fallback will engage)`);
    }
  } catch {
    console.log(`Ollama (${ollamaHost}): OFFLINE (deterministic template fallback will engage)`);
  }
}

(async () => {
  await checkEnvAndAuth();
  await checkTokensBd();
  await checkOllama();
  console.log('----------------------------------------------------');
  process.exit(0);
})();
