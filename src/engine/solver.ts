import {
  FACULTY,
  FACULTY_MAP,
  ROOM_MAP,
  ROOMS,
  SAMPLE_TIMETABLE,
  TIME_SLOTS,
} from '../data/sampleTimetable';
import type {
  ChangeLogEntry,
  ConstraintCheckSummary,
  ConstraintViolation,
  ParsedDisruption,
  PriorFixStatus,
  SolverOptions,
  SolverResult,
  TimeSlot,
  TimetableEntry,
  WorkingTimetableEntry,
} from '../types/timetable';

const SLOT_INDEX: Record<TimeSlot, number> = {
  '10-11': 0,
  '11-12': 1,
  '12-1': 2,
};

function createEmptySlotMap(): Record<TimeSlot, string[]> {
  return {
    '10-11': [],
    '11-12': [],
    '12-1': [],
  };
}

function createInitialWorkingEntries(): WorkingTimetableEntry[] {
  return SAMPLE_TIMETABLE.map((entry) => ({
    ...entry,
    baseline: { ...entry },
    status: 'original',
    wasPreviouslyRepaired: false,
    statusReason: null,
    lastDisruptionId: null,
    priorFixDisruptionIds: [],
    previousState: null,
  }));
}

/** Checks all 4 hard timetable constraints independently on active (non-unresolved) entries */
export function verifyHardConstraints(
  entries: readonly WorkingTimetableEntry[]
): ConstraintCheckSummary {
  const active = entries.filter((e) => e.status !== 'unresolved');

  const teacherClashes: ConstraintViolation[] = [];
  const classClashes: ConstraintViolation[] = [];
  const roomClashes: ConstraintViolation[] = [];
  const labMismatches: ConstraintViolation[] = [];

  for (const slot of TIME_SLOTS) {
    const slotEntries = active.filter((e) => e.slot === slot);

    const byTeacher = new Map<string, WorkingTimetableEntry[]>();
    const byClass = new Map<string, WorkingTimetableEntry[]>();
    const byRoom = new Map<string, WorkingTimetableEntry[]>();

    for (const entry of slotEntries) {
      byTeacher.set(entry.teacher, [...(byTeacher.get(entry.teacher) ?? []), entry]);
      byClass.set(entry.classGroup, [...(byClass.get(entry.classGroup) ?? []), entry]);
      byRoom.set(entry.room, [...(byRoom.get(entry.room) ?? []), entry]);

      const roomDef = ROOM_MAP[entry.room];
      if (entry.requiresLab && (!roomDef || roomDef.type !== 'lab')) {
        labMismatches.push({
          type: 'lab_mismatch',
          slot,
          entryIds: [entry.id],
          message: `${entry.classGroup} ${entry.subject} requires a lab, but is assigned to ${roomDef ? roomDef.label : entry.room} (${roomDef?.type ?? 'unknown'}).`,
        });
      }
    }

    for (const [teacher, group] of byTeacher.entries()) {
      if (group.length > 1) {
        teacherClashes.push({
          type: 'teacher_clash',
          slot,
          entryIds: group.map((g) => g.id),
          message: `${teacher} is double-booked in ${slot} (${group.map((g) => g.classGroup).join(' & ')}).`,
        });
      }
    }

    for (const [classGroup, group] of byClass.entries()) {
      if (group.length > 1) {
        classClashes.push({
          type: 'class_clash',
          slot,
          entryIds: group.map((g) => g.id),
          message: `${classGroup} has multiple lectures in ${slot} (${group.map((g) => g.subject).join(' & ')}).`,
        });
      }
    }

    for (const [room, group] of byRoom.entries()) {
      if (group.length > 1) {
        roomClashes.push({
          type: 'room_clash',
          slot,
          entryIds: group.map((g) => g.id),
          message: `${ROOM_MAP[room]?.label ?? room} is double-booked in ${slot} (${group.map((g) => g.classGroup).join(' & ')}).`,
        });
      }
    }
  }

  return {
    teacherClashes,
    classClashes,
    roomClashes,
    labMismatches,
    allPassed:
      teacherClashes.length === 0 &&
      classClashes.length === 0 &&
      roomClashes.length === 0 &&
      labMismatches.length === 0,
  };
}

