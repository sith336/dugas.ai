import { ArrowLeft, ArrowRight, Check, RefreshCw, AlertTriangle, Sparkles } from 'lucide-react';
import { ApiErrorPayload, GenerationSettings, OutputFormat } from '../types';

export type WorkflowStage = 'generating' | 'humanizing' | 'ready' | 'error';

interface WorkflowViewProps {
  stage: WorkflowStage;
  failedStage: 'generating' | 'humanizing' | null;
  progress: number;
  format: OutputFormat;
  settings: GenerationSettings;
  error: ApiErrorPayload | null;
  hasOriginalDraft: boolean;
  onCancel: () => void;
  onRetry: () => void;
  onUseFallbackHumanizer: () => void;
  onUseOriginalAnyway: () => void;
  onViewContent: () => void;
}

export function WorkflowView({
  stage,
  failedStage,
  progress,
  format,
  settings,
  error,
  hasOriginalDraft,
  onCancel,
  onRetry,
  onUseFallbackHumanizer,
  onUseOriginalAnyway,
  onViewContent,
}: WorkflowViewProps) {
  const effectiveStage = stage === 'error' ? (failedStage ?? 'generating') : stage;

  const step1Done =
    effectiveStage === 'humanizing' || effectiveStage === 'ready';
  const step2Done = effectiveStage === 'ready';
  const step3Done = effectiveStage === 'ready';

  const summaryText =
    format === 'essay'
      ? [
          'Essay',
          `${settings.wordCount} words`,
          `${settings.paragraphCount} ${settings.paragraphCount === 1 ? 'paragraph' : 'paragraphs'}`,
          settings.tone,
        ].join(' · ')
      : [
          settings.bulletStyle === 'numbered'
            ? 'Numbered enumeration'
            : settings.bulletStyle === 'titled'
              ? 'Titled points'
              : 'Bullets',
          `${settings.bulletCount} items`,
          `${settings.wordCount} words`,
          settings.tone,
        ].join(' · ');

  return (
    <div className="max-w-[960px] mx-auto px-6 py-10">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#E6E6EE] hover:border-[#C7C7D6] text-[13px] font-medium text-[#171923] transition-colors mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to prompt</span>
      </button>

      {/* Stepper */}
      <div className="text-center mb-8">
        <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#5A5D6C] mb-4">
          YOUR WRITING WORKFLOW
        </p>
        <div className="inline-flex items-center gap-3 sm:gap-5">
          {/* Step 1 */}
          <div className="flex items-center gap-2.5">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                effectiveStage === 'generating' || step1Done
                  ? 'bg-[#6D38F5] text-white'
                  : 'bg-[#E6E6EE] text-[#5A5D6C]'
              }`}
            >
              {step1Done || effectiveStage === 'generating' ? (
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              ) : (
                '1'
              )}
            </span>
            <span
              className={`text-[13px] font-semibold whitespace-nowrap ${
                effectiveStage === 'generating' || step1Done
                  ? 'text-[#6D38F5]'
                  : 'text-[#5A5D6C]'
              }`}
            >
              Generate
            </span>
          </div>

          <div className="w-10 sm:w-16 h-px bg-[#DFDFE8]" aria-hidden="true" />

          {/* Step 2 */}
          <div className="flex items-center gap-2.5">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                effectiveStage === 'humanizing' || step2Done
                  ? 'bg-[#6D38F5] text-white'
                  : 'bg-[#E6E6EE] text-[#5A5D6C]'
              }`}
            >
              {step2Done || effectiveStage === 'humanizing' ? (
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              ) : (
                '2'
              )}
            </span>
            <span
              className={`text-[13px] font-semibold whitespace-nowrap ${
                effectiveStage === 'humanizing' || step2Done
                  ? 'text-[#6D38F5]'
                  : 'text-[#5A5D6C]'
              }`}
            >
              Humanize
            </span>
          </div>

          <div className="w-10 sm:w-16 h-px bg-[#DFDFE8]" aria-hidden="true" />

          {/* Step 3 */}
          <div className="flex items-center gap-2.5">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                step3Done
                  ? 'bg-[#6D38F5] text-white'
                  : 'bg-[#E6E6EE] text-[#5A5D6C]'
              }`}
            >
              {step3Done ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : '3'}
            </span>
            <span
              className={`text-[13px] font-semibold whitespace-nowrap ${
                step3Done ? 'text-[#6D38F5]' : 'text-[#5A5D6C]'
              }`}
            >
              Review
            </span>
          </div>
        </div>
      </div>

      {/* Centered Status Card */}
      <div className="max-w-[580px] mx-auto bg-white border border-[#E6E6EE] rounded-2xl p-8 sm:p-10 text-center">
        {stage === 'error' && error ? (
          <div>
            <span className="inline-block px-4 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold tracking-[0.06em] uppercase mb-5">
              {failedStage === 'humanizing'
                ? 'STEP 2 PAUSED'
                : 'STEP 1 PAUSED'}
            </span>

            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-5">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <h1 className="font-display font-bold text-[24px] sm:text-[26px] text-[#171923]">
              {failedStage === 'humanizing'
                ? 'Humanizer hit a snag.'
                : 'Generation was interrupted.'}
            </h1>

            <p className="mt-2.5 text-[14px] leading-relaxed text-[#5A5D6C] max-w-md mx-auto">
              {error.error}
            </p>

            <div className="mt-7 flex flex-col gap-2.5 max-w-xs mx-auto">
              <button
                type="button"
                onClick={onRetry}
                className="w-full py-3 px-5 rounded-xl bg-[#6D38F5] hover:bg-[#5B26E5] text-white font-display font-semibold text-[14px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>
                  {failedStage === 'humanizing'
                    ? 'Try humanizing again'
                    : 'Try generating again'}
                </span>
              </button>

              {failedStage === 'humanizing' && error.canFallback && (
                <button
                  type="button"
                  onClick={onUseFallbackHumanizer}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#F6F3FF] hover:bg-[#EFEAFE] text-[#6D38F5] border border-[#6D38F5]/25 font-display font-semibold text-[13px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Use built-in Gemini humanizer</span>
                </button>
              )}

              {failedStage === 'humanizing' && hasOriginalDraft && (
                <button
                  type="button"
                  onClick={onUseOriginalAnyway}
                  className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#E6E6EE] hover:border-[#C7C7D6] text-[#171923] font-medium text-[13px] transition-colors cursor-pointer"
                >
                  View original Gemini draft anyway
                </button>
              )}

              <button
                type="button"
                onClick={onCancel}
                className="w-full py-2 text-[13px] text-[#646778] hover:text-[#171923] transition-colors cursor-pointer"
              >
                Back to prompt
              </button>
            </div>
          </div>
        ) : stage === 'ready' ? (
          <div>
            <span className="inline-block px-5 py-1 rounded-full bg-[#FDE068] text-[#171923] text-[10px] font-bold tracking-[0.06em] uppercase mb-5">
              READY TO REVIEW
            </span>

            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#EFEAFE] text-[#6D38F5] flex items-center justify-center mb-5">
              <Check className="w-6 h-6 stroke-[2.5]" />
            </div>

            <h1 className="font-display font-bold text-[26px] sm:text-[28px] text-[#171923]">
              Your next great draft is ready.
            </h1>

            <p className="mt-2 text-[14.5px] text-[#5A5D6C]">
              Generated, refined, and ready for your personal touch.
            </p>

            <div className="mt-7 text-left">
              <div className="flex items-center justify-between text-xs font-semibold mb-2">
                <span className="text-[#171923]">Completed!</span>
                <span className="text-[#6D38F5] tabular-nums">100%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#EBEBF5] overflow-hidden">
                <div className="h-full bg-[#6D38F5] rounded-full w-full transition-all duration-300" />
              </div>
              <p className="mt-3 text-center text-xs text-[#646778]">
                AI can make mistakes. Give your draft a final review.
              </p>
            </div>

            <button
              type="button"
              onClick={onViewContent}
              className="mt-7 px-6 py-3 rounded-xl bg-[#6D38F5] hover:bg-[#5B26E5] text-white font-display font-semibold text-[14px] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>View generated content</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div>
            <span className="inline-block px-5 py-1 rounded-full bg-[#FDE068] text-[#171923] text-[10px] font-bold tracking-[0.06em] uppercase mb-5">
              {stage === 'generating' ? 'STEP 1 OF 2' : 'STEP 2 OF 2'}
            </span>

            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#EFEAFE] text-[#6D38F5] flex items-center justify-center mb-5">
              {stage === 'generating' ? (
                <div className="flex items-center gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#6D38F5] animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#6D38F5] animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#6D38F5] animate-bounce" />
                </div>
              ) : (
                <span className="font-display font-bold text-[22px] leading-none">
                  Aa
                </span>
              )}
            </div>

            <h1 className="font-display font-bold text-[26px] sm:text-[28px] text-[#171923]">
              {stage === 'generating'
                ? 'Bringing your ideas to life.'
                : 'A little more human.'}
            </h1>

            <p className="mt-2 text-[14.5px] text-[#5A5D6C]">
              {stage === 'generating'
                ? 'Generating a thoughtful first draft from your prompt.'
                : 'Refining the flow, tone, and clarity via CleverHumanizer.ai.'}
            </p>

            <div className="mt-7 text-left">
              <div className="flex items-center justify-between text-xs font-semibold mb-2">
                <span className="text-[#171923]">
                  {stage === 'generating'
                    ? 'Generating your draft...'
                    : 'Humanizing your draft...'}
                </span>
                <span className="text-[#6D38F5] tabular-nums">{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#EBEBF5] overflow-hidden">
                <div
                  className="h-full bg-[#6D38F5] rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${Math.max(6, Math.min(100, progress))}%` }}
                />
              </div>
              <p className="mt-3 text-center text-xs text-[#646778]">
                {stage === 'generating'
                  ? 'Your draft is being created with your selected settings.'
                  : 'Smoothing the language while keeping your ideas intact.'}
              </p>
            </div>

            <button
              type="button"
              onClick={onCancel}
              className="mt-7 px-5 py-2.5 rounded-xl bg-white border border-[#E6E6EE] hover:border-[#C7C7D6] text-[13px] font-semibold text-[#171923] transition-colors cursor-pointer"
            >
              Cancel generation
            </button>
          </div>
        )}
      </div>

      <p className="mt-6 text-center text-xs text-[#646778] tabular-nums">
        {summaryText}
      </p>
    </div>
  );
}
