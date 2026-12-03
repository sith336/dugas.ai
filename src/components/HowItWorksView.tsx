import { ArrowLeft, ArrowRight } from 'lucide-react';

interface HowItWorksViewProps {
  onStartWriting: () => void;
}

export function HowItWorksView({ onStartWriting }: HowItWorksViewProps) {
  return (
    <div className="max-w-[960px] mx-auto px-6 py-10">
      <button
        type="button"
        onClick={onStartWriting}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#E6E6EE] hover:border-[#C7C7D6] text-[13px] font-medium text-[#171923] transition-colors mb-7 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to workspace</span>
      </button>

      <div className="mb-8">
        <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#5A5D6C] mb-2">
          PIPELINE OVERVIEW
        </p>
        <h1 className="font-display font-bold text-[34px] sm:text-[38px] leading-[1.15] tracking-tight text-[#171923]">
          How the workflow runs.
        </h1>
        <p className="mt-2 text-[15px] text-[#5A5D6C]">
          dugas.ai connects Gemini draft generation directly to CleverHumanizer.ai and Clever AI Detector in one continuous flow.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
        <div className="bg-white border border-[#E6E6EE] rounded-2xl p-6">
          <span className="font-mono-nums text-xs font-semibold text-[#6D38F5]">
            01 · GENERATE
          </span>
          <h2 className="mt-2 font-display font-bold text-[17px] text-[#171923]">
            Tailored Gemini draft
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#5A5D6C]">
            Your topic, essay or bullet format, target word count, high-school tonality, and excluded words or symbols shape the first draft.
          </p>
        </div>

        <div className="bg-white border border-[#E6E6EE] rounded-2xl p-6">
          <span className="font-mono-nums text-xs font-semibold text-[#6D38F5]">
            02 · HUMANIZE
          </span>
          <h2 className="mt-2 font-display font-bold text-[17px] text-[#171923]">
            CleverHumanizer.ai
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#5A5D6C]">
            The draft is automatically routed to CleverHumanizer.ai to smooth robotic phrasing while keeping your paragraph or bullet structure intact.
          </p>
        </div>

        <div className="bg-white border border-[#E6E6EE] rounded-2xl p-6">
          <span className="font-mono-nums text-xs font-semibold text-[#6D38F5]">
            03 · VERIFY &amp; SAVE
          </span>
          <h2 className="mt-2 font-display font-bold text-[17px] text-[#171923]">
            Check, compare, or download
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#5A5D6C]">
            Check the AI detection score, compare the humanized draft against the original Gemini draft, copy all text, or save a file to your device.
          </p>
        </div>
      </div>

      <div className="bg-[#EFEAFE] rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div>
          <h3 className="font-display font-bold text-[17px] text-[#171923]">
            About CleverHumanizer.ai &amp; error recovery
          </h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#5A5D6C] max-w-2xl">
            CleverHumanizer.ai requires at least 30 words to rewrite (and 80+ words for Clever AI Detector checks). If upstream traffic spikes or a verification check pauses the job, you can retry the failed step immediately or run the built-in Gemini humanizer pass without losing your generated draft.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartWriting}
          className="px-5 py-3 rounded-xl bg-[#6D38F5] hover:bg-[#5B26E5] text-white font-display font-semibold text-[14px] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Start writing</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
