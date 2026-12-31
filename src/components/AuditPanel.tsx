import { useState } from 'react';
import {
  Check,
  ClipboardCopy,
  FileText,
  History,
  MessageSquareText,
  Trash2,
  X,
} from 'lucide-react';
import { ROOM_MAP } from '../data/sampleTimetable';
import type {
  ChangeLogEntry,
  ParsedDisruption,
  PriorFixStatus,
} from '../types/timetable';

interface AuditPanelProps {
  disruptions: ParsedDisruption[];
  changeLogs: ChangeLogEntry[];
  selectedEntryId: string | null;
  onClearSelectedEntry: () => void;
  onRemoveDisruption: (id: string) => void;
}

type AuditTab = 'logs' | 'notices';

function priorFixBadge(status: PriorFixStatus) {
  switch (status) {
    case 'invalidated-and-repaired':
      return (
        <span className="rounded-full border border-[#A5B4FC] bg-[#EEF2FF] px-2.5 py-0.5 text-[11px] font-bold text-[#312E81]">
          Prior fix invalidated → repaired
        </span>
      );
    case 'invalidated-unresolved':
      return (
        <span className="rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-bold text-[#991B1B]">
          Prior fix invalidated → unresolved
        </span>
      );
    case 'still-valid':
      return (
        <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E3A8A]">
          Prior fix still valid
        </span>
      );
    default:
      return null;
  }
}

function formatRoom(roomId: string): string {
  return ROOM_MAP[roomId]?.label ?? roomId;
}

