import { ArrowRight } from 'lucide-react';
import { GenerationSettings, OutputFormat } from '../types';

interface PromptViewProps {
  prompt: string;
  onPromptChange: (val: string) => void;
  format: OutputFormat;
  onFormatChange: (fmt: OutputFormat) => void;
  settings: GenerationSettings;
  detectedBadges: string[];
  onOpenSettings: () => void;
  onGenerate: () => void;
  validationError: string | null;
}

const BULLET_STYLE_LABEL: Record<GenerationSettings['bulletStyle'], string> = {
  unordered: 'Bullets',
  numbered: 'Numbered list',
  titled: 'Titled points',
};

const BULLET_DETAIL_LABEL: Record<GenerationSettings['bulletDetail'], string> = {
  brief: 'Brief detail',
  balanced: 'Balanced detail',
  detailed: 'Detailed',
};

export function PromptView({
  prompt,
  onPromptChange,
  format,
  onFormatChange,
  settings,
  detectedBadges,
  onOpenSettings,
  onGenerate,
  validationError,
}: PromptViewProps) {
  const disallowedCount = settings.disallowed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean).length;

  const summaryParts =
    format === 'essay'
      ? [
          `${settings.wordCount} words`,
          `${settings.paragraphCount} ${settings.paragraphCount === 1 ? 'paragraph' : 'paragraphs'}`,
          settings.tone,
          ...(settings.humanizerStyle !== 'auto'
            ? [`${settings.humanizerStyle} rewrite`]
            : []),
          ...(disallowedCount > 0 ? [`${disallowedCount} avoided`] : []),
        ]
      : [
          `${settings.bulletCount} items`,
          BULLET_STYLE_LABEL[settings.bulletStyle],
          BULLET_DETAIL_LABEL[settings.bulletDetail],
          `${settings.wordCount} words`,
          settings.tone,
          ...(disallowedCount > 0 ? [`${disallowedCount} avoided`] : []),
        ];

  return (
    <div className="max-w-[1120px] mx-auto px-6 py-10">
      <div className="mb-8">
        <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#5A5D6C] mb-2">
          WORKSPACE / NEW CONTENT
        </p>
        <h1 className="font-display font-bold text-[34px] sm:text-[40px] leading-[1.12] tracking-tight text-[#171923]">
          Your ideas. Beautifully written.
        </h1>
        <p className="mt-2.5 text-[15px] text-[#5A5D6C]">
          Turn a prompt into polished content, with a little help from AI.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Left Card */}
        <div className="lg:col-span-8 bg-white border border-[#E6E6EE] rounded-2xl p-6 sm:p-8">
          <h2 className="font-display font-bold text-[19px] text-[#171923] mb-6">
            What would you like to create?
          </h2>

          <div className="mb-6">
            <label
              htmlFor="prompt-input"
              className="block text-[13px] font-semibold text-[#171923] mb-2"
            >
              Prompt
            </label>
            <div className="border border-[#DFDFE8] rounded-xl bg-white focus-within:border-[#6D38F5] focus-within:ring-2 focus-within:ring-[#6D38F5]/15 transition-all">
              <textarea
                id="prompt-input"
                rows={5}
                value={prompt}
                onChange={(e) => onPromptChange(e.target.value)}
                placeholder="Describe your topic, audience, word or paragraph counts (e.g. '500-word 5-paragraph essay' or 'enumerate 7 reasons')..."
                className="w-full resize-y px-4 pt-3.5 pb-2 text-[15px] text-[#171923] placeholder:text-[#8E92A4] bg-transparent focus:outline-none rounded-xl"
              />
              <div className="px-4 pb-3 pt-1 flex items-center justify-between text-xs text-[#646778]">
                <span>Be specific for a more useful first draft.</span>
                <span className="tabular-nums">{prompt.trim().length} chars</span>
              </div>
            </div>
            {detectedBadges.length > 0 && (
              <p className="mt-2 text-xs text-[#6D38F5] font-medium tabular-nums">
                Detected from prompt: {detectedBadges.join(' · ')}
              </p>
            )}
            {validationError && (
              <p className="mt-2 text-xs font-medium text-red-600" role="alert">
                {validationError}
              </p>
            )}
          </div>

          <div className="mb-5">
            <span className="block text-[13px] font-semibold text-[#171923] mb-2.5">
              Output format
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => onFormatChange('essay')}
                className={`text-left p-4 rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D38F5] cursor-pointer ${
                  format === 'essay'
                    ? 'bg-[#F6F3FF] border-[#6D38F5] ring-1 ring-[#6D38F5]'
                    : 'bg-white border-[#E6E6EE] hover:border-[#C7C7D6]'
                }`}
              >
                <div
                  className={`font-display font-semibold text-[15px] ${
                    format === 'essay' ? 'text-[#6D38F5]' : 'text-[#171923]'
                  }`}
                >
                  Essay
                </div>
                <div className="mt-1 text-[13px] text-[#5A5D6C]">
                  Connected ideas in paragraphs
                </div>
              </button>

              <button
                type="button"
                onClick={() => onFormatChange('bullets')}
                className={`text-left p-4 rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D38F5] cursor-pointer ${
                  format === 'bullets'
                    ? 'bg-[#F6F3FF] border-[#6D38F5] ring-1 ring-[#6D38F5]'
                    : 'bg-white border-[#E6E6EE] hover:border-[#C7C7D6]'
                }`}
              >
                <div
                  className={`font-display font-semibold text-[15px] ${
                    format === 'bullets' ? 'text-[#6D38F5]' : 'text-[#171923]'
                  }`}
                >
                  Bullets &amp; Enumeration
                </div>
                <div className="mt-1 text-[13px] text-[#5A5D6C]">
                  Clear, scannable or numbered key points
                </div>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full mb-5 px-4 py-3.5 rounded-xl border border-[#E6E6EE] hover:border-[#C7C7D6] hover:bg-[#FAFAFD] transition-all flex items-center justify-between gap-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D38F5] cursor-pointer"
          >
            <div>
              <div className="font-display font-semibold text-[14px] text-[#171923]">
                Additional settings ({format === 'essay' ? 'Essay' : 'Bullets'})
              </div>
              <div className="mt-0.5 text-[13px] text-[#646778] tabular-nums">
                {summaryParts.join(' · ')}
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#6D38F5] shrink-0" />
          </button>

          <button
            type="button"
            onClick={onGenerate}
            className="w-full py-3.5 px-5 rounded-xl bg-[#6D38F5] hover:bg-[#5B26E5] active:bg-[#4F1FD4] text-white font-display font-semibold text-[15px] flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#6D38F5]"
          >
            <span>Generate content</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="mt-3 text-xs text-[#646778]">
            Review AI-generated content before sharing.
          </p>
        </div>

        {/* Right Sidebar Cards */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-[#EFEAFE] rounded-2xl p-6 sm:p-7">
            <span className="inline-block px-2.5 py-1 rounded-md bg-[#FDE068] text-[#171923] text-[10px] font-bold tracking-[0.06em] uppercase mb-5">
              A LITTLE TIP
            </span>

            <h3 className="font-display font-bold text-[21px] leading-[1.24] text-[#171923]">
              A better prompt.
              <br />
              A better first draft.
            </h3>

            <p className="mt-3 text-[13.5px] leading-relaxed text-[#5A5D6C]">
              Include these details to auto-configure your draft settings.
            </p>

            <ol className="mt-6 space-y-3.5 text-[13.5px]">
              <li className="flex items-baseline gap-3.5">
                <span className="font-mono-nums font-semibold text-xs text-[#6D38F5]">
                  01
                </span>
                <span className="font-medium text-[#171923]">
                  Your topic or question
                </span>
              </li>
              <li className="flex items-baseline gap-3.5">
                <span className="font-mono-nums font-semibold text-xs text-[#6D38F5]">
                  02
                </span>
                <span className="font-medium text-[#171923]">
                  Word, paragraph, or item count
                </span>
              </li>
              <li className="flex items-baseline gap-3.5">
                <span className="font-mono-nums font-semibold text-xs text-[#6D38F5]">
                  03
                </span>
                <span className="font-medium text-[#171923]">
                  Essay or numbered/bulleted style
                </span>
              </li>
            </ol>
          </div>

          <div className="bg-white border border-[#E6E6EE] rounded-2xl p-6">
            <h3 className="font-display font-bold text-[15px] text-[#171923]">
              One seamless workflow
            </h3>
            <p className="mt-2.5 text-[13px] font-medium text-[#6D38F5]">
              Prompt → Generate → Humanize
            </p>
            <p className="mt-1.5 text-[13px] text-[#646778]">
              Your connected tools, working together.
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
