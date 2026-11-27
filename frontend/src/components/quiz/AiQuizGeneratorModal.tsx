import React, { useEffect, useRef, useState } from 'react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Sparkles, AlertCircle, Check, X, Loader2, ArrowRight, RefreshCw } from 'lucide-react';
import { AiEngineProvider, GeneratedQuizResponse, QuizQuestion } from '@skillverify/shared';
import { NeoButton } from '../ui/NeoButton';
import { NeoBadge } from '../ui/NeoBadge';
import { AiEngineSelector } from '../ai/AiEngineSelector';

interface Props {
  jobId: string;
  onClose: () => void;
  onImport: (questions: Omit<QuizQuestion, '_id'>[], mode: 'replace' | 'append') => void;
}

export const AiQuizGeneratorModal: React.FC<Props> = ({
  jobId,
  onClose,
  onImport,
}) => {
  const toast = useToast();
  const [count, setCount] = useState<number>(10);
  const [multiRatio, setMultiRatio] = useState<number>(0.2);
  const [provider, setProvider] = useState<AiEngineProvider>('auto');
  const [model, setModel] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedQuizResponse | null>(null);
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

  const hasQuestions = Boolean(
    result && Array.isArray(result.questions) && result.questions.length > 0,
  );

  const handleGenerate = async () => {
    const clampedCount = Math.min(20, Math.max(10, Number(count) || 10));
    setCount(clampedCount);
    try {
      setGenerating(true);
      setErrorMessage(null);
      setResult(null);

      const res = await api.post('/ai/generate-quiz', {
        jobId,
        count: clampedCount,
        multiRatio: Number(multiRatio),
        provider,
        ...(model && (provider === 'auto' || provider === 'tokens-bd') ? { model } : {}),
      });

      setResult(res.data.data);
      toast.success(res.data.message || 'Questions generated successfully!');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to generate questions';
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
      aria-labelledby="ai-quiz-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FFFDF5] text-black rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-neo-lg border-3 border-black overflow-hidden">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b-2 border-black flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-neo-yellow border-2 border-black flex items-center justify-center shadow-neo-sm">
              <Sparkles className="w-5 h-5 text-black" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 id="ai-quiz-modal-title" className="text-base font-black text-black">
                  AI Assessment Generator
                </h3>
                <NeoBadge variant="yellow" size="sm" className="font-mono">
                  TOKENS.BD + FALLBACK
                </NeoBadge>
              </div>
              <p className="text-xs font-bold text-black/70">
                Tokens.bd Cloud Gateway with Gemma 4 / Llama 3 / Template resilience
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close AI assessment generator"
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
                  <p className="font-black uppercase tracking-wider">Generation Failed</p>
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
              {/* Configuration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ai-quiz-count"
                    className="block text-xs font-black text-black uppercase mb-1.5"
                  >
                    Question Count (Pool: 10–20)
                  </label>
                  <input
                    id="ai-quiz-count"
                    type="number"
                    min={10}
                    max={20}
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                    onBlur={() => setCount((prev) => Math.min(20, Math.max(10, prev || 10)))}
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-black bg-white text-xs font-bold text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black transition"
                  />
                  <p className="text-[11px] font-bold text-black/60 mt-1">
                    RULE-008: Assessment pools must contain 10 to 20 questions.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="ai-quiz-multi-ratio"
                    className="block text-xs font-black text-black uppercase mb-1.5"
                  >
                    Multi-Choice Question Mix
                  </label>
                  <select
                    id="ai-quiz-multi-ratio"
                    value={multiRatio}
                    onChange={(e) => setMultiRatio(Number(e.target.value))}
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-black bg-white text-xs font-bold text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black transition"
                  >
                    <option value={0}>0% Multi-choice (All Single Answer)</option>
                    <option value={0.2}>20% Multi-choice (Recommended)</option>
                    <option value={0.3}>30% Multi-choice</option>
                    <option value={0.5}>50% Multi-choice</option>
                  </select>
                  <p className="text-[11px] font-bold text-black/60 mt-1">
                    Allows candidates to select all applicable correct options.
                  </p>
                </div>
              </div>

              <AiEngineSelector
                idPrefix="ai-quiz-modal"
                provider={provider}
                model={model}
                onProviderChange={setProvider}
                onModelChange={setModel}
              />

              {/* Constitutional Notice RULE-024 */}
              <div className="p-4 bg-amber-100 rounded-xl border-2 border-black shadow-neo-sm flex items-start gap-3 text-xs text-amber-950">
                <AlertCircle className="w-5 h-5 text-amber-950 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-black uppercase tracking-wider">
                    Constitutional Rule RULE-024 Notice:
                  </p>
                  <p className="font-bold leading-relaxed">
                    AI-generated quiz questions are saved as unattached drafts. You must review
                    the questions, verify the answer keys, and explicitly confirm attachment
                    before the quiz goes live.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Generation Result Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-neo-mint text-black rounded-xl border-2 border-black shadow-neo-sm">
                <div className="flex items-start gap-2.5">
                  <Check className="w-5 h-5 text-black shrink-0 mt-0.5 stroke-[3px]" />
                  <div className="space-y-1">
                    <h4 className="text-xs font-black text-black uppercase">
                      Generated {result.questions.length} Assessment Questions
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

              {/* Warnings / Partial Fallback Advisory */}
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

              {/* Empty Draft Guard */}
              {!hasQuestions ? (
                <div
                  role="alert"
                  className="p-4 bg-amber-100 rounded-xl border-2 border-black text-amber-950 text-xs space-y-2"
                >
                  <p className="font-black uppercase">No Questions Returned</p>
                  <p className="font-bold">
                    The selected engine returned an empty question list. Please regenerate or switch to another provider before importing.
                  </p>
                </div>
              ) : (
                /* Preview of Questions */
                <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-black">
                  Questions Draft Preview
                </h4>
                <div className="max-h-64 overflow-y-auto space-y-3 pr-1">
                  {result.questions.map((q, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 bg-white text-black rounded-xl border-2 border-black shadow-neo-sm space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-black">
                          {idx + 1}. {q.text}
                        </span>
                        <span className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded border border-black bg-neo-yellow text-black uppercase">
                          {q.isMultiple ? 'Multi' : 'Single'} • {q.difficulty}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        {q.options.map((opt, oIdx) => {
                          const isCorrect = q.isMultiple
                            ? q.correctIndices?.includes(oIdx)
                            : q.correctIndex === oIdx;
                          return (
                            <div
                              key={oIdx}
                              className={`p-2 rounded-lg border-2 border-black text-black ${
                                isCorrect ? 'bg-neo-mint font-bold' : 'bg-[#FFFDF5]'
                              }`}
                            >
                              {String.fromCharCode(65 + oIdx)}) {opt}
                            </div>
                          );
                        })}
                      </div>
                      {q.explanation && (
                        <p className="text-[11px] font-medium text-black/75 italic">
                          Explanation: {q.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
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
                  <span>Drafting Questions...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-black" />
                  <span>Generate Questions</span>
                </>
              )}
            </NeoButton>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!hasQuestions}
                onClick={() => {
                  if (!hasQuestions) return;
                  onImport(result.questions, 'append');
                  onClose();
                }}
                className="px-4 py-2 rounded-xl border-2 border-black bg-white text-black font-black text-xs uppercase tracking-wider shadow-neo-sm hover:translate-x-[1px] hover:translate-y-[1px] transition disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                Append to Pool
              </button>
              <NeoButton
                type="button"
                disabled={!hasQuestions}
                onClick={() => {
                  if (!hasQuestions) return;
                  onImport(result.questions, 'replace');
                  onClose();
                }}
                variant="primary"
                size="sm"
                className="inline-flex items-center gap-1.5"
              >
                <span>Import &amp; Review (RULE-024)</span>
                <ArrowRight className="w-4 h-4" />
              </NeoButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
