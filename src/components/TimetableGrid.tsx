import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  FlaskConical,
  RefreshCw,
  User,
} from 'lucide-react';
import {
  CLASS_GROUPS,
  ROOM_MAP,
  SAMPLE_TIMETABLE,
  SLOT_DISPLAY_LABELS,
  TIME_SLOTS,
} from '../data/sampleTimetable';
import type {
  TimeSlot,
  TimetableEntry,
  WorkingTimetableEntry,
} from '../types/timetable';

type ViewMode = 'current' | 'diff' | 'baseline';

interface TimetableGridProps {
  workingEntries: WorkingTimetableEntry[];
  selectedEntryId: string | null;
  onSelectEntry: (entryId: string | null) => void;
}

function StatusBadge({ entry }: { entry: WorkingTimetableEntry }) {
  if (entry.status === 'unresolved') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1 text-[11.5px] font-bold tracking-wide text-[#991B1B] uppercase">
        <AlertTriangle className="h-3 w-3" />
        Unresolved
      </span>
    );
  }
  if (entry.status === 're-repaired') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A5B4FC] bg-[#EEF2FF] px-2.5 py-1 text-[11.5px] font-bold tracking-wide text-[#312E81] uppercase">
        <RefreshCw className="h-3 w-3" />
        Re-repaired
      </span>
    );
  }
  if (entry.status === 'repaired') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1E3A8A] bg-[#FEF8EC] px-2.5 py-1 text-[11.5px] font-bold tracking-wide text-[#1E3A8A] uppercase">
        Reassigned
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-2.5 py-1 text-[11.5px] font-semibold tracking-wide text-[#334155] uppercase">
      Original
    </span>
  );
}

function formatRoom(roomId: string): string {
  return ROOM_MAP[roomId]?.label ?? roomId;
}

function BaselineCard({ entry }: { entry: TimetableEntry }) {
  const roomType = ROOM_MAP[entry.room]?.type ?? 'classroom';
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="text-[18px] font-bold leading-tight text-[#0F172A]">
            {entry.subject}
          </h4>
          {entry.requiresLab && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono-code text-[11px] font-bold text-[#1D4ED8]">
              <FlaskConical className="h-3 w-3" />
              LAB
            </span>
          )}
        </div>
        <span className="font-mono-code text-[12px] font-semibold text-[#64748B]">
          {entry.id}
        </span>
      </div>

      <div className="mt-3.5 space-y-2 text-[14px] text-[#334155]">
        <div className="flex items-center gap-2.5">
          <User className="h-4 w-4 text-[#64748B]" />
          <span className="font-semibold text-[#0F172A]">{entry.teacher}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {roomType === 'lab' ? (
            <FlaskConical className="h-4 w-4 text-[#1D4ED8]" />
          ) : (
            <Building2 className="h-4 w-4 text-[#64748B]" />
          )}
          <span className="font-medium text-[#1E293B]">{formatRoom(entry.room)}</span>
          <span className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono-code text-[11px] font-medium text-[#475569]">
            {roomType}
          </span>
        </div>
      </div>
    </div>
  );
}

