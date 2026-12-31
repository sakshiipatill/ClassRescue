import { useMemo, useState } from 'react';
import { RotateCcw, ShieldCheck } from 'lucide-react';
import { AuditPanel } from './components/AuditPanel';
import { ConstraintBanner } from './components/ConstraintBanner';
import { DisruptionBar } from './components/DisruptionBar';
import { ResourceMatrix } from './components/ResourceMatrix';
import { TimetableGrid } from './components/TimetableGrid';
import { parseDisruptionInput, resetParserSequence } from './engine/parser';
import { solveTimetable } from './engine/solver';
import type { ParsedDisruption, ParseResult } from './types/timetable';

const STORAGE_KEY = 'classrescue:disruptions:v1';

function loadSavedDisruptions(): ParsedDisruption[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ParsedDisruption[]) : [];
  } catch {
    return [];
  }
}

function saveDisruptions(list: ParsedDisruption[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export default function App() {
  const [disruptions, setDisruptions] = useState<ParsedDisruption[]>(loadSavedDisruptions);
  const [allowSlotReschedule, setAllowSlotReschedule] = useState(true);
  const [clarification, setClarification] = useState<Extract<
    ParseResult,
    { needsClarification: true }
  > | null>(null);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  const solved = useMemo(
    () => solveTimetable(disruptions, { allowSlotReschedule }),
    [disruptions, allowSlotReschedule]
  );

  const appliedTexts = useMemo(
    () => new Set(disruptions.map((d) => d.rawText.trim().toLowerCase())),
    [disruptions]
  );

  const updateDisruptions = (next: ParsedDisruption[]) => {
    setDisruptions(next);
    saveDisruptions(next);
  };

  const handleSubmitText = (rawText: string) => {
    const parsed = parseDisruptionInput(rawText);

    if (parsed.needsClarification) {
      setClarification(parsed);
      setAppliedNotice(null);
      return;
    }

    setClarification(null);

    // Avoid exact duplicate entity + slots disruption clutter
    const duplicate = disruptions.some(
      (d) =>
        d.kind === parsed.disruption.kind &&
        d.entity === parsed.disruption.entity &&
        d.slots.join(',') === parsed.disruption.slots.join(',')
    );

    if (duplicate) {
      setAppliedNotice(
        `Already active: ${parsed.disruption.summary}. No duplicate rule added.`
      );
      return;
    }

    const nextList = [...disruptions, parsed.disruption];
    updateDisruptions(nextList);
    setAppliedNotice(
      `Applied #${nextList.length}: ${parsed.disruption.summary} (${parsed.disruption.reason}). Re-validated all prior fixes.`
    );
  };

  const handleRemoveDisruption = (id: string) => {
    const nextList = disruptions.filter((d) => d.id !== id);
    updateDisruptions(nextList);
    setClarification(null);
    setAppliedNotice(
      nextList.length === 0
        ? 'All disruptions cleared — timetable restored to immutable baseline.'
        : `Removed disruption. Replayed remaining ${nextList.length} disruption(s) cleanly from baseline.`
    );
  };

  const handleReset = () => {
    updateDisruptions([]);
    resetParserSequence();
    setClarification(null);
    setAppliedNotice(null);
    setSelectedEntryId(null);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Clean Institutional Header */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1D4ED8] text-white shadow-sm shadow-blue-900/15">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[24px] font-extrabold leading-none tracking-tight text-[#1D4ED8] sm:text-[26px]">
                  ClassRescue
                </h1>
                <span className="hidden rounded-full border border-[#DBEAFE] bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-[#1E3A8A] uppercase sm:inline">
                  Zero-Auth • Client-Side
                </span>
              </div>
              <p className="mt-1 text-[13px] font-medium text-[#475569]">
                AI-Powered Timetable Recovery • ACES, RSCOE
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Slot Statistics Pills */}
            <div className="hidden items-center gap-2 lg:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[13px] font-medium text-[#1E3A8A]">
                Slots
                <strong className="font-mono-code font-bold text-[#0F172A]">
                  {solved.stats.total}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[13px] font-medium text-[#1D4ED8]">
                Repaired
                <strong className="font-mono-code font-bold text-[#1E3A8A]">
                  {solved.stats.repaired + solved.stats.reRepaired}
                </strong>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium ${
                  solved.stats.unresolved > 0
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#3730A3]'
                }`}
              >
                Unresolved
                <strong className="font-mono-code font-bold">
                  {solved.stats.unresolved}
                </strong>
              </span>
            </div>

            {/* Repair Strategy Toggle */}
            <div
              className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-1"
              title="Choose whether the solver can move a lecture to a different valid slot when no same-slot replacement exists"
            >
              <button
                type="button"
                onClick={() => setAllowSlotReschedule(true)}
                className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold transition ${
                  allowSlotReschedule
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#1E3A8A]'
                }`}
              >
                Auto-reschedule
              </button>
              <button
                type="button"
                onClick={() => setAllowSlotReschedule(false)}
                className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold transition ${
                  !allowSlotReschedule
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#1E3A8A]'
                }`}
              >
                Same-slot only
              </button>
            </div>

            <button
              type="button"
              onClick={handleReset}
              disabled={disruptions.length === 0 && !clarification}
              className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-[13px] font-semibold text-[#1E3A8A] transition hover:border-[#93C5FD] hover:bg-[#EFF6FF] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Baseline
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] space-y-6 px-5 py-7 sm:px-8">
        <DisruptionBar
          onSubmitText={handleSubmitText}
          clarification={clarification}
          onDismissClarification={() => setClarification(null)}
          appliedNotice={appliedNotice}
          appliedTexts={appliedTexts}
        />

        <ConstraintBanner constraints={solved.constraints} />

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
          <div className="space-y-6">
            <TimetableGrid
              workingEntries={solved.workingEntries}
              selectedEntryId={selectedEntryId}
              onSelectEntry={setSelectedEntryId}
            />

            <ResourceMatrix
              workingEntries={solved.workingEntries}
              unavailableTeachers={solved.unavailableTeachers}
              unavailableRooms={solved.unavailableRooms}
            />
          </div>

          <AuditPanel
            disruptions={disruptions}
            changeLogs={solved.changeLogs}
            selectedEntryId={selectedEntryId}
            onClearSelectedEntry={() => setSelectedEntryId(null)}
            onRemoveDisruption={handleRemoveDisruption}
          />
        </div>
      </main>
    </div>
  );
}