export function AuditPanel({
  disruptions,
  changeLogs,
  selectedEntryId,
  onClearSelectedEntry,
  onRemoveDisruption,
}: AuditPanelProps) {
  const [tab, setTab] = useState<AuditTab>('logs');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleLogs = selectedEntryId
    ? changeLogs.filter((l) => l.entryId === selectedEntryId)
    : changeLogs;

  const actionableNotices = changeLogs.filter(
    (l) => l.action !== 'no_impact' && l.action !== 'prior_fix_preserved'
  );

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Fallback no-op in restricted contexts
    }
  };

  const allNoticesText = actionableNotices
    .map((n, i) => `${i + 1}. ${n.noticeText}`)
    .join('\n\n');

  return (
    <aside className="flex flex-col gap-6">
      {/* Active Disruptions Stack */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-[#1D4ED8]" />
            <h3 className="text-[17px] font-bold text-[#0F172A]">
              Active Disruptions
            </h3>
          </div>
          <span className="rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-0.5 font-mono-code text-[12.5px] font-bold text-[#1D4ED8]">
            {disruptions.length}
          </span>
        </div>

        {disruptions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-6 text-center text-[13.5px] text-[#64748B]">
            No disruptions applied yet. The timetable matches the exact baseline.
          </p>
        ) : (
          <ol className="space-y-3">
            {disruptions.map((d, idx) => (
              <li
                key={d.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#1D4ED8] font-mono-code text-[11.5px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <span className="truncate text-[14px] font-bold text-[#0F172A]">
                      {d.summary}
                    </span>
                  </div>
                  <p className="mt-1.5 truncate text-[13px] text-[#475569]">
                    "{d.rawText}" • {d.reason}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveDisruption(d.id)}
                  className="shrink-0 rounded-lg p-2 text-[#64748B] transition hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                  title="Remove disruption and replay deterministically"
                  aria-label={`Remove disruption ${d.summary}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Change Log & Notices Card */}
      <section className="flex flex-1 flex-col rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <FileText className="h-5 w-5 text-[#1D4ED8]" />
          <h3 className="text-[17px] font-bold text-[#0F172A]">
            Change Log &amp; Notices
          </h3>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-1">
            <button
              type="button"
              onClick={() => setTab('logs')}
              className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold transition ${
                tab === 'logs'
                  ? 'bg-white text-[#1D4ED8] shadow-xs ring-1 ring-[#DBEAFE]'
                  : 'text-[#475569] hover:text-[#1E3A8A]'
              }`}
            >
              Change Log ({visibleLogs.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('notices')}
              className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold transition ${
                tab === 'notices'
                  ? 'bg-white text-[#1D4ED8] shadow-xs ring-1 ring-[#DBEAFE]'
                  : 'text-[#475569] hover:text-[#1E3A8A]'
              }`}
            >
              Notices ({actionableNotices.length})
            </button>
          </div>

          {tab === 'notices' && actionableNotices.length > 0 && (
            <button
              type="button"
              onClick={() => copyText(allNoticesText, 'ALL')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-[12.5px] font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
            >
              {copiedId === 'ALL' ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied All
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Copy All
                </>
              )}
            </button>
          )}
        </div>

        {/* Highlighted Copyable WhatsApp Notice Box when active */}
        {actionableNotices.length > 0 && (
          <div className="mb-4 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold tracking-wide text-[#1E3A8A] uppercase">
                <MessageSquareText className="h-4 w-4 text-[#1D4ED8]" />
                WhatsApp Notice Ready
              </span>
              <button
                type="button"
                onClick={() => copyText(allNoticesText, 'WA_QUICK')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#1E40AF]"
              >
                {copiedId === 'WA_QUICK' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-[#1E293B]">
              {actionableNotices[actionableNotices.length - 1].noticeText}
            </p>
          </div>
        )}

        {selectedEntryId && tab === 'logs' && (
          <div className="mb-3 flex items-center justify-between rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-2 text-[13px] text-[#1E3A8A]">
            <span>
              Filtered to entry{' '}
              <strong className="font-mono-code">{selectedEntryId}</strong>
            </span>
            <button
              type="button"
              onClick={onClearSelectedEntry}
              className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
            >
              Clear <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {tab === 'logs' ? (
          <div className="clean-scroll max-h-[500px] space-y-3 overflow-y-auto pr-1">
            {visibleLogs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-8 text-center text-[13.5px] text-[#64748B]">
                {selectedEntryId
                  ? 'No repair events recorded for this lecture.'
                  : 'Apply a disruption to inspect sequential change logs and prior-fix validation.'}
              </p>
            ) : (
              visibleLogs
                .slice()
                .reverse()
                .map((log) => (
                  <article
                    key={log.id}
                    className={`rounded-xl border p-4 text-[13.5px] ${
                      log.action === 'marked_unresolved'
                        ? 'border-[#FECACA] bg-[#FEF2F2]'
                        : log.priorFixStatus === 'invalidated-and-repaired'
                          ? 'border-[#A5B4FC] bg-[#EEF2FF]/75'
                          : log.action === 'prior_fix_preserved'
                            ? 'border-[#BFDBFE] bg-[#EFF6FF]/65'
                            : log.action === 'no_impact'
                              ? 'border-[#E2E8F0] bg-[#F8FAFC]'
                              : 'border-[#1E3A8A]/35 bg-[#FEF8EC]/80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-code text-[12px] font-bold text-[#1E3A8A]">
                        {log.timestamp} • {log.classGroup} • {log.subject}
                      </span>
                      {priorFixBadge(log.priorFixStatus)}
                    </div>

                    {log.after && log.action !== 'prior_fix_preserved' && (
                      <div className="mt-2.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-mono-code text-[12px] font-medium text-[#0F172A]">
                        {log.before.slot} / {log.before.teacher} /{' '}
                        {formatRoom(log.before.room)}{' '}
                        <span className="font-bold text-[#1D4ED8]">→</span>{' '}
                        <span className="font-bold text-[#1E3A8A]">
                          {log.after.slot} / {log.after.teacher} /{' '}
                          {formatRoom(log.after.room)}
                        </span>
                      </div>
                    )}

                    <p className="mt-2.5 leading-relaxed text-[#1E293B]">
                      {log.reason}
                    </p>

                    {log.action !== 'no_impact' &&
                      log.action !== 'prior_fix_preserved' && (
                        <div className="mt-3 flex items-center justify-between border-t border-slate-900/10 pt-2.5">
                          <span className="text-[11.5px] font-bold tracking-wide text-[#475569] uppercase">
                            {log.action.replace(/_/g, ' ')}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText(log.noticeText, log.id)}
                            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-semibold text-[#1D4ED8] transition hover:bg-white/80"
                          >
                            {copiedId === log.id ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Copied notice
                              </>
                            ) : (
                              <>
                                <ClipboardCopy className="h-3.5 w-3.5" />
                                Copy notice
                              </>
                            )}
                          </button>
                        </div>
                      )}
                  </article>
                ))
            )}
          </div>
        ) : (
          <div className="clean-scroll max-h-[500px] space-y-3 overflow-y-auto pr-1">
            {actionableNotices.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-8 text-center text-[13.5px] text-[#64748B]">
                Broadcast-ready student and faculty notices appear here after repairs.
              </p>
            ) : (
              actionableNotices.map((notice) => (
                <div
                  key={notice.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-code text-[12px] font-bold text-[#1E3A8A]">
                      <MessageSquareText className="h-3.5 w-3.5 text-[#1D4ED8]" />
                      {notice.timestamp} • {notice.classGroup}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(notice.noticeText, `n-${notice.id}`)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                    >
                      {copiedId === `n-${notice.id}` ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[#0F172A]">
                    {notice.noticeText}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </aside>
  );
}
