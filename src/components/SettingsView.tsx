import { useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react';
import {
  BulletDetail,
  BulletStyle,
  CleverHumanizerStyle,
  DEFAULT_SETTINGS,
  GenerationSettings,
  OutputFormat,
  ToneOfVoice,
} from '../types';

interface SettingsViewProps {
  settings: GenerationSettings;
  format: OutputFormat;
  onFormatChange: (fmt: OutputFormat) => void;
  onSave: (next: GenerationSettings, changedKeys: Array<keyof GenerationSettings>) => void;
  onResetDefaults: () => void;
  onBack: () => void;
}

const TONE_OPTIONS: ToneOfVoice[] = [
  'High-school',
  'Conversational',
  'Casual',
  'Academic',
  'Professional',
];

const LANGUAGE_OPTIONS = [
  'English',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Filipino / Tagalog',
];

const HUMANIZER_STYLE_OPTIONS: Array<{ value: CleverHumanizerStyle; label: string }> = [
  { value: 'auto', label: 'Auto (matches tone)' },
  { value: 'casual', label: 'Normal (natural, conversational)' },
  { value: 'academic', label: 'Clear & Structured' },
];

const BULLET_STYLE_OPTIONS: Array<{ value: BulletStyle; label: string }> = [
  { value: 'unordered', label: 'Standard bullets (•)' },
  { value: 'numbered', label: 'Numbered enumeration (1, 2, 3)' },
  { value: 'titled', label: 'Titled points (Topic: details)' },
];

const BULLET_DETAIL_OPTIONS: Array<{ value: BulletDetail; label: string }> = [
  { value: 'brief', label: 'Brief (short scannable phrases)' },
  { value: 'balanced', label: 'Balanced (1–2 sentences each)' },
  { value: 'detailed', label: 'Detailed (2–4 sentences each)' },
];

export function SettingsView({
  settings,
  format,
  onFormatChange,
  onSave,
  onResetDefaults,
  onBack,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<GenerationSettings>(settings);

  const handleSave = () => {
    const normalized: GenerationSettings = {
      ...draft,
      wordCount: Math.max(60, Math.min(2500, Number(draft.wordCount) || 350)),
      paragraphCount: Math.max(1, Math.min(12, Number(draft.paragraphCount) || 4)),
      bulletCount: Math.max(2, Math.min(20, Number(draft.bulletCount) || 6)),
    };

    const changedKeys = (Object.keys(normalized) as Array<keyof GenerationSettings>).filter(
      (key) => normalized[key] !== settings[key]
    );
    onSave(normalized, changedKeys);
  };

  return (
    <div className="max-w-[960px] mx-auto px-6 py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#E6E6EE] hover:border-[#C7C7D6] text-[13px] font-medium text-[#171923] transition-colors mb-7 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to prompt</span>
      </button>

      <div className="mb-7">
        <h1 className="font-display font-bold text-[34px] sm:text-[38px] leading-[1.15] tracking-tight text-[#171923]">
          Make it sound like you.
        </h1>
        <p className="mt-2 text-[15px] text-[#5A5D6C]">
          Fine-tune your {format === 'essay' ? 'essay' : 'bullets & enumeration'} structure and CleverHumanizer.ai rewriting style.
        </p>
      </div>

      <div className="bg-white border border-[#E6E6EE] rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <h2 className="font-display font-bold text-[18px] text-[#171923]">
            Additional settings
          </h2>

          {/* Format Switcher inside Settings */}
          <div
            className="inline-flex items-center p-1 rounded-xl bg-[#F4F4F9] border border-[#E6E6EE]"
            role="tablist"
            aria-label="Settings for output format"
          >
            <button
              type="button"
              role="tab"
              aria-selected={format === 'essay'}
              onClick={() => onFormatChange('essay')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                format === 'essay'
                  ? 'bg-white text-[#6D38F5] shadow-xs'
                  : 'text-[#5A5D6C] hover:text-[#171923]'
              }`}
            >
              Essay settings
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={format === 'bullets'}
              onClick={() => onFormatChange('bullets')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                format === 'bullets'
                  ? 'bg-white text-[#6D38F5] shadow-xs'
                  : 'text-[#5A5D6C] hover:text-[#171923]'
              }`}
            >
              Bullets &amp; enumeration
            </button>
          </div>
        </div>

        {/* Format-Specific Section */}
        {format === 'essay' ? (
          <div className="mb-6">
            <div className="text-[13px] font-bold text-[#171923] mb-4">
              Essay length &amp; structure
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="word-count"
                  className="block text-[13px] font-medium text-[#171923] mb-2"
                >
                  Number of words
                </label>
                <input
                  id="word-count"
                  type="number"
                  min={60}
                  max={2500}
                  step={25}
                  value={draft.wordCount}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      wordCount: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFDFE8] bg-white text-[14px] text-[#171923] tabular-nums focus:outline-none focus:border-[#6D38F5] focus:ring-2 focus:ring-[#6D38F5]/15"
                />
                <p className="mt-1.5 text-xs text-[#646778]">
                  Target essay length (80+ words recommended for AI Detector check)
                </p>
              </div>

              <div>
                <label
                  htmlFor="paragraph-count"
                  className="block text-[13px] font-medium text-[#171923] mb-2"
                >
                  Number of paragraphs
                </label>
                <input
                  id="paragraph-count"
                  type="number"
                  min={1}
                  max={12}
                  value={draft.paragraphCount}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      paragraphCount: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFDFE8] bg-white text-[14px] text-[#171923] tabular-nums focus:outline-none focus:border-[#6D38F5] focus:ring-2 focus:ring-[#6D38F5]/15"
                />
                <p className="mt-1.5 text-xs text-[#646778]">
                  Exact number of connected paragraphs (1–12)
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-6">
            <div className="text-[13px] font-bold text-[#171923] mb-4">
              Bullets &amp; enumeration structure
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="bullet-count"
                  className="block text-[13px] font-medium text-[#171923] mb-2"
                >
                  Number of items / points
                </label>
                <input
                  id="bullet-count"
                  type="number"
                  min={2}
                  max={20}
                  value={draft.bulletCount}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      bulletCount: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFDFE8] bg-white text-[14px] text-[#171923] tabular-nums focus:outline-none focus:border-[#6D38F5] focus:ring-2 focus:ring-[#6D38F5]/15"
                />
                <p className="mt-1.5 text-xs text-[#646778]">
                  How many points or enumerated items to generate (2–20)
                </p>
              </div>

              <div>
                <label
                  htmlFor="word-count"
                  className="block text-[13px] font-medium text-[#171923] mb-2"
                >
                  Total target words
                </label>
                <input
                  id="word-count"
                  type="number"
                  min={60}
                  max={2500}
                  step={25}
                  value={draft.wordCount}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      wordCount: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFDFE8] bg-white text-[14px] text-[#171923] tabular-nums focus:outline-none focus:border-[#6D38F5] focus:ring-2 focus:ring-[#6D38F5]/15"
                />
                <p className="mt-1.5 text-xs text-[#646778]">
                  Combined length across all points (80+ words for AI Detector)
                </p>
              </div>

              <div>
                <label
                  htmlFor="bullet-style-select"
                  className="block text-[13px] font-medium text-[#171923] mb-2"
                >
                  Enumeration style
                </label>
                <div className="relative">
                  <select
                    id="bullet-style-select"
                    value={draft.bulletStyle}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        bulletStyle: e.target.value as BulletStyle,
                      }))
                    }
                    className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border border-[#DFDFE8] bg-white text-[14px] text-[#171923] focus:outline-none focus:border-[#6D38F5] focus:ring-2 focus:ring-[#6D38F5]/15"
                  >
                    {BULLET_STYLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#646778] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div>
                <label
                  htmlFor="bullet-detail-select"
                  className="block text-[13px] font-medium text-[#171923] mb-2"
                >
                  Detail per point
                </label>
                <div className="relative">
                  <select
                    id="bullet-detail-select"
                    value={draft.bulletDetail}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        bulletDetail: e.target.value as BulletDetail,
                      }))
                    }
                    className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border border-[#DFDFE8] bg-white text-[14px] text-[#171923] focus:outline-none focus:border-[#6D38F5] focus:ring-2 focus:ring-[#6D38F5]/15"
                  >
                    {BULLET_DETAIL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#646778] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>
          </div>
        )}

        <hr className="border-[#EAEAEF] my-6" />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-6">
          <div>
            <label
              htmlFor="tone-select"
              className="block text-[13px] font-medium text-[#171923] mb-2"
            >
              Tone of voice
            </label>
            <div className="relative">
              <select
                id="tone-select"
                value={draft.tone}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    tone: e.target.value as ToneOfVoice,
                  }))
                }
                className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border border-[#DFDFE8] bg-white text-[14px] text-[#171923] focus:outline-none focus:border-[#6D38F5] focus:ring-2 focus:ring-[#6D38F5]/15"
              >
                {TONE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#646778] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div>
            <label
              htmlFor="humanizer-style-select"
              className="block text-[13px] font-medium text-[#171923] mb-2"
            >
              CleverHumanizer style
            </label>
            <div className="relative">
              <select
                id="humanizer-style-select"
                value={draft.humanizerStyle}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    humanizerStyle: e.target.value as CleverHumanizerStyle,
                  }))
                }
                className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border border-[#DFDFE8] bg-white text-[14px] text-[#171923] focus:outline-none focus:border-[#6D38F5] focus:ring-2 focus:ring-[#6D38F5]/15"
              >
                {HUMANIZER_STYLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#646778] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div>
            <label
              htmlFor="language-select"
              className="block text-[13px] font-medium text-[#171923] mb-2"
            >
              Language
            </label>
            <div className="relative">
              <select
                id="language-select"
                value={draft.language}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    language: e.target.value,
                  }))
                }
                className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border border-[#DFDFE8] bg-white text-[14px] text-[#171923] focus:outline-none focus:border-[#6D38F5] focus:ring-2 focus:ring-[#6D38F5]/15"
              >
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#646778] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="disallowed-input"
            className="block text-[13px] font-medium text-[#171923] mb-2"
          >
            Words &amp; symbols not allowed (optional)
          </label>
          <input
            id="disallowed-input"
            type="text"
            value={draft.disallowed}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, disallowed: e.target.value }))
            }
            placeholder="e.g. #, *, ~, —, delve, moreover"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFDFE8] bg-white text-[14px] text-[#171923] placeholder:text-[#8E92A4] focus:outline-none focus:border-[#6D38F5] focus:ring-2 focus:ring-[#6D38F5]/15"
          />
          <p className="mt-1.5 text-xs text-[#646778]">
            Separate words or symbols with commas. Leave blank to allow everything.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <span className="text-[13px] text-[#646778]">
          Your prompt text will stay unchanged.
        </span>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setDraft(DEFAULT_SETTINGS);
              onResetDefaults();
            }}
            className="px-4 py-2.5 rounded-xl bg-white border border-[#E6E6EE] hover:border-[#C7C7D6] text-[13.5px] font-semibold text-[#171923] transition-colors cursor-pointer"
          >
            Reset to defaults
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl bg-[#6D38F5] hover:bg-[#5B26E5] text-white font-display font-semibold text-[13.5px] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <span>Save settings</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
