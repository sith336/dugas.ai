import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  Eye,
  RefreshCw,
  ShieldCheck,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  AI_DETECTION_LEVELS,
  AiDetectionLevel,
  AiDetectionResult,
  DraftDocument,
  WorkflowResult,
} from '../types';

interface OutputViewProps {
  result: WorkflowResult;
  isCheckingDetection: boolean;
  onCheckDetection: (target: 'humanized' | 'original') => void;
  onBackToPrompt: () => void;
  onGenerateAgain: () => void;
  onNewPrompt: () => void;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function makeSlug(title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean || 'generated-draft';
}

function getLevelStyles(level: AiDetectionLevel): {
  badge: string;
  bar: string;
  dot: string;
  sentenceBg: string;
} {
  switch (level) {
    case 'human':
      return {
        badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        bar: 'bg-emerald-500',
        dot: 'bg-emerald-500',
        sentenceBg: 'bg-emerald-50/70 decoration-emerald-400/70',
      };
    case 'mixed':
      return {
        badge: 'bg-amber-50 text-amber-900 border-amber-200',
        bar: 'bg-amber-400',
        dot: 'bg-amber-400',
        sentenceBg: 'bg-amber-50/80 decoration-amber-400/70',
      };
    case 'likely':
      return {
        badge: 'bg-orange-50 text-orange-900 border-orange-200',
        bar: 'bg-orange-500',
        dot: 'bg-orange-500',
        sentenceBg: 'bg-orange-50/80 decoration-orange-400/70',
      };
    case 'ai':
      return {
        badge: 'bg-rose-50 text-rose-900 border-rose-200',
        bar: 'bg-rose-500',
        dot: 'bg-rose-500',
        sentenceBg: 'bg-rose-50/80 decoration-rose-400/70',
      };
  }
}

export function OutputView({
  result,
  isCheckingDetection,
  onCheckDetection,
  onBackToPrompt,
  onGenerateAgain,
  onNewPrompt,
}: OutputViewProps) {
  const [viewVersion, setViewVersion] = useState<'humanized' | 'original'>(
    'humanized'
  );
  const [useAlternate, setUseAlternate] = useState(false);
  const [showSentenceHighlight, setShowSentenceHighlight] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const humanizedDoc: DraftDocument =
    useAlternate && result.alternateHumanized
      ? result.alternateHumanized
      : result.humanized;

  const activeDoc =
    viewVersion === 'humanized' ? humanizedDoc : result.original;
  const wordCount = countWords(activeDoc.rawText);

  const activeDetection: AiDetectionResult | null =
    viewVersion === 'humanized'
      ? (result.humanizedDetection ?? null)
      : (result.originalDetection ?? null);

  const fullTextForExport = `${activeDoc.title}\n\n${activeDoc.rawText}`;

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(fullTextForExport);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const el = document.createElement('textarea');
      el.value = fullTextForExport;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleSaveToDevice = () => {
    const filename = `${makeSlug(activeDoc.title)}-${viewVersion}.txt`;
    const blob = new Blob([fullTextForExport], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const providerLabel =
    viewVersion === 'original'
      ? 'Original Gemini LLM draft'
      : result.humanizerProvider === 'cleverhumanizer.ai'
        ? 'Humanized via cleverhumanizer.ai'
        : 'Refined via built-in Gemini humanizer';

  const activeLevelInfo = activeDetection
    ? AI_DETECTION_LEVELS.find((l) => l.level === activeDetection.level) ??
      AI_DETECTION_LEVELS[0]
    : null;

  return (
    <div className="max-w-[1120px] mx-auto px-6 py-10">
      <button
        type="button"
        onClick={onBackToPrompt}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#E6E6EE] hover:border-[#C7C7D6] text-[13px] font-medium text-[#171923] transition-colors mb-7 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to prompt</span>
      </button>

      <div className="mb-7">
        <h1 className="font-display font-bold text-[34px] sm:text-[38px] leading-[1.15] tracking-tight text-[#171923]">
          Generated content
        </h1>
        <p className="mt-1.5 text-[15px] text-[#5A5D6C]">
          A first draft to make your own.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Document + Clever AI Detector Levels */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-[#E6E6EE] rounded-2xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2">
                <span className="inline-block px-3 py-1 rounded-md bg-[#EFEAFE] text-[#6D38F5] text-[10px] font-bold tracking-[0.06em] uppercase">
                  {viewVersion === 'humanized'
                    ? 'HUMANIZED DRAFT'
                    : 'ORIGINAL LLM DRAFT'}
                </span>

                {viewVersion === 'humanized' && result.alternateHumanized && (
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F4F4F9] border border-[#E6E6EE]">
                    <button
                      type="button"
                      onClick={() => setUseAlternate(false)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        !useAlternate
                          ? 'bg-white text-[#171923] shadow-xs'
                          : 'text-[#646778] hover:text-[#171923]'
                      }`}
                    >
                      Version 1
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseAlternate(true)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        useAlternate
                          ? 'bg-white text-[#171923] shadow-xs'
                          : 'text-[#646778] hover:text-[#171923]'
                      }`}
                    >
                      Version 2
                    </button>
                  </div>
                )}
              </div>

              {/* Version Switcher */}
              <div
                className="inline-flex items-center p-1 rounded-xl bg-[#F4F4F9] border border-[#E6E6EE]"
                role="tablist"
                aria-label="Draft version"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewVersion === 'humanized'}
                  onClick={() => setViewVersion('humanized')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    viewVersion === 'humanized'
                      ? 'bg-white text-[#6D38F5] shadow-xs'
                      : 'text-[#5A5D6C] hover:text-[#171923]'
                  }`}
                >
                  Humanized
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewVersion === 'original'}
                  onClick={() => setViewVersion('original')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    viewVersion === 'original'
                      ? 'bg-white text-[#6D38F5] shadow-xs'
                      : 'text-[#5A5D6C] hover:text-[#171923]'
                  }`}
                >
                  Original (LLM)
                </button>
              </div>
            </div>

            {result.warnings.length > 0 && viewVersion === 'humanized' && (
              <div className="mb-5 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900 leading-relaxed">
                {result.warnings.join(' ')}
              </div>
            )}

            <h2 className="font-display font-bold text-[22px] sm:text-[24px] leading-snug text-[#171923] mb-5">
              {activeDoc.title}
            </h2>

            {showSentenceHighlight &&
            activeDetection &&
            activeDetection.sentenceDetails.length > 0 &&
            !useAlternate ? (
              <div className="space-y-3 text-[15.5px] leading-[1.78] text-[#2B2F3C]">
                <p>
                  {activeDetection.sentenceDetails.map((s) => {
                    const styles = getLevelStyles(s.verdict);
                    return (
                      <span
                        key={s.index}
                        title={`${s.aiScore}% AI · ${
                          AI_DETECTION_LEVELS.find((l) => l.level === s.verdict)
                            ?.label ?? s.verdict
                        }${s.reasons.length ? ` — ${s.reasons[0]}` : ''}`}
                        className={`rounded px-1 py-0.5 mr-1 underline decoration-2 underline-offset-4 ${styles.sentenceBg}`}
                      >
                        {s.text}
                      </span>
                    );
                  })}
                </p>
              </div>
            ) : activeDoc.format === 'essay' ? (
              <div className="space-y-4 text-[15.5px] leading-[1.72] text-[#2B2F3C]">
                {activeDoc.sections.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
            ) : (activeDoc.bulletStyle ?? result.settings.bulletStyle) === 'numbered' ? (
              <ol className="space-y-3 text-[15.5px] leading-[1.65] text-[#2B2F3C]">
                {activeDoc.sections.map((point, idx) => {
                  const cleaned = point.replace(/^(?:\d+[.)]\s+|[-•*]\s+)/, '');
                  return (
                    <li key={idx} className="flex items-start gap-3">
                      <span className="font-mono-nums text-[13.5px] font-semibold text-[#6D38F5] mt-0.5 w-6 shrink-0">
                        {idx + 1}.
                      </span>
                      <span>{cleaned}</span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <ul className="space-y-3 text-[15.5px] leading-[1.65] text-[#2B2F3C]">
                {activeDoc.sections.map((point, idx) => {
                  const cleaned = point.replace(/^(?:\d+[.)]\s+|[-•*]\s+)/, '');
                  const colonIdx = cleaned.indexOf(':');
                  const isTitled =
                    (activeDoc.bulletStyle ?? result.settings.bulletStyle) === 'titled' &&
                    colonIdx > 1 &&
                    colonIdx < 55;
                  return (
                    <li key={idx} className="flex items-start gap-3">
                      <span
                        className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[#6D38F5] shrink-0"
                        aria-hidden="true"
                      />
                      {isTitled ? (
                        <span>
                          <strong className="font-semibold text-[#171923]">
                            {cleaned.slice(0, colonIdx + 1)}
                          </strong>
                          {cleaned.slice(colonIdx + 1)}
                        </span>
                      ) : (
                        <span>{cleaned}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-8 pt-4 border-t border-[#F0F0F6] flex flex-wrap items-center justify-between gap-2 text-xs text-[#646778] tabular-nums">
              <div className="flex flex-wrap items-center gap-2">
                <span>{wordCount} words</span>
                <span aria-hidden="true">·</span>
                <span>
                  {activeDoc.sections.length}{' '}
                  {activeDoc.format === 'essay'
                    ? 'paragraphs'
                    : (activeDoc.bulletStyle ?? result.settings.bulletStyle) === 'numbered'
                      ? 'numbered items'
                      : 'bullet points'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{providerLabel}</span>
              </div>

              {activeDetection &&
                activeDetection.sentenceDetails.length > 0 &&
                !useAlternate && (
                  <button
                    type="button"
                    onClick={() => setShowSentenceHighlight((v) => !v)}
                    className="text-xs font-semibold text-[#6D38F5] hover:text-[#5B26E5] transition-colors cursor-pointer"
                  >
                    {showSentenceHighlight
                      ? 'Hide sentence highlights'
                      : 'Show sentence highlights'}
                  </button>
                )}
            </div>
          </div>

          {/* Clever AI Detector Levels Card */}
          <div className="bg-white border border-[#E6E6EE] rounded-2xl p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#6D38F5]" />
                  <h3 className="font-display font-bold text-[17px] text-[#171923]">
                    Clever AI Detector levels
                  </h3>
                </div>
                <p className="mt-1 text-xs text-[#646778]">
                  Live detection levels from cleverhumanizer.ai/ai-detector for the{' '}
                  {viewVersion === 'humanized' ? 'humanized' : 'original LLM'} draft.
                </p>
              </div>

              <button
                type="button"
                disabled={isCheckingDetection || wordCount < 80}
                onClick={() => onCheckDetection(viewVersion)}
                className="px-4 py-2 rounded-xl bg-[#F6F3FF] hover:bg-[#EFEAFE] disabled:opacity-50 text-[#6D38F5] font-display font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                {isCheckingDetection ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Checking...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {activeDetection ? 'Re-check AI level' : 'Check AI level'}
                    </span>
                  </>
                )}
              </button>
            </div>

            {wordCount < 80 && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#F8F8FC] border border-[#E6E6EE] text-xs text-[#5A5D6C]">
                Clever AI Detector requires at least 80 words (current draft has{' '}
                <span className="tabular-nums font-semibold">{wordCount}</span> words).
              </div>
            )}

            {result.detectionError && !activeDetection && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{result.detectionError}</span>
              </div>
            )}

            {activeDetection && activeLevelInfo && (
              <div className="mb-5 p-4 rounded-xl bg-[#F8F8FC] border border-[#EAEAEF]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                        getLevelStyles(activeDetection.level).badge
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          getLevelStyles(activeDetection.level).dot
                        }`}
                      />
                      {activeDetection.levelLabel}
                    </span>
                    <span className="text-xs text-[#646778]">
                      ({activeLevelInfo.range} AI likelihood)
                    </span>
                  </div>

                  <div className="font-mono-nums text-sm font-semibold text-[#171923]">
                    {activeDetection.aiScore}% AI · {activeDetection.humanScore}% Human
                  </div>
                </div>

                <div className="mt-3 w-full h-2 rounded-full bg-[#E6E6EE] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      getLevelStyles(activeDetection.level).bar
                    }`}
                    style={{ width: `${Math.max(4, activeDetection.aiScore)}%` }}
                  />
                </div>

                {activeDetection.signals.length > 0 && (
                  <p className="mt-3 text-xs text-[#5A5D6C] leading-relaxed">
                    {activeDetection.signals.slice(0, 2).join(' · ')}
                  </p>
                )}
              </div>
            )}

            {/* All 4 Clever AI Detector Levels */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {AI_DETECTION_LEVELS.map((lvl) => {
                const isActive = activeDetection?.level === lvl.level;
                const styles = getLevelStyles(lvl.level);
                return (
                  <div
                    key={lvl.level}
                    className={`p-3.5 rounded-xl border transition-all ${
                      isActive
                        ? 'bg-[#F6F3FF] border-[#6D38F5] ring-1 ring-[#6D38F5]'
                        : 'bg-white border-[#EAEAEF]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#171923]">
                        <span className={`w-2 h-2 rounded-full ${styles.dot}`} />
                        {lvl.shortLabel}
                      </span>
                      <span className="font-mono-nums text-[11px] font-medium text-[#646778]">
                        {lvl.range}
                      </span>
                    </div>
                    <div className="mt-1 text-[11.5px] font-semibold text-[#5A5D6C]">
                      {lvl.label}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#646778]">
                      {lvl.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Action Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-[#E6E6EE] rounded-2xl p-6">
            <h3 className="font-display font-bold text-[18px] text-[#171923]">
              Make it yours
            </h3>
            <p className="mt-1.5 text-[13px] text-[#5A5D6C]">
              Copy your draft, save it to your device, or compare versions.
            </p>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={handleCopyAll}
                className="w-full py-3 px-4 rounded-xl bg-[#6D38F5] hover:bg-[#5B26E5] text-white font-display font-semibold text-[14px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Copied all!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy all</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSaveToDevice}
                className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#E6E6EE] hover:border-[#C7C7D6] hover:bg-[#FAFAFD] text-[#171923] font-display font-semibold text-[13.5px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {savedNotice ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Saved to device!</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 text-[#5A5D6C]" />
                    <span>Save to device (.txt)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setViewVersion((v) =>
                    v === 'humanized' ? 'original' : 'humanized'
                  )
                }
                className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#E6E6EE] hover:border-[#C7C7D6] hover:bg-[#FAFAFD] text-[#171923] font-display font-semibold text-[13.5px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Eye className="w-4 h-4 text-[#5A5D6C]" />
                <span>
                  {viewVersion === 'humanized'
                    ? 'View original version'
                    : 'View humanized version'}
                </span>
              </button>

              <button
                type="button"
                onClick={onGenerateAgain}
                className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#E6E6EE] hover:border-[#C7C7D6] hover:bg-[#FAFAFD] text-[#171923] font-display font-semibold text-[13.5px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-[#5A5D6C]" />
                <span>Generate again</span>
              </button>
            </div>

            <hr className="border-[#EAEAEF] my-5" />

            <div>
              <p className="text-xs text-[#646778]">Want to explore a new idea?</p>
              <button
                type="button"
                onClick={onNewPrompt}
                className="mt-1.5 inline-flex items-center gap-1.5 text-[13.5px] font-display font-semibold text-[#6D38F5] hover:text-[#5B26E5] transition-colors cursor-pointer"
              >
                <span>New prompt</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="bg-[#FEF7D6] rounded-2xl p-6">
            <h3 className="font-display font-bold text-[15px] text-[#171923]">
              One last look
            </h3>
            <p className="mt-2 text-[13px] leading-relaxed text-[#5A5D6C]">
              Review facts, add your voice, and check the AI detection level before sharing your work.
            </p>
          </div>
        </div>
      </div>

      <footer className="mt-10 text-xs text-[#646778]">
        AI-assisted writing, with you in control.
      </footer>
    </div>
  );
}
