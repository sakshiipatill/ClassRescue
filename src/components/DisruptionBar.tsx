import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  HelpCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { DEMO_PRESETS } from '../data/sampleTimetable';
import type { ClarificationOption, ParseResult } from '../types/timetable';

interface DisruptionBarProps {
  onSubmitText: (text: string) => void;
  clarification: Extract<ParseResult, { needsClarification: true }> | null;
  onDismissClarification: () => void;
  appliedNotice: string | null;
  appliedTexts: Set<string>;
}

export function DisruptionBar({
  onSubmitText,
  clarification,
  onDismissClarification,
  appliedNotice,
  appliedTexts,
}: DisruptionBarProps) {
  const [value, setValue] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    onSubmitText(value);
    setValue('');
  };

  const handleSuggestionClick = (option: ClarificationOption) => {
    onSubmitText(option.resolvedText);
  };

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-7">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="disruption-input"
          className="flex items-center gap-2 text-[13px] font-bold tracking-wider text-[#1E3A8A] uppercase"
        >
          <Sparkles className="h-4 w-4 text-[#1D4ED8]" />
          Report a Disruption
        </label>
        <span className="text-[13px] font-medium text-[#64748B]">
          Plain English • Ambiguity-safe • Never guesses faculty or time
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <input
          id="disruption-input"
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder='e.g. "Patil is on leave after 11", "Lab 2 PCs are down today"...'
          className="w-full flex-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3.5 text-[15.5px] text-[#0F172A] placeholder:text-[#94A3B8] transition focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#1D4ED8]/10"
        />
        <button
          type="submit"
          disabled={!value.trim()}
          className="inline-flex shrink-0 items-center justify-center gap-2.5 rounded-xl bg-[#1D4ED8] px-6 py-3.5 text-[15.5px] font-semibold text-white shadow-sm shadow-blue-900/15 transition hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-45"
        >
          Apply Disruption
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      {/* Preset Demo Chips */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <span className="text-[12px] font-bold tracking-wide text-[#64748B] uppercase">
          Quick try:
        </span>
        {DEMO_PRESETS.map((preset) => {
          const isApplied = appliedTexts.has(preset.text.toLowerCase());
          const isAmbiguity = preset.tag === 'Needs clarification';
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onSubmitText(preset.text)}
              className={`group inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-left text-[13px] transition ${
                isAmbiguity
                  ? 'border-[#C7D2FE] bg-[#EEF2FF] text-[#312E81] hover:border-[#818CF8] hover:bg-[#E0E7FF]'
                  : isApplied
                    ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E3A8A] hover:border-[#93C5FD] hover:bg-[#EFF6FF]'
              }`}
              title={preset.tag}
            >
              <span className="font-semibold">{preset.label}</span>
              <span
                className={`hidden text-[12px] sm:inline ${
                  isAmbiguity
                    ? 'text-[#4338CA]'
                    : isApplied
                      ? 'text-[#2563EB]'
                      : 'text-[#64748B]'
                }`}
              >
                • {isApplied ? 'applied' : preset.tag}
              </span>
            </button>
          );
        })}
      </div>

      {/* Inline Clarification Prompt when Ambiguous */}
      {clarification && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#3730A3]" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-bold tracking-wide text-[#312E81] uppercase">
                    Clarification Needed
                  </span>
                  <span className="rounded-full border border-[#C7D2FE] bg-white px-2.5 py-0.5 font-mono-code text-[11px] font-semibold text-[#3730A3]">
                    Missing: {clarification.missing.join(', ')}
                  </span>
                </div>
                <p className="mt-1.5 text-[15px] font-semibold text-[#1E1B4B]">
                  {clarification.question}
                </p>
                <p className="mt-1 text-[13px] text-[#3730A3]/90">
                  Input: <span className="font-mono-code">"{clarification.rawText}"</span>
                  {clarification.detectedEntity && (
                    <> • Detected entity: <strong>{clarification.detectedEntity}</strong></>
                  )}
                  {clarification.detectedSlots && clarification.detectedSlots.length > 0 && (
                    <> • Detected slots: <strong>{clarification.detectedSlots.join(', ')}</strong></>
                  )}
                </p>

                {clarification.suggestions.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    {clarification.suggestions.map((option) => (
                      <button
                        key={option.label}
                        type="button"
                        onClick={() => handleSuggestionClick(option)}
                        className="rounded-lg border border-[#A5B4FC] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#312E81] shadow-xs transition hover:border-[#3730A3] hover:bg-[#3730A3] hover:text-white"
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissClarification}
              className="rounded-lg p-1.5 text-[#4338CA] transition hover:bg-white/70"
              aria-label="Dismiss clarification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Subtle confirmation banner after successful parse */}
      {!clarification && appliedNotice && (
        <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-[13.5px] font-medium text-[#1E3A8A]">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
          <span>{appliedNotice}</span>
        </div>
      )}
    </section>
  );
}