function buildOccupancy(
  entries: readonly WorkingTimetableEntry[],
  excludeEntryIds: Set<string>
) {
  const teacherBusy = new Set<string>();
  const classBusy = new Set<string>();
  const roomBusy = new Set<string>();
  const teacherLoad = new Map<string, number>();

  for (const f of FACULTY) {
    teacherLoad.set(f.id, 0);
  }

  for (const entry of entries) {
    if (entry.status === 'unresolved' || excludeEntryIds.has(entry.id)) continue;
    teacherBusy.add(`${entry.slot}::${entry.teacher}`);
    classBusy.add(`${entry.slot}::${entry.classGroup}`);
    roomBusy.add(`${entry.slot}::${entry.room}`);
    teacherLoad.set(entry.teacher, (teacherLoad.get(entry.teacher) ?? 0) + 1);
  }

  return { teacherBusy, classBusy, roomBusy, teacherLoad };
}

function isTeacherUnavailable(
  teacher: string,
  slot: TimeSlot,
  unavailableTeachers: Record<TimeSlot, string[]>
): boolean {
  return unavailableTeachers[slot].includes(teacher);
}

function isRoomUnavailable(
  room: string,
  slot: TimeSlot,
  unavailableRooms: Record<TimeSlot, string[]>
): boolean {
  return unavailableRooms[slot].includes(room);
}

/**
 * Only explicitly declared free slots are usable as substitute/relocation periods,
 * plus an entry's own baseline resource when remaining in its baseline slot.
 */
function isTeacherEligibleForSlot(
  teacher: string,
  slot: TimeSlot,
  entry: WorkingTimetableEntry,
  unavailableTeachers: Record<TimeSlot, string[]>,
  teacherBusy: Set<string>
): boolean {
  if (!FACULTY_MAP[teacher]) return false;
  if (isTeacherUnavailable(teacher, slot, unavailableTeachers)) return false;
  if (teacherBusy.has(`${slot}::${teacher}`)) return false;

  const isBaselineSelf =
    teacher === entry.baseline.teacher && slot === entry.baseline.slot;
  const isDeclaredFree = FACULTY_MAP[teacher].freeSlots.includes(slot);

  return isBaselineSelf || isDeclaredFree;
}

function isRoomEligibleForSlot(
  roomId: string,
  slot: TimeSlot,
  entry: WorkingTimetableEntry,
  unavailableRooms: Record<TimeSlot, string[]>,
  roomBusy: Set<string>
): boolean {
  const roomDef = ROOM_MAP[roomId];
  if (!roomDef) return false;
  if (isRoomUnavailable(roomId, slot, unavailableRooms)) return false;
  if (roomBusy.has(`${slot}::${roomId}`)) return false;

  // Hard constraint: lab subjects ONLY in lab rooms
  if (entry.requiresLab && roomDef.type !== 'lab') return false;

  const isBaselineSelf =
    roomId === entry.baseline.room && slot === entry.baseline.slot;
  const isDeclaredFree = roomDef.freeSlots.includes(slot);

  return isBaselineSelf || isDeclaredFree;
}

interface CandidateAssignment {
  slot: TimeSlot;
  teacher: string;
  room: string;
  score: number;
}

function rankTeachersForEntry(
  entry: WorkingTimetableEntry,
  slot: TimeSlot,
  unavailableTeachers: Record<TimeSlot, string[]>,
  teacherBusy: Set<string>,
  teacherLoad: Map<string, number>,
  baselineSubjectTeachers: Map<string, Set<string>>
): string[] {
  const subjectTeachers = baselineSubjectTeachers.get(entry.subject) ?? new Set<string>();

  return FACULTY.map((f) => f.id)
    .filter((id) =>
      isTeacherEligibleForSlot(id, slot, entry, unavailableTeachers, teacherBusy)
    )
    .sort((a, b) => {
      // 1. Prefer keeping the entry's current/baseline teacher
      const aKeep = a === entry.teacher ? 0 : a === entry.baseline.teacher ? 1 : 2;
      const bKeep = b === entry.teacher ? 0 : b === entry.baseline.teacher ? 1 : 2;
      if (aKeep !== bKeep) return aKeep - bKeep;

      // 2. Prefer lowest current teaching load (balanced workload)
      const aLoad = teacherLoad.get(a) ?? 0;
      const bLoad = teacherLoad.get(b) ?? 0;
      if (aLoad !== bLoad) return aLoad - bLoad;

      // 3. Prefer teacher who already teaches this subject in baseline
      const aSubj = subjectTeachers.has(a) ? 0 : 1;
      const bSubj = subjectTeachers.has(b) ? 0 : 1;
      if (aSubj !== bSubj) return aSubj - bSubj;

      // 4. Deterministic alphabetical tie-breaker
      return a.localeCompare(b);
    });
}

