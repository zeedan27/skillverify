import React, { useEffect, useRef, useState } from 'react';
import {
  AiEngineProvider,
  GeneratedCourseResponse,
} from '@skillverify/shared';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { AiEngineSelector } from '../ai/AiEngineSelector';
import { NeoBadge } from '../ui/NeoBadge';
import { NeoButton } from '../ui/NeoButton';

interface Props {
  jobId: string;
  onClose: () => void;
  onImport: (draft: GeneratedCourseResponse, mode: 'replace' | 'append') => void;
}

export const AiCourseGeneratorModal: React.FC<Props> = ({
  jobId,
  onClose,
  onImport,
}) => {
  const toast = useToast();
  const [moduleCount, setModuleCount] = useState<number>(4);
  const [includeCheckpoints, setIncludeCheckpoints] = useState<boolean>(true);
  const [provider, setProvider] = useState<AiEngineProvider>('auto');
  const [model, setModel] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedCourseResponse | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousActive = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousActive?.focus?.();
    };
  }, [onClose]);

  const hasModules = Boolean(
    result && Array.isArray(result.modules) && result.modules.length > 0,
  );

  const handleGenerate = async () => {
    try {
      setGenerating(true);
      setErrorMessage(null);
      setResult(null);

      const res = await api.post('/ai/generate-course', {
        jobId,
        moduleCount: Number(moduleCount),
        includeCheckpoints,
        provider,
        ...(model && (provider === 'auto' || provider === 'tokens-bd') ? { model } : {}),
      });

      setResult(res.data.data);
      toast.success(res.data.message || 'Course curriculum draft generated!');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to draft grooming curriculum';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-course-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FFFDF5] text-black rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-neo-lg border-3 border-black overflow-hidden">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b-2 border-black flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-neo-yellow border-2 border-black flex items-center justify-center shadow-neo-sm">
              <BookOpen className="w-5 h-5 text-black" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 id="ai-course-modal-title" className="text-base font-black text-black">
                  AI Curriculum Generator
                </h3>
                <NeoBadge variant="yellow" size="sm" className="font-mono">
                  RULE-024 DRAFT
                </NeoBadge>
              </div>
              <p className="text-xs font-bold text-black/70">
                Draft structured remediation modules &amp; checkpoint micro-quizzes
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close AI curriculum generator"
            className="p-1.5 rounded-lg border-2 border-black bg-white hover:bg-yellow-100 shadow-neo-sm transition text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-5">
          {errorMessage && (
            <div
              role="alert"
              className="p-4 bg-red-50 border-2 border-black rounded-xl shadow-neo-sm text-black space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-alert-red shrink-0 mt-0.5" />
                <div className="flex-1 text-xs">
                  <p className="font-black uppercase tracking-wider">Curriculum Drafting Failed</p>
                  <p className="font-bold mt-0.5">{errorMessage}</p>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={generating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-2 border-black bg-main text-black font-black text-xs shadow-neo-sm hover:translate-x-[1px] hover:translate-y-[1px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          )}

          {!result ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ai-course-module-count"
                    className="block text-xs font-black text-black uppercase mb-1.5"
                  >
                    Module Count (3–6 Modules)
                  </label>
                  <select
                    id="ai-course-module-count"
                    value={moduleCount}
                    onChange={(e) => setModuleCount(Number(e.target.value))}
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-black bg-white text-xs font-bold text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                  >
                    <option value={3}>3 Modules (Focused)</option>
                    <option value={4}>4 Modules (Recommended)</option>
                    <option value={5}>5 Modules (Comprehensive)</option>
                    <option value={6}>6 Modules (Deep Dive)</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <label
                    htmlFor="ai-course-checkpoints"
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-2 border-black bg-white cursor-pointer select-none"
                  >
                    <input
                      id="ai-course-checkpoints"
                      type="checkbox"
                      checked={includeCheckpoints}
                      onChange={(e) => setIncludeCheckpoints(e.target.checked)}
                      className="w-4 h-4 rounded border-2 border-black text-black focus-visible:ring-2 focus-visible:ring-black"
                    />
                    <span className="text-xs font-black text-black">
                      Include Checkpoint Micro-Quizzes (RULE-019)
                    </span>
                  </label>
                </div>
              </div>

              <AiEngineSelector
                idPrefix="ai-course-modal"
                provider={provider}
                model={model}
                onProviderChange={setProvider}
                onModelChange={setModel}
              />

              <div className="p-4 bg-amber-100 rounded-xl border-2 border-black shadow-neo-sm flex items-start gap-3 text-xs text-amber-950">
                <AlertCircle className="w-5 h-5 text-amber-950 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-black uppercase tracking-wider">
                    Unattached Draft Guarantee (RULE-024):
                  </p>
                  <p className="font-bold leading-relaxed">
                    Generated modules and checkpoint questions remain unattached drafts until you
                    import, verify the study content and answer keys, and save the course.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-neo-mint text-black rounded-xl border-2 border-black shadow-neo-sm">
                <div className="flex items-start gap-2.5">
                  <Check className="w-5 h-5 text-black shrink-0 mt-0.5 stroke-[3px]" />
                  <div className="space-y-1">
                    <h4 className="text-xs font-black text-black uppercase">
                      Drafted {result.modules.length} Remediation Modules
                    </h4>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-black">
                      <span>
                        Source:{' '}
                        <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-black text-black">
                          {result.source}
                        </code>
                      </span>
                      {result.modelUsed && (
                        <span>
                          Model:{' '}
                          <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-black text-black">
                            {result.modelUsed}
                          </code>
                        </span>
                      )}
                      {Boolean(result.usage?.totalTokens) && (
                        <span>Tokens: {result.usage?.totalTokens}</span>
                      )}
                      {result.requestId && (
                        <span className="font-mono text-[10px]">ID: {result.requestId}</span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="text-xs font-black uppercase text-black underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black rounded px-1"
                >
                  Regenerate
                </button>
              </div>

              {result.warnings && result.warnings.length > 0 && (
                <div className="p-3 bg-amber-100 rounded-xl border-2 border-black text-[11px] text-amber-950 space-y-1 font-bold">
                  {result.warnings.map((w, idx) => (
                    <p key={idx} className="flex items-start gap-1.5">
                      <span>•</span>
                      <span>{w}</span>
                    </p>
                  ))}
                </div>
              )}

              {!hasModules ? (
                <div
                  role="alert"
                  className="p-4 bg-amber-100 rounded-xl border-2 border-black text-amber-950 text-xs space-y-1"
                >
                  <p className="font-black uppercase">No Modules Returned</p>
                  <p className="font-bold">
                    The selected engine returned an empty curriculum. Please regenerate or switch providers before importing.
                  </p>
                </div>
              ) : (
                <>
                  <div className="p-3.5 rounded-xl border-2 border-black bg-white text-black space-y-1">
                    <div className="text-xs font-black">{result.title}</div>
                    <p className="text-[11px] font-semibold text-black/75">{result.description}</p>
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-3 pr-1">
                {result.modules.map((mod, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 bg-white text-black rounded-xl border-2 border-black shadow-neo-sm space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-black">
                        #{mod.order || idx + 1} · {mod.title}
                      </span>
                      <span className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded border border-black bg-neo-yellow text-black uppercase">
                        {mod.type}
                      </span>
                    </div>

                    {mod.content?.text && (
                      <p className="text-[11px] font-medium text-black/80 whitespace-pre-line line-clamp-4">
                        {mod.content.text}
                      </p>
                    )}

                    {mod.checkpoint?.questions && mod.checkpoint.questions.length > 0 && (
                      <div className="p-2.5 rounded-lg border-2 border-black bg-[#FFFDF5] space-y-1.5">
                        <div className="text-[10px] font-black uppercase text-black">
                          Checkpoint Micro-Quiz (RULE-019)
                        </div>
                        {mod.checkpoint.questions.map((cq, cqIdx) => (
                          <div key={cqIdx} className="space-y-1.5">
                            <p className="text-[11px] font-bold text-black">{cq.text}</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                              {cq.options.map((opt, optIdx) => (
                                <div
                                  key={optIdx}
                                  className={`px-2 py-1 rounded border border-black text-black ${
                                    cq.correctIndex === optIdx
                                      ? 'bg-neo-mint font-bold'
                                      : 'bg-white'
                                  }`}
                                >
                                  {String.fromCharCode(65 + optIdx)}) {opt}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:px-6 border-t-2 border-black bg-white flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-black uppercase text-black/70 hover:text-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black rounded px-2 py-1"
          >
            Cancel
          </button>

          {!result ? (
            <NeoButton
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              variant="primary"
              size="sm"
              className="inline-flex items-center gap-2"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span>Drafting Curriculum...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-black" />
                  <span>Generate Course Draft</span>
                </>
              )}
            </NeoButton>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!hasModules}
                onClick={() => {
                  if (!hasModules) return;
                  onImport(result, 'append');
                  onClose();
                }}
                className="px-4 py-2 rounded-xl border-2 border-black bg-white text-black font-black text-xs uppercase tracking-wider shadow-neo-sm hover:translate-x-[1px] hover:translate-y-[1px] transition disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                Append Modules
              </button>
              <NeoButton
                type="button"
                disabled={!hasModules}
                onClick={() => {
                  if (!hasModules) return;
                  onImport(result, 'replace');
                  onClose();
                }}
                variant="primary"
                size="sm"
                className="inline-flex items-center gap-1.5"
              >
                <span>Replace Curriculum Draft</span>
                <ArrowRight className="w-4 h-4" />
              </NeoButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
