import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BadgeTier, VerifyBadgeResponse } from '@skillverify/shared';
import {
  AlertCircle,
  Award,
  Check,
  Copy,
  Loader2,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { NeoBadge } from '../../components/ui/NeoBadge';
import { NeoButton } from '../../components/ui/NeoButton';
import { DecorativeSparkle } from '../../components/ui/DecorativeSparkle';

const CODE_REGEX = /^[0-9A-F]{12}$/;

const TIER_CARD_STYLES: Record<BadgeTier, { surface: string; label: string }> = {
  [BadgeTier.GOLD]: { surface: 'bg-[#FEF08A] text-black', label: 'GOLD TIER' },
  [BadgeTier.SILVER]: { surface: 'bg-[#F1F5F9] text-black', label: 'SILVER TIER' },
  [BadgeTier.BRONZE]: { surface: 'bg-[#FFEDD5] text-black', label: 'BRONZE TIER' },
};

export const BadgeVerifyPage: React.FC = () => {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCode = (searchParams.get('code') || '').toUpperCase().trim();

  const [codeInput, setCodeInput] = useState(initialCode);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyBadgeResponse | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const runLookup = useCallback(async (normalizedCode: string) => {
    try {
      setLoading(true);
      setValidationError(null);
      setApiError(null);
      setResult(null);
      const res = await api.get(`/public/badge/${encodeURIComponent(normalizedCode)}`);
      setResult(res.data.data);
    } catch (err: any) {
      setApiError(
        err.response?.data?.message ||
          'Unable to verify badge right now. Please try again shortly.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setCodeInput(initialCode);
    if (!initialCode) {
      setValidationError(null);
      setApiError(null);
      setResult(null);
      setLoading(false);
      return;
    }

    if (CODE_REGEX.test(initialCode)) {
      runLookup(initialCode);
    } else {
      setResult(null);
      setApiError(null);
      setValidationError(
        'Invalid code format. Verification codes must be exactly 12 hexadecimal characters (0-9, A-F).',
      );
    }
  }, [initialCode, runLookup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = codeInput.toUpperCase().replace(/[^0-9A-F]/g, '').trim();
    setCodeInput(normalized);

    if (!CODE_REGEX.test(normalized)) {
      setValidationError(
        'Enter a valid 12-character hexadecimal verification code (e.g. 9F4A2C81B07E).',
      );
      setResult(null);
      setApiError(null);
      return;
    }

    setValidationError(null);
    if (normalized === initialCode) {
      runLookup(normalized);
    } else {
      setSearchParams({ code: normalized });
    }
  };

  const handleClear = () => {
    setCodeInput('');
    setValidationError(null);
    setApiError(null);
    setResult(null);
    setSearchParams({});
  };

  const handleCopyShareLink = async (code: string) => {
    const shareUrl = `${window.location.origin}/verify?code=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      toast.error('Clipboard permission denied. Copy the URL from your browser bar.');
    }
  };

  const tierStyle = result?.badge
    ? TIER_CARD_STYLES[result.badge.tier] || TIER_CARD_STYLES[BadgeTier.BRONZE]
    : null;

  return (
    <div className="min-h-screen bg-canvas dark:bg-zinc-950 bg-grid-pattern py-12 px-4 sm:px-6 lg:px-8 relative">
      <DecorativeSparkle
        size={36}
        colorClass="text-main"
        className="absolute top-8 left-8 hidden sm:block rotate-12"
      />
      <DecorativeSparkle
        size={32}
        colorClass="text-purple-400"
        className="absolute top-10 right-10 hidden sm:block -rotate-12"
      />

      <div className="max-w-2xl mx-auto space-y-6">
        <div className="bg-white dark:bg-zinc-900 rounded-base border-4 border-black dark:border-white shadow-neo-lg p-6 sm:p-8 space-y-6 text-black dark:text-white">
          <div className="space-y-2">
            <NeoBadge variant="yellow" size="sm" className="font-mono">
              RULE-020 · RULE-023
            </NeoBadge>
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-base bg-main text-black border-2 border-black shadow-neo-sm">
                <ShieldCheck className="w-6 h-6 stroke-[2.5px]" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-black dark:text-white">
                  Verify SkillVerify Credential
                </h1>
                <p className="text-xs font-bold text-black/70 dark:text-white/75">
                  Instant cryptographic verification for employer &amp; recruiter audits.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <label
              htmlFor="verify-code-input"
              className="block text-xs font-black uppercase tracking-wider text-black dark:text-white"
            >
              12-Character Verification Code
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-black absolute left-3.5 top-3.5"
                  aria-hidden="true"
                />
                <input
                  id="verify-code-input"
                  type="text"
                  maxLength={12}
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value.toUpperCase());
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="E.G. 9F4A2C81B07E"
                  className="w-full pl-10 pr-4 py-2.5 rounded-base border-2 border-black bg-white text-black font-mono font-black uppercase tracking-widest text-sm shadow-neo-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus:bg-yellow-50"
                />
              </div>
              <NeoButton
                type="submit"
                variant="primary"
                size="md"
                disabled={loading}
                className="shrink-0"
              >
                {loading ? 'Checking...' : 'Verify Credential'}
              </NeoButton>
            </div>

            {validationError && (
              <p
                role="alert"
                className="text-xs font-black text-black bg-amber-100 border-2 border-black rounded-lg px-3 py-2"
              >
                {validationError}
              </p>
            )}
          </form>

          <div aria-live="polite" className="space-y-4">
          {/* Loading State */}
          {loading && (
            <div className="p-8 rounded-base border-2 border-black bg-[#FFFDF5] text-black flex flex-col items-center gap-3 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-black" />
              <p className="text-xs font-black uppercase tracking-wider">
                Checking cryptographic code...
              </p>
            </div>
          )}

          {/* Empty / Idle State */}
          {!loading && !result && !apiError && (
            <div className="p-5 rounded-base border-2 border-dashed border-black/40 bg-[#FFFDF5] text-black space-y-2">
              <div className="flex items-center gap-2 text-xs font-black uppercase">
                <Award className="w-4 h-4 stroke-[2.5px]" />
                <span>How Verification Works (RULE-020)</span>
              </div>
              <p className="text-xs font-bold text-black/80 leading-relaxed">
                Every passed SkillVerify assessment mints a unique 12-character uppercase hex code
                (e.g. <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-black">9F4A2C81B07E</code>).
                Paste a code from a candidate&apos;s generated CV or public portfolio to confirm authenticity.
              </p>
            </div>
          )}

          {/* Success Verified Certificate Card */}
          {!loading && result?.valid && result.badge && tierStyle && (
            <div className={`rounded-base border-3 border-black shadow-neo p-6 space-y-5 ${tierStyle.surface}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-block px-2.5 py-1 rounded-sm border-2 border-black bg-white text-black text-[11px] font-black uppercase tracking-wider">
                    {tierStyle.label}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-sm border-2 border-black bg-black text-white text-[11px] font-black uppercase tracking-wider -rotate-1 shadow-[3px_3px_0px_0px_#FFDC58]">
                    <ShieldCheck className="w-3.5 h-3.5 text-success-mint" />
                    <span>VERIFIED VALID</span>
                  </span>
                </div>

                <div className="text-right">
                  <div className="text-3xl font-black text-black leading-none">
                    {result.badge.score}%
                  </div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-black/75">
                    Assessment Score
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white border-2 border-black rounded-xl p-4 text-black">
                <div>
                  <div className="text-[10px] font-black uppercase text-black/60">Candidate</div>
                  <div className="text-sm font-black text-black">
                    {result.applicantName || 'Verified Candidate'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase text-black/60">Verified Skill</div>
                  <div className="text-sm font-black text-black">{result.badge.skill}</div>
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase text-black/60">Assessment Role</div>
                  <div className="text-xs font-bold text-black">
                    {result.badge.jobTitle} · {result.badge.companyName}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase text-black/60">Issued Date</div>
                  <div className="text-xs font-bold text-black">
                    {new Date(result.badge.issuedAt).toLocaleDateString()}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="font-mono text-xs font-black text-black bg-white px-3 py-1.5 rounded-lg border-2 border-black">
                  Code: {result.badge.verifyCode}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyShareLink(result.badge!.verifyCode)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-base border-2 border-black bg-white text-black font-black text-xs shadow-neo-sm hover:translate-x-[1px] hover:translate-y-[1px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-green-700 stroke-[3px]" />
                      <span>Share Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 stroke-[2.5px]" />
                      <span>Copy Share Link</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-xl border-2 border-black bg-yellow-50 text-black text-[11px] font-bold">
                <Lock className="w-4 h-4 shrink-0 mt-0.5 stroke-[2.5px]" />
                <span>
                  <strong>Privacy Seal (RULE-023):</strong> Candidate email and phone number are
                  strictly hidden on public verification views.
                </span>
              </div>
            </div>
          )}

          {/* Fatal / Invalid / Not Found State */}
          {!loading && (apiError || (result && !result.valid)) && (
            <div
              role="alert"
              className="p-5 rounded-base border-2 border-black bg-red-50 text-black shadow-neo-sm space-y-3"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-alert-red shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <h2 className="font-black uppercase tracking-wider">
                    Invalid or Unregistered Credential
                  </h2>
                  <p className="font-bold text-black/80">
                    {apiError ||
                      'No verified SkillVerify badge matches this 12-character code. Double-check for character typos (0 vs O) and try again.'}
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border-2 border-black bg-white text-black font-black text-xs shadow-neo-sm hover:bg-yellow-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear &amp; Retry</span>
                </button>
              </div>
            </div>
          )}
          </div>

          <div className="pt-2 border-t-2 border-dashed border-black/20 dark:border-white/20 flex items-center justify-between text-xs font-bold">
            <Link
              to="/jobs"
              className="underline hover:text-black dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white rounded px-1"
            >
              Browse Verified Jobs
            </Link>
            <Link
              to="/"
              className="underline hover:text-black dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white rounded px-1"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
