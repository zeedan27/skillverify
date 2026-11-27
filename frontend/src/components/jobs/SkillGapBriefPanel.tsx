import React, { useState } from 'react';
import { AiEngineProvider, SkillGapBriefResponse } from '@skillverify/shared';
import {
  AlertCircle,
  BookOpenCheck,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { AiEngineSelector } from '../ai/AiEngineSelector';
import { NeoButton } from '../ui/NeoButton';
import { NeoCard } from '../ui/NeoCard';

interface SkillGapBriefPanelProps {
  jobId: string;
  missingSkillsCount: number;
}

const PRIORITY_BADGE: Record<'high' | 'medium' | 'low', { label: string; className: string }> = {
  high: {
    label: 'HIGH PRIORITY',
    className: 'bg-rose-100 text-black border border-black',
  },
  medium: {
    label: 'MEDIUM PRIORITY',
    className: 'bg-amber-100 text-black border border-black',
  },
  low: {
    label: 'LOW PRIORITY',
    className: 'bg-neo-mint text-black border border-black',
  },
};

export const SkillGapBriefPanel: React.FC<SkillGapBriefPanelProps> = ({
  jobId,
  missingSkillsCount,
}) => {
  const toast = useToast();
  const [provider, setProvider] = useState<AiEngineProvider>('auto');
  const [model, setModel] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [brief, setBrief] = useState<SkillGapBriefResponse | null>(null);

  const handleGenerateBrief = async () => {
    try {
      setLoading(true);
      setErrorMessage(null);
      const res = await api.post('/ai/skill-gap-brief', {
        jobId,
        provider,
        ...(model && (provider === 'auto' || provider === 'tokens-bd') ? { model } : {}),
      });
      setBrief(res.data.data);
      toast.success('Personalized study plan generated!');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Unable to generate study plan right now.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <NeoCard
      variant="default"
      borderWidth="2"
      shadowSize="sm"
      padding="md"
      className="mt-5 bg-[#FFFDF5] dark:bg-[#FFFDF5] text-black dark:text-black space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <BookOpenCheck className="w-4 h-4 text-black stroke-[2.5px]" aria-hidden="true" />
            <h4 className="text-sm font-black text-black">
              Personalized Skill-Gap Study Plan
            </h4>
            <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-amber-100 text-black border border-black text-[10px] font-black">
              {missingSkillsCount > 0
                ? `${missingSkillsCount} Missing Skill${missingSkillsCount === 1 ? '' : 's'}`
                : 'All Listed Skills Matched'}
            </span>
          </div>
          <p className="text-xs font-bold text-black/75">
            Actionable preparation checklist tailored to your profile and this role.
          </p>
        </div>

        <NeoButton
          type="button"
          variant="primary"
          size="sm"
          disabled={loading}
          onClick={handleGenerateBrief}
          className="inline-flex items-center gap-1.5 shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
              <span>Building Plan...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-black" />
              <span>{brief ? 'Refresh Study Plan' : 'Generate Study Plan'}</span>
            </>
          )}
        </NeoButton>
      </div>

      {/* Engine & Model Picker */}
      <AiEngineSelector
        idPrefix="skill-gap-brief"
        compact
        provider={provider}
        model={model}
        onProviderChange={setProvider}
        onModelChange={setModel}
      />

      {/* Fatal Error State */}
      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 bg-red-50 border-2 border-black rounded-xl text-black flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2 text-xs">
            <AlertCircle className="w-4 h-4 text-alert-red shrink-0 mt-0.5" />
            <div>
              <p className="font-black uppercase">Could not generate study plan</p>
              <p className="font-bold">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleGenerateBrief}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-2 border-black bg-main text-black text-xs font-black shadow-neo-sm self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Try Again</span>
          </button>
        </div>
      )}

      {/* Loading Skeleton State */}
      {loading && (
        <div className="space-y-2.5 animate-pulse" aria-busy="true" aria-live="polite">
          <div className="h-12 rounded-xl border-2 border-black/30 bg-yellow-100/70" />
          <div className="h-20 rounded-xl border-2 border-black/30 bg-white" />
          <div className="h-20 rounded-xl border-2 border-black/30 bg-white" />
        </div>
      )}

      {/* Idle State */}
      {!loading && !brief && !errorMessage && (
        <div className="p-3.5 rounded-xl border-2 border-dashed border-black/40 bg-white text-xs font-bold text-black/80">
          Select an AI engine above and click <strong>Generate Study Plan</strong> to get prioritized
          focus topics and practice tasks before entering the timed assessment.
        </div>
      )}

      {/* Success State */}
      {!loading && brief && (
        <div className="space-y-3" aria-live="polite">
          {brief.source === 'template' && provider !== 'template' && (
            <div className="p-2.5 rounded-lg border-2 border-black bg-amber-100 text-amber-950 text-[11px] font-bold">
              Cloud AI engine unavailable — generated using SkillVerify&apos;s deterministic study-plan template.
            </div>
          )}

          <div className="p-3.5 rounded-xl border-2 border-black bg-white text-black shadow-neo-sm">
            <div className="text-[11px] font-black uppercase tracking-wider text-black/70 mb-1">
              Readiness Diagnosis ({brief.matchPercent}% Profile Match)
            </div>
            <p className="text-xs font-bold text-black leading-relaxed">{brief.summary}</p>
          </div>

          {brief.studySteps.length === 0 ? (
            <div className="p-3.5 rounded-xl border-2 border-black bg-neo-mint text-black text-xs font-bold">
              All listed circular skills match your profile. Review core concepts above before starting the assessment.
            </div>
          ) : (
            <div className="space-y-2.5">
              {brief.studySteps.map((step, idx) => {
              const badge = PRIORITY_BADGE[step.priority] || PRIORITY_BADGE.medium;
              return (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border-2 border-black bg-white text-black shadow-neo-sm space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black text-black">{step.skill}</span>
                    <span className={`px-2 py-0.5 rounded-sm text-[10px] font-black uppercase ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>

                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] font-bold text-black/85">
                    {step.focusTopics.map((topic, tIdx) => (
                      <li key={tIdx}>{topic}</li>
                    ))}
                  </ul>

                  <div className="p-2 rounded-lg border border-black bg-[#FFFDF5] text-[11px] font-bold text-black">
                    <span className="font-black uppercase text-[10px] mr-1">Practice:</span>
                    {step.practiceTask}
                  </div>
                </div>
              );
              })}
            </div>
          )}

          {/* RULE-026 Attribution & Privacy Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dashed border-black/30 text-[11px] font-bold text-black/75">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-black shrink-0" aria-hidden="true" />
              <span>
                RULE-026: Derived solely from public circular requirements and your profile (no
                quiz questions accessed).
              </span>
            </span>
            <span className="font-mono text-[10px] text-black">
              {brief.source}
              {brief.modelUsed ? ` · ${brief.modelUsed}` : ''}
              {brief.requestId ? ` · ${brief.requestId}` : ''}
            </span>
          </div>
        </div>
      )}
    </NeoCard>
  );
};