function rankRoomsForEntry(
  entry: WorkingTimetableEntry,
  slot: TimeSlot,
  unavailableRooms: Record<TimeSlot, string[]>,
  roomBusy: Set<string>
): string[] {
  return ROOMS.map((r) => r.id)
    .filter((id) => isRoomEligibleForSlot(id, slot, entry, unavailableRooms, roomBusy))
    .sort((a, b) => {
      const aDef = ROOM_MAP[a];
      const bDef = ROOM_MAP[b];

      // 1. Prefer matching room type (classroom for theory, lab for lab)
      const aExactType = entry.requiresLab
        ? aDef.type === 'lab' ? 0 : 1
        : aDef.type === 'classroom' ? 0 : 1;
      const bExactType = entry.requiresLab
        ? bDef.type === 'lab' ? 0 : 1
        : bDef.type === 'classroom' ? 0 : 1;
      if (aExactType !== bExactType) return aExactType - bExactType;

      // 2. Prefer keeping current/baseline room
      const aKeep = a === entry.room ? 0 : a === entry.baseline.room ? 1 : 2;
      const bKeep = b === entry.room ? 0 : b === entry.baseline.room ? 1 : 2;
      if (aKeep !== bKeep) return aKeep - bKeep;

      // 3. Deterministic alphabetical tie-breaker
      return a.localeCompare(b);
    });
}

function findBestAssignment(
  entry: WorkingTimetableEntry,
  allEntries: readonly WorkingTimetableEntry[],
  brokenIds: Set<string>,
  unavailableTeachers: Record<TimeSlot, string[]>,
  unavailableRooms: Record<TimeSlot, string[]>,
  options: SolverOptions,
  baselineSubjectTeachers: Map<string, Set<string>>
): CandidateAssignment | null {
  const { teacherBusy, classBusy, roomBusy, teacherLoad } = buildOccupancy(
    allEntries,
    brokenIds
  );

  // Always try the entry's current slot first (minimal disruption)
  const slotOrder: TimeSlot[] = [entry.slot];
  if (options.allowSlotReschedule) {
    for (const s of TIME_SLOTS) {
      if (s !== entry.slot) slotOrder.push(s);
    }
  }

  for (const candidateSlot of slotOrder) {
    // Hard constraint: class cannot be in two lectures at the same time
    if (classBusy.has(`${candidateSlot}::${entry.classGroup}`)) {
      continue;
    }

    const teachers = rankTeachersForEntry(
      entry,
      candidateSlot,
      unavailableTeachers,
      teacherBusy,
      teacherLoad,
      baselineSubjectTeachers
    );
    if (teachers.length === 0) continue;

    const rooms = rankRoomsForEntry(
      entry,
      candidateSlot,
      unavailableRooms,
      roomBusy
    );
    if (rooms.length === 0) continue;

    // Avoid putting a non-lab class into a lab room if we're moving it and no classroom is free?
    // Already ranked classrooms strictly ahead of labs; only allow lab if theory class has no classroom?
    // Better: keep labs reserved for lab subjects so theory never steals a lab unnecessarily.
    const chosenRoom = rooms[0];
    if (!entry.requiresLab && ROOM_MAP[chosenRoom].type === 'lab') {
      continue;
    }

    return {
      slot: candidateSlot,
      teacher: teachers[0],
      room: chosenRoom,
      score: candidateSlot === entry.slot ? 0 : 1,
    };
  }

  return null;
}

