import React, { useEffect, useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AiEngineProvider, AiGatewayStatusResponse } from '@skillverify/shared';
import { Cpu, Sparkles, AlertTriangle } from 'lucide-react';
import api from '../../api/client';

interface AiEngineSelectorProps {
  provider: AiEngineProvider;
  model: string;
  onProviderChange: (provider: AiEngineProvider) => void;
  onModelChange: (model: string) => void;
  compact?: boolean;
  idPrefix?: string;
}

const PROVIDER_OPTIONS: { value: AiEngineProvider; label: string }[] = [
  { value: 'auto', label: 'Auto (Tokens.bd → Ollama → Template)' },
  { value: 'tokens-bd', label: 'Tokens.bd Cloud' },
  { value: 'ollama-cloud', label: 'Ollama Cloud (Gemma 4)' },
  { value: 'ollama-local', label: 'Ollama Local (Llama 3)' },
  { value: 'template', label: 'Built-in Template' },
];

export const AiEngineSelector: React.FC<AiEngineSelectorProps> = ({
  provider,
  model,
  onProviderChange,
  onModelChange,
  compact = false,
  idPrefix,
}) => {
  const autoId = useId();
  const baseId = idPrefix || autoId;
  const providerSelectId = `${baseId}-provider`;
  const modelSelectId = `${baseId}-model`;

  const { data: status, isLoading, isError } = useQuery<AiGatewayStatusResponse>({
    queryKey: ['ai-gateway-status'],
    queryFn: async () => {
      const res = await api.get('/ai/status');
      return res.data.data;
    },
    staleTime: 60_000,
    retry: 1,
  });

  useEffect(() => {
    if (!model && status?.tokensBd?.defaultModel) {
      onModelChange(status.tokensBd.defaultModel);
    }
  }, [model, status?.tokensBd?.defaultModel, onModelChange]);

  const models = status?.tokensBd?.models || [];
  const selectedModel = models.find((m) => m.id === (model || status?.tokensBd?.defaultModel));
  const modelPickerEnabled = provider === 'auto' || provider === 'tokens-bd';

  const isTokensReady = Boolean(status?.tokensBd?.configured && status?.tokensBd?.reachable);
  const walletLabel =
    typeof status?.tokensBd?.walletBalanceUsd === 'number'
      ? `Wallet $${status.tokensBd.walletBalanceUsd.toFixed(2)}`
      : status?.tokensBd?.planName || 'Gateway Online';

  return (
    <div
      className={`rounded-xl border-2 border-black bg-[#FFFDF5] text-black shadow-neo-sm ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-black">
          <Cpu className="w-3.5 h-3.5 stroke-[2.5px]" />
          <span>AI Engine &amp; Model Routing</span>
        </div>

        {isLoading ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border-2 border-black bg-white text-black text-[11px] font-black animate-pulse">
            Checking Gateway...
          </span>
        ) : isTokensReady ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border-2 border-black bg-success-mint text-black text-[11px] font-black">
            <span className="w-2 h-2 rounded-full bg-black" aria-hidden="true" />
            <span>Tokens.bd Ready • {walletLabel}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border-2 border-black bg-amber-300 text-black text-[11px] font-black">
            <AlertTriangle className="w-3 h-3 stroke-[2.5px]" aria-hidden="true" />
            <span>
              {isError ? 'Gateway Status Unavailable' : 'Tokens.bd Offline'} → Fallback Ready
            </span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor={providerSelectId}
            className="block text-[11px] font-black uppercase tracking-wider text-black mb-1"
          >
            Inference Provider
          </label>
          <select
            id={providerSelectId}
            value={provider}
            onChange={(e) => onProviderChange(e.target.value as AiEngineProvider)}
            className="w-full px-3 py-2 rounded-lg border-2 border-black bg-white text-xs font-bold text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-1"
          >
            {PROVIDER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={modelSelectId}
            className="block text-[11px] font-black uppercase tracking-wider text-black mb-1"
          >
            Tokens.bd Model (BDT / USD per 1M)
          </label>
          <select
            id={modelSelectId}
            value={model || status?.tokensBd?.defaultModel || ''}
            disabled={!modelPickerEnabled || models.length === 0}
            onChange={(e) => onModelChange(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border-2 border-black bg-white text-xs font-bold text-black disabled:bg-slate-100 disabled:text-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-1"
          >
            {models.length === 0 ? (
              <option value="">
                {isLoading ? 'Loading curated models...' : 'Default Server Model'}
              </option>
            ) : (
              models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} — ৳{m.bdtPer1M.input}/৳{m.bdtPer1M.output} · ${m.usdPer1M.input}/$
                  {m.usdPer1M.output}
                  {m.availableOnKey === false ? ' (Key Restricted)' : ''}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {selectedModel && modelPickerEnabled && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-black/80 pt-0.5">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-black" aria-hidden="true" />
            <span>{selectedModel.recommendedFor}</span>
          </span>
          <span className="font-mono text-[10px] text-black">
            {selectedModel.contextWindow} ctx · ৳{selectedModel.bdtPer1M.input}/৳
            {selectedModel.bdtPer1M.output} per 1M
          </span>
        </div>
      )}
    </div>
  );
};
