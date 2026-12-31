import { Building2, FlaskConical, Users } from 'lucide-react';
import { FACULTY, ROOMS, TIME_SLOTS } from '../data/sampleTimetable';
import type { TimeSlot, WorkingTimetableEntry } from '../types/timetable';

interface ResourceMatrixProps {
  workingEntries: WorkingTimetableEntry[];
  unavailableTeachers: Record<TimeSlot, string[]>;
  unavailableRooms: Record<TimeSlot, string[]>;
}

function CellPill({
  state,
  label,
}: {
  state: 'down' | 'busy' | 'free' | 'unlisted';
  label: string;
}) {
  if (state === 'down') {
    return (
      <span className="inline-flex w-full items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-[12.5px] font-bold text-[#991B1B]">
        {label}
      </span>
    );
  }
  if (state === 'busy') {
    return (
      <span className="inline-flex w-full items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#F1F5F9] px-2.5 py-1.5 text-[12.5px] font-semibold text-[#1E3A8A]">
        {label}
      </span>
    );
  }
  if (state === 'free') {
    return (
      <span className="inline-flex w-full items-center justify-center rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] px-2.5 py-1.5 text-[12.5px] font-semibold text-[#0369A1]">
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex w-full items-center justify-center rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-[#94A3B8]">
      —
    </span>
  );
}

export function ResourceMatrix({
  workingEntries,
  unavailableTeachers,
  unavailableRooms,
}: ResourceMatrixProps) {
  const activeEntries = workingEntries.filter((e) => e.status !== 'unresolved');

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[18px] font-bold tracking-tight text-[#0F172A]">
            Live Resource Availability
          </h3>
          <p className="mt-0.5 text-[13.5px] text-[#475569]">
            Only explicitly listed free periods are usable — no invented faculty or rooms
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-1.5 text-[12.5px] font-semibold text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7]" />
            Free
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1E3A8A]" />
            Assigned
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
            Down / Leave
          </span>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Faculty Table */}
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-4">
          <div className="mb-3 flex items-center gap-2 text-[14px] font-bold text-[#1E3A8A]">
            <Users className="h-4 w-4 text-[#1D4ED8]" />
            Faculty
          </div>
          <table className="w-full text-left text-[14px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[12px] font-bold tracking-wider text-[#475569] uppercase">
                <th className="pb-2.5 pr-3">Name</th>
                {TIME_SLOTS.map((s) => (
                  <th key={s} className="px-1.5 pb-2.5 text-center font-mono-code">
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {FACULTY.map((member) => (
                <tr key={member.id}>
                  <td className="py-2.5 pr-3 font-semibold text-[#0F172A]">
                    {member.name}
                  </td>
                  {TIME_SLOTS.map((slot) => {
                    const isDown = unavailableTeachers[slot].includes(member.id);
                    const assigned = activeEntries.find(
                      (e) => e.slot === slot && e.teacher === member.id
                    );
                    const isDeclaredFree = member.freeSlots.includes(slot);

                    return (
                      <td key={slot} className="px-1.5 py-2">
                        {isDown ? (
                          <CellPill state="down" label="Out" />
                        ) : assigned ? (
                          <CellPill state="busy" label={assigned.classGroup} />
                        ) : isDeclaredFree ? (
                          <CellPill state="free" label="Free" />
                        ) : (
                          <CellPill state="unlisted" label="—" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Rooms Table */}
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-4">
          <div className="mb-3 flex items-center gap-2 text-[14px] font-bold text-[#1E3A8A]">
            <Building2 className="h-4 w-4 text-[#1D4ED8]" />
            Rooms &amp; Labs
          </div>
          <table className="w-full text-left text-[14px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[12px] font-bold tracking-wider text-[#475569] uppercase">
                <th className="pb-2.5 pr-3">Room</th>
                {TIME_SLOTS.map((s) => (
                  <th key={s} className="px-1.5 pb-2.5 text-center font-mono-code">
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {ROOMS.map((room) => (
                <tr key={room.id}>
                  <td className="py-2.5 pr-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#0F172A]">
                        {room.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono-code text-[10.5px] font-bold uppercase ${
                          room.type === 'lab'
                            ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-[#E2E8F0] bg-[#F1F5F9] text-[#475569]'
                        }`}
                      >
                        {room.type === 'lab' && <FlaskConical className="h-2.5 w-2.5" />}
                        {room.type}
                      </span>
                    </div>
                  </td>
                  {TIME_SLOTS.map((slot) => {
                    const isDown = unavailableRooms[slot].includes(room.id);
                    const assigned = activeEntries.find(
                      (e) => e.slot === slot && e.room === room.id
                    );
                    const isDeclaredFree = room.freeSlots.includes(slot);

                    return (
                      <td key={slot} className="px-1.5 py-2">
                        {isDown ? (
                          <CellPill state="down" label="Down" />
                        ) : assigned ? (
                          <CellPill state="busy" label={assigned.classGroup} />
                        ) : isDeclaredFree ? (
                          <CellPill state="free" label="Free" />
                        ) : (
                          <CellPill state="unlisted" label="—" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