function explainUnresolvedReason(
  entry: WorkingTimetableEntry,
  allEntries: readonly WorkingTimetableEntry[],
  brokenIds: Set<string>,
  unavailableTeachers: Record<TimeSlot, string[]>,
  unavailableRooms: Record<TimeSlot, string[]>,
  options: SolverOptions
): string {
  const { teacherBusy, classBusy, roomBusy } = buildOccupancy(allEntries, brokenIds);
  const details: string[] = [];

  const checkSlot = (slot: TimeSlot): string => {
    if (slot !== entry.slot && classBusy.has(`${slot}::${entry.classGroup}`)) {
      return `${slot}: ${entry.classGroup} already has a scheduled class`;
    }

    const teacherIsDown = isTeacherUnavailable(entry.teacher, slot, unavailableTeachers);
    const eligibleTeachers = FACULTY.map((f) => f.id).filter((id) =>
      isTeacherEligibleForSlot(id, slot, entry, unavailableTeachers, teacherBusy)
    );
    const eligibleRooms = ROOMS.map((r) => r.id).filter((id) => {
      if (!isRoomEligibleForSlot(id, slot, entry, unavailableRooms, roomBusy)) return false;
      if (!entry.requiresLab && ROOM_MAP[id].type === 'lab') return false;
      return true;
    });

    if (eligibleTeachers.length === 0) {
      const freeInBaseline = FACULTY.filter((f) => f.freeSlots.includes(slot)).map((f) => f.id);
      if (freeInBaseline.length === 0) {
        return `${slot}: no faculty free period available${teacherIsDown ? ` (${entry.teacher} unavailable)` : ''}`;
      }
      const blockers = freeInBaseline.map((id) =>
        isTeacherUnavailable(id, slot, unavailableTeachers)
          ? `${id} unavailable`
          : `${id} busy`
      );
      return `${slot}: no free faculty (${blockers.join(', ')})`;
    }

    if (eligibleRooms.length === 0) {
      if (entry.requiresLab) {
        const freeLabs = ROOMS.filter(
          (r) => r.type === 'lab' && r.freeSlots.includes(slot)
        ).map((r) => r.label);
        const freeClassrooms = ROOMS.filter(
          (r) => r.type === 'classroom' && r.freeSlots.includes(slot)
        ).map((r) => r.label);
        const labNote =
          freeLabs.length > 0
            ? `${freeLabs.join(', ')} unavailable/occupied`
            : 'no free lab in this slot';
        const roomNote =
          freeClassrooms.length > 0
            ? ` (${freeClassrooms.join(', ')} rejected: ${entry.subject} requires a lab room)`
            : '';
        return `${slot}: ${labNote}${roomNote}`;
      }
      return `${slot}: no free classroom available`;
    }

    return `${slot}: no clash-free combination`;
  };

  details.push(checkSlot(entry.slot));
  if (options.allowSlotReschedule) {
    for (const s of TIME_SLOTS) {
      if (s !== entry.slot) details.push(checkSlot(s));
    }
  } else {
    details.push('slot rescheduling is turned off (same-slot only mode)');
  }

  return `Affected class: ${entry.classGroup} (${entry.subject}${entry.requiresLab ? ', requires lab' : ''}). No valid replacement found — ${details.join('; ')}.`;
}

function buildNoticeText(
  entry: WorkingTimetableEntry,
  before: Pick<TimetableEntry, 'slot' | 'teacher' | 'room'>,
  after: Pick<TimetableEntry, 'slot' | 'teacher' | 'room'> | null,
  priorFixStatus: PriorFixStatus,
  reason: string
): string {
  const roomLabel = (id: string) => ROOM_MAP[id]?.label ?? id;

  if (!after) {
    const prefix =
      priorFixStatus === 'invalidated-unresolved'
        ? `[URGENT · PRIOR FIX INVALIDATED] `
        : `[ACTION REQUIRED] `;
    return `${prefix}${entry.classGroup} — ${entry.subject} (${entry.slot}) is UNRESOLVED. ${reason}`;
  }

  const slotChanged = before.slot !== after.slot;
  const teacherChanged = before.teacher !== after.teacher;
  const roomChanged = before.room !== after.room;

  const updates: string[] = [];
  if (slotChanged) updates.push(`moved from ${before.slot} to ${after.slot}`);
  if (teacherChanged) updates.push(`faculty changed from ${before.teacher} to ${after.teacher}`);
  if (roomChanged) updates.push(`room changed from ${roomLabel(before.room)} to ${roomLabel(after.room)}`);

  const tag =
    priorFixStatus === 'invalidated-and-repaired'
      ? `[UPDATED · PRIOR FIX REPLACED] `
      : `[SCHEDULE UPDATE] `;

  return `${tag}${entry.classGroup} — ${entry.subject}: ${updates.join(', ')}. Reason: ${reason}`;
}