function WorkingCard({
  entry,
  selected,
  onClick,
}: {
  entry: WorkingTimetableEntry;
  selected: boolean;
  onClick: () => void;
}) {
  const teacherChanged = entry.teacher !== entry.baseline.teacher;
  const roomChanged = entry.room !== entry.baseline.room;
  const slotChanged = entry.slot !== entry.baseline.slot;
  const roomType = ROOM_MAP[entry.room]?.type ?? 'classroom';

  const frameClass =
    entry.status === 'unresolved'
      ? 'border-[#FCA5A5] bg-[#FEF2F2] hover:border-[#F87171]'
      : entry.status === 're-repaired'
        ? 'border-[#A5B4FC] bg-[#EEF2FF]/70 hover:border-[#818CF8]'
        : entry.status === 'repaired'
          ? 'border-[#1E3A8A]/45 bg-[#FEF8EC]/80 hover:border-[#1E3A8A]'
          : 'border-[#E2E8F0] bg-white hover:border-[#93C5FD]';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-xl border p-4 text-left transition sm:p-5 ${frameClass} ${
        selected ? 'ring-2 ring-[#1D4ED8] ring-offset-2' : ''
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="text-[18px] font-bold leading-tight text-[#0F172A]">
            {entry.subject}
          </h4>
          {entry.requiresLab && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono-code text-[11px] font-bold text-[#1D4ED8]">
              <FlaskConical className="h-3 w-3" />
              LAB
            </span>
          )}
        </div>
        <StatusBadge entry={entry} />
      </div>

      {slotChanged && (
        <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-2.5 py-1 font-mono-code text-[12.5px] font-semibold text-[#1E3A8A]">
          <span className="line-through opacity-55">{entry.baseline.slot}</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#1D4ED8]" />
          <span>{entry.slot}</span>
        </div>
      )}

      <div className="mt-3.5 space-y-2 text-[14.5px]">
        <div className="flex flex-wrap items-center gap-2 text-[#1E293B]">
          <User className="h-4 w-4 shrink-0 text-[#64748B]" />
          {teacherChanged && entry.status !== 'unresolved' ? (
            <>
              <span className="text-[#64748B] line-through">
                {entry.baseline.teacher}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span className="font-bold text-[#1E3A8A]">{entry.teacher}</span>
            </>
          ) : (
            <span
              className={
                entry.status === 'unresolved'
                  ? 'font-bold text-[#991B1B]'
                  : 'font-semibold text-[#0F172A]'
              }
            >
              {entry.teacher}
              {entry.status === 'unresolved' && ' (unassigned)'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[#1E293B]">
          {roomType === 'lab' ? (
            <FlaskConical className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
          ) : (
            <Building2 className="h-4 w-4 shrink-0 text-[#64748B]" />
          )}
          {roomChanged && entry.status !== 'unresolved' ? (
            <>
              <span className="text-[#64748B] line-through">
                {formatRoom(entry.baseline.room)}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span className="font-bold text-[#1E3A8A]">
                {formatRoom(entry.room)}
              </span>
            </>
          ) : (
            <span className="font-medium text-[#1E293B]">
              {formatRoom(entry.room)}
            </span>
          )}
          <span className="rounded-md border border-[#E2E8F0] bg-white/90 px-2 py-0.5 font-mono-code text-[11px] font-medium text-[#475569]">
            {roomType}
          </span>
        </div>
      </div>

      {entry.status === 'unresolved' && entry.statusReason && (
        <div className="mt-3.5 rounded-lg border border-[#FECACA] bg-white/90 p-3 text-[13px] leading-relaxed text-[#7F1D1D]">
          <strong className="font-bold text-[#1E293B]">Class {entry.classGroup}:</strong>{' '}
          {entry.statusReason}
        </div>
      )}

      {(entry.status === 'repaired' || entry.status === 're-repaired') &&
        entry.statusReason && (
          <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-[#334155]">
            {entry.statusReason}
          </p>
        )}
    </button>
  );
}

export function TimetableGrid({
  workingEntries,
  selectedEntryId,
  onSelectEntry,
}: TimetableGridProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('current');

  const getWorkingCell = (slot: TimeSlot, classGroup: string) =>
    workingEntries.filter((e) => e.slot === slot && e.classGroup === classGroup);

  const getBaselineCell = (slot: TimeSlot, classGroup: string) =>
    SAMPLE_TIMETABLE.filter((e) => e.slot === slot && e.classGroup === classGroup);

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold tracking-tight text-[#0F172A]">
            Master Timetable
          </h2>
          <p className="mt-0.5 text-[14px] text-[#475569]">
            Baseline stays immutable • Click any lecture card to filter its change log
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-1">
          {(
            [
              { id: 'current', label: 'Current Working' },
              { id: 'diff', label: 'Baseline vs Current' },
              { id: 'baseline', label: 'Baseline Original' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-[13px] font-semibold transition ${
                viewMode === tab.id
                  ? 'bg-white text-[#1D4ED8] shadow-xs ring-1 ring-[#DBEAFE]'
                  : 'text-[#475569] hover:text-[#1E3A8A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* CURRENT or BASELINE matrix */}
      {viewMode !== 'diff' && (
        <div className="overflow-x-auto">
          <div className="min-w-[600px]">
            {/* Header Row */}
            <div className="grid grid-cols-[140px_1fr_1fr] gap-4 pb-3">
              <div className="px-2 text-[12px] font-bold tracking-wider text-[#475569] uppercase">
                Time Slot
              </div>
              {CLASS_GROUPS.map((cls) => (
                <div
                  key={cls}
                  className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] px-4 py-2.5"
                >
                  <span className="text-[15px] font-bold tracking-wide text-[#1E3A8A]">
                    {cls}
                  </span>
                  <span className="rounded-full border border-[#DBEAFE] bg-white px-2.5 py-0.5 font-mono-code text-[11px] font-bold text-[#1D4ED8]">
                    {viewMode === 'baseline' ? 'ORIGINAL' : 'LIVE'}
                  </span>
                </div>
              ))}
            </div>

            {/* Slot Rows */}
            <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
              {TIME_SLOTS.map((slot) => (
                <div
                  key={slot}
                  className="grid grid-cols-[140px_1fr_1fr] gap-4 py-4"
                >
                  <div className="flex flex-col justify-center px-2">
                    <span className="font-mono-code text-[20px] font-bold leading-tight text-[#0F172A]">
                      {slot}
                    </span>
                    <span className="mt-1 text-[13px] font-medium text-[#64748B]">
                      {SLOT_DISPLAY_LABELS[slot]}
                    </span>
                  </div>

                  {CLASS_GROUPS.map((cls) => {
                    if (viewMode === 'baseline') {
                      const items = getBaselineCell(slot, cls);
                      return (
                        <div key={cls} className="space-y-3">
                          {items.length > 0 ? (
                            items.map((item) => (
                              <BaselineCard key={item.id} entry={item} />
                            ))
                          ) : (
                            <div className="flex h-full min-h-[104px] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 text-center">
                              <CalendarClock className="h-4 w-4 text-[#94A3B8]" />
                              <span className="text-[13.5px] font-medium text-[#64748B]">
                                No lecture scheduled
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    }

                    const items = getWorkingCell(slot, cls);
                    return (
                      <div key={cls} className="space-y-3">
                        {items.length > 0 ? (
                          items.map((item) => (
                            <WorkingCard
                              key={item.id}
                              entry={item}
                              selected={selectedEntryId === item.id}
                              onClick={() =>
                                onSelectEntry(
                                  selectedEntryId === item.id ? null : item.id
                                )
                              }
                            />
                          ))
                        ) : (
                          <div className="flex h-full min-h-[104px] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 text-center">
                            <CalendarClock className="h-4 w-4 text-[#94A3B8]" />
                            <span className="text-[13.5px] font-medium text-[#64748B]">
                              Free period
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SIDE-BY-SIDE DIFF table */}
      {viewMode === 'diff' && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[12px] font-bold tracking-wider text-[#475569] uppercase">
                <th className="py-3 pr-4">Class &amp; Subject</th>
                <th className="px-4 py-3">Baseline (Immutable)</th>
                <th className="px-4 py-3">Current Working</th>
                <th className="py-3 pl-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {workingEntries.map((entry) => {
                const changed =
                  entry.status !== 'original' ||
                  entry.slot !== entry.baseline.slot ||
                  entry.teacher !== entry.baseline.teacher ||
                  entry.room !== entry.baseline.room;
                return (
                  <tr
                    key={entry.id}
                    onClick={() =>
                      onSelectEntry(selectedEntryId === entry.id ? null : entry.id)
                    }
                    className={`cursor-pointer transition ${
                      selectedEntryId === entry.id
                        ? 'bg-[#EFF6FF]'
                        : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <td className="py-4 pr-4">
                      <div className="text-[15.5px] font-bold text-[#0F172A]">
                        {entry.classGroup} • {entry.subject}
                      </div>
                      <div className="mt-0.5 font-mono-code text-[12px] text-[#64748B]">
                        {entry.id}
                        {entry.requiresLab ? ' • requiresLab: true' : ''}
                      </div>
                    </td>
                    <td className="px-4 py-4 font-mono-code text-[13px] text-[#475569]">
                      {entry.baseline.slot} • {entry.baseline.teacher} •{' '}
                      {formatRoom(entry.baseline.room)}
                    </td>
                    <td className="px-4 py-4 font-mono-code text-[13px]">
                      {entry.status === 'unresolved' ? (
                        <span className="font-bold text-[#991B1B]">
                          UNRESOLVED ({entry.slot})
                        </span>
                      ) : changed ? (
                        <span className="font-bold text-[#1E3A8A]">
                          {entry.slot} • {entry.teacher} • {formatRoom(entry.room)}
                        </span>
                      ) : (
                        <span className="text-[#64748B]">Unchanged</span>
                      )}
                    </td>
                    <td className="py-4 pl-4 text-right">
                      <StatusBadge entry={entry} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
