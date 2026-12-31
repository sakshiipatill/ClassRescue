import { CheckCircle2, ShieldAlert } from 'lucide-react';
import type { ConstraintCheckSummary } from '../types/timetable';

interface ConstraintBannerProps {
  constraints: ConstraintCheckSummary;
}

export function ConstraintBanner({ constraints }: ConstraintBannerProps) {
  const checks = [
    {
      label: 'Teacher clash-free',
      ok: constraints.teacherClashes.length === 0,
      count: constraints.teacherClashes.length,
    },
    {
      label: 'Class clash-free',
      ok: constraints.classClashes.length === 0,
      count: constraints.classClashes.length,
    },
    {
      label: 'Room clash-free',
      ok: constraints.roomClashes.length === 0,
      count: constraints.roomClashes.length,
    },
    {
      label: 'Labs strictly in lab rooms',
      ok: constraints.labMismatches.length === 0,
      count: constraints.labMismatches.length,
    },
  ];

  const allViolations = [
    ...constraints.teacherClashes,
    ...constraints.classClashes,
    ...constraints.roomClashes,
    ...constraints.labMismatches,
  ];

  return (
    <div
      className={`rounded-2xl border px-5 py-4 transition-colors ${
        constraints.allPassed
          ? 'border-[#BFDBFE] bg-[#EFF6FF]'
          : 'border-[#FECACA] bg-[#FEF2F2]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {constraints.allPassed ? (
            <CheckCircle2 className="h-5 w-5 text-[#1D4ED8]" />
          ) : (
            <ShieldAlert className="h-5 w-5 text-[#991B1B]" />
          )}
          <span
            className={`text-[13.5px] font-bold tracking-wide uppercase ${
              constraints.allPassed ? 'text-[#1E3A8A]' : 'text-[#991B1B]'
            }`}
          >
            {constraints.allPassed
              ? 'Hard Constraints Verified'
              : 'Constraint Violation Detected'}
          </span>
        </div>

        <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          {checks.map((c) => (
            <li
              key={c.label}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[13px] font-semibold ${
                c.ok
                  ? 'border-[#DBEAFE] bg-white/85 text-[#1E3A8A]'
                  : 'border-[#FECACA] bg-white/90 text-[#991B1B]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  c.ok ? 'bg-[#1D4ED8]' : 'bg-[#DC2626]'
                }`}
              />
              {c.label}
              {!c.ok && ` (${c.count})`}
            </li>
          ))}
        </ul>
      </div>

      {allViolations.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-[#FECACA] pt-3 text-[13.5px] font-medium text-[#991B1B]">
          {allViolations.map((v, i) => (
            <li key={i}>• {v.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