function makeLogId(seq: number, entryId: string, idx: number): string {
  return `L${seq}-${entryId}-${idx}`;
}

function makeBaselineSubjectTeachers(): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const e of SAMPLE_TIMETABLE) {
    const set = map.get(e.subject) ?? new Set<string>();
    set.add(e.teacher);
    map.set(e.subject, set);
  }
  return map;
}

function isEntryBrokenByState(
  entry: WorkingTimetableEntry,
  unavailableTeachers: Record<TimeSlot, string[]>,
  unavailableRooms: Record<TimeSlot, string[]>
): { broken: boolean; reason: string } {
  if (isTeacherUnavailable(entry.teacher, entry.slot, unavailableTeachers)) {
    return {
      broken: true,
      reason: `Assigned faculty ${entry.teacher} is unavailable in ${entry.slot}.`,
    };
  }
  if (isRoomUnavailable(entry.room, entry.slot, unavailableRooms)) {
    const label = ROOM_MAP[entry.room]?.label ?? entry.room;
    return {
      broken: true,
      reason: `Assigned room ${label} is unavailable in ${entry.slot}.`,
    };
  }
  const roomDef = ROOM_MAP[entry.room];
  if (entry.requiresLab && (!roomDef || roomDef.type !== 'lab')) {
    return {
      broken: true,
      reason: `${entry.subject} requires a lab room, but ${entry.room} is not a lab.`,
    };
  }
  return { broken: false, reason: '' };
}

/**
 * Deterministically replays all disruptions sequentially on top of a fresh
 * clone of the immutable baseline timetable.
 *
 * Guarantees:
 *  - Original baseline is never mutated.
 *  - Every prior fix is re-validated against every new disruption.
 *  - Hard clashes (teacher, class, room, lab-in-lab) are enforced & verified.
 *  - Never invents faculty or rooms; marks unfixable slots UNRESOLVED explicitly.
 */
export function solveTimetable(
  disruptions: readonly ParsedDisruption[],
  options: SolverOptions = { allowSlotReschedule: true }
): SolverResult {
  const workingEntries = createInitialWorkingEntries();
  const unavailableTeachers = createEmptySlotMap();
  const unavailableRooms = createEmptySlotMap();
  const changeLogs: ChangeLogEntry[] = [];
  let latestLogs: ChangeLogEntry[] = [];
  const baselineSubjectTeachers = makeBaselineSubjectTeachers();

  disruptions.forEach((disruption, index) => {
    const seq = index + 1;
    const stepLogs: ChangeLogEntry[] = [];
    const timestamp = `Step #${seq}`;

    // 1. Register this disruption into the cumulative unavailability state
    for (const slot of disruption.slots) {
      if (disruption.kind === 'teacher_unavailable') {
        if (!unavailableTeachers[slot].includes(disruption.entity)) {
          unavailableTeachers[slot].push(disruption.entity);
        }
      } else {
        if (!unavailableRooms[slot].includes(disruption.entity)) {
          unavailableRooms[slot].push(disruption.entity);
        }
      }
    }

    // 2. Re-validate EVERY entry (including all prior fixes AND previously unresolved entries)
    const brokenEntries: Array<{
      entry: WorkingTimetableEntry;
      breakReason: string;
      wasPriorFix: boolean;
      wasAlreadyUnresolved: boolean;
    }> = [];

    for (const entry of workingEntries) {
      const check = isEntryBrokenByState(entry, unavailableTeachers, unavailableRooms);

      if (entry.status === 'unresolved') {
        // Re-check whether a later change opened anything up (usually still broken)
        brokenEntries.push({
          entry,
          breakReason: check.reason || entry.statusReason || 'Previously unresolved',
          wasPriorFix: entry.wasPreviouslyRepaired,
          wasAlreadyUnresolved: true,
        });
        continue;
      }

      if (check.broken) {
        brokenEntries.push({
          entry,
          breakReason: check.reason,
          wasPriorFix: entry.wasPreviouslyRepaired,
          wasAlreadyUnresolved: false,
        });
      } else if (entry.wasPreviouslyRepaired) {
        // Prior fix remains valid under the new disruption — record explicitly
        stepLogs.push({
          id: makeLogId(seq, entry.id, stepLogs.length + 1),
          disruptionId: disruption.id,
          disruptionSequence: seq,
          disruptionSummary: disruption.summary,
          entryId: entry.id,
          classGroup: entry.classGroup,
          subject: entry.subject,
          requiresLab: entry.requiresLab,
          action: 'prior_fix_preserved',
          priorFixStatus: 'still-valid',
          before: { slot: entry.slot, teacher: entry.teacher, room: entry.room },
          after: { slot: entry.slot, teacher: entry.teacher, room: entry.room },
          reason: `Re-validated prior fix for ${entry.classGroup} ${entry.subject}: still clash-free and unaffected by "${disruption.summary}".`,
          noticeText: `No further change needed for ${entry.classGroup} — ${entry.subject} (${entry.slot}, ${entry.teacher}, ${ROOM_MAP[entry.room]?.label ?? entry.room}). Prior fix remains valid.`,
          timestamp,
        });
      }
    }

    // If nothing newly broke and no unresolved entries need retrying, log no_impact
    const newlyBroken = brokenEntries.filter((b) => !b.wasAlreadyUnresolved);
    if (newlyBroken.length === 0) {
      stepLogs.push({
        id: makeLogId(seq, 'NONE', stepLogs.length + 1),
        disruptionId: disruption.id,
        disruptionSequence: seq,
        disruptionSummary: disruption.summary,
        entryId: '—',
        classGroup: 'All classes',
        subject: 'Schedule unaffected',
        requiresLab: false,
        action: 'no_impact',
        priorFixStatus: 'none',
        before: { slot: '10-11', teacher: '—', room: '—' },
        after: null,
        reason: `No active lecture depended on ${disruption.entity} during ${disruption.slots.join(', ')}.`,
        noticeText: `No timetable changes required for "${disruption.summary}".`,
        timestamp,
      });
      changeLogs.push(...stepLogs);
      latestLogs = stepLogs;
      return;
    }

    // 3. Deterministic repair order:
    //    (a) slot index ascending
    //    (b) invalidated prior fixes before first-time disruptions (preserve stability)
    //    (c) lab subjects before theory (labs have tighter room constraints)
    //    (d) classGroup, then entryId
    brokenEntries.sort((a, b) => {
      const slotDiff = SLOT_INDEX[a.entry.slot] - SLOT_INDEX[b.entry.slot];
      if (slotDiff !== 0) return slotDiff;
      if (a.wasPriorFix !== b.wasPriorFix) return a.wasPriorFix ? -1 : 1;
      if (a.entry.requiresLab !== b.entry.requiresLab) return a.entry.requiresLab ? -1 : 1;
      const classDiff = a.entry.classGroup.localeCompare(b.entry.classGroup);
      if (classDiff !== 0) return classDiff;
      return a.entry.id.localeCompare(b.entry.id);
    });

    const brokenIds = new Set(brokenEntries.map((b) => b.entry.id));

    for (const item of brokenEntries) {
      const { entry, breakReason, wasPriorFix, wasAlreadyUnresolved } = item;
      const before = { slot: entry.slot, teacher: entry.teacher, room: entry.room };

      const candidate = findBestAssignment(
        entry,
        workingEntries,
        brokenIds,
        unavailableTeachers,
        unavailableRooms,
        options,
        baselineSubjectTeachers
      );

      if (candidate) {
        const after = {
          slot: candidate.slot,
          teacher: candidate.teacher,
          room: candidate.room,
        };

        const priorFixStatus: PriorFixStatus = wasPriorFix
          ? 'invalidated-and-repaired'
          : 'none';

        const slotChanged = before.slot !== after.slot;
        const teacherChanged = before.teacher !== after.teacher;
        const action = slotChanged
          ? 'rescheduled'
          : teacherChanged
            ? 'teacher_substituted'
            : 'room_changed';

        const labNote =
          entry.requiresLab && slotChanged
            ? ` No lab room was free in ${before.slot}; moved to ${after.slot} in ${ROOM_MAP[after.room]?.label ?? after.room} (lab).`
            : '';

        const fullReason = wasPriorFix
          ? `Prior fix (${before.teacher}, ${ROOM_MAP[before.room]?.label ?? before.room}, ${before.slot}) was invalidated: ${breakReason} Re-repaired deterministically.${labNote}`
          : `${breakReason} Repaired deterministically.${labNote}`;

        entry.previousState = before;
        entry.slot = after.slot;
        entry.teacher = after.teacher;
        entry.room = after.room;
        entry.status = wasPriorFix ? 're-repaired' : 'repaired';
        entry.wasPreviouslyRepaired = true;
        entry.statusReason = fullReason;
        entry.lastDisruptionId = disruption.id;
        entry.priorFixDisruptionIds.push(disruption.id);

        // Lock this entry's new assignment so subsequent repairs respect it immediately
        brokenIds.delete(entry.id);

        stepLogs.push({
          id: makeLogId(seq, entry.id, stepLogs.length + 1),
          disruptionId: disruption.id,
          disruptionSequence: seq,
          disruptionSummary: disruption.summary,
          entryId: entry.id,
          classGroup: entry.classGroup,
          subject: entry.subject,
          requiresLab: entry.requiresLab,
          action,
          priorFixStatus,
          before,
          after,
          reason: fullReason,
          noticeText: buildNoticeText(entry, before, after, priorFixStatus, fullReason),
          timestamp,
        });
      } else {
        const unresolvedReason = explainUnresolvedReason(
          entry,
          workingEntries,
          brokenIds,
          unavailableTeachers,
          unavailableRooms,
          options
        );

        const priorFixStatus: PriorFixStatus = wasPriorFix
          ? 'invalidated-unresolved'
          : 'none';

        const fullReason = wasPriorFix
          ? `Prior fix (${before.teacher}, ${ROOM_MAP[before.room]?.label ?? before.room}, ${before.slot}) was invalidated by "${disruption.summary}". ${unresolvedReason}`
          : `${breakReason} ${unresolvedReason}`;

        entry.previousState = before;
        entry.status = 'unresolved';
        entry.statusReason = fullReason;
        entry.lastDisruptionId = disruption.id;

        if (!wasAlreadyUnresolved) {
          stepLogs.push({
            id: makeLogId(seq, entry.id, stepLogs.length + 1),
            disruptionId: disruption.id,
            disruptionSequence: seq,
            disruptionSummary: disruption.summary,
            entryId: entry.id,
            classGroup: entry.classGroup,
            subject: entry.subject,
            requiresLab: entry.requiresLab,
            action: 'marked_unresolved',
            priorFixStatus,
            before,
            after: null,
            reason: fullReason,
            noticeText: buildNoticeText(entry, before, null, priorFixStatus, unresolvedReason),
            timestamp,
          });
        }
      }
    }

    changeLogs.push(...stepLogs);
    latestLogs = stepLogs;
  });

  const constraints = verifyHardConstraints(workingEntries);

  const stats = {
    total: workingEntries.length,
    original: workingEntries.filter((e) => e.status === 'original').length,
    repaired: workingEntries.filter((e) => e.status === 'repaired').length,
    reRepaired: workingEntries.filter((e) => e.status === 're-repaired').length,
    unresolved: workingEntries.filter((e) => e.status === 'unresolved').length,
    invalidatedPriorFixes: changeLogs.filter(
      (l) =>
        l.priorFixStatus === 'invalidated-and-repaired' ||
        l.priorFixStatus === 'invalidated-unresolved'
    ).length,
  };

  return {
    workingEntries,
    disruptionHistory: [...disruptions],
    changeLogs,
    latestLogs,
    constraints,
    unavailableTeachers,
    unavailableRooms,
    stats,
  };
}
