export type TimeSlot = '10-11' | '11-12' | '12-1';

export type RoomType = 'classroom' | 'lab';

export interface RoomDefinition {
  id: string;
  label: string;
  type: RoomType;
  aliases: string[];
  freeSlots: TimeSlot[];
}

export interface FacultyDefinition {
  id: string;
  name: string;
  aliases: string[];
  freeSlots: TimeSlot[];
}

export interface SubjectDefinition {
  id: string;
  name: string;
  requiresLab: boolean;
}

export interface TimetableEntry {
  id: string;
  slot: TimeSlot;
  classGroup: string;
  subject: string;
  requiresLab: boolean;
  teacher: string;
  room: string;
}

export type EntryStatus =
  | 'original'
  | 'repaired'
  | 're-repaired'
  | 'unresolved';

export type PriorFixStatus =
  | 'none'
  | 'still-valid'
  | 'invalidated-and-repaired'
  | 'invalidated-unresolved';

export interface WorkingTimetableEntry extends TimetableEntry {
  /** Immutable original entry snapshot before any disruptions */
  baseline: TimetableEntry;
  status: EntryStatus;
  /** True if this entry was previously repaired by an earlier disruption */
  wasPreviouslyRepaired: boolean;
  /** Explicit human-readable explanation if modified or unresolved */
  statusReason: string | null;
  /** ID of the disruption that last modified or broke this entry */
  lastDisruptionId: string | null;
  /** Sequence number of the last disruption affecting this entry */
  priorFixDisruptionIds: string[];
  /** Previous working state right before the latest repair attempt */
  previousState?: Pick<TimetableEntry, 'slot' | 'teacher' | 'room'> | null;
}

export type DisruptionKind = 'teacher_unavailable' | 'room_unavailable';

export interface ParsedDisruption {
  id: string;
  rawText: string;
  kind: DisruptionKind;
  /** Exact canonical faculty name or room id */
  entity: string;
  /** Affected time slots (never guessed; empty only if needsClarification) */
  slots: TimeSlot[];
  /** Human-readable reason extracted from the prompt */
  reason: string;
  /** Summary label for UI */
  summary: string;
}

export interface ClarificationOption {
  label: string;
  /** Follow-up text that resolves the ambiguity */
  resolvedText: string;
  field: 'entity' | 'time';
}

export type ParseResult =
  | {
      ok: true;
      needsClarification: false;
      disruption: ParsedDisruption;
    }
  | {
      ok: false;
      needsClarification: true;
      rawText: string;
      missing: ('entity' | 'time' | 'ambiguous_entity')[];
      question: string;
      detectedKind?: DisruptionKind;
      detectedEntity?: string;
      detectedSlots?: TimeSlot[];
      detectedReason?: string;
      suggestions: ClarificationOption[];
    };

export type ChangeAction =
  | 'teacher_substituted'
  | 'room_changed'
  | 'rescheduled'
  | 'prior_fix_invalidated'
  | 'marked_unresolved'
  | 'no_impact'
  | 'prior_fix_preserved';

export interface ChangeLogEntry {
  id: string;
  disruptionId: string;
  disruptionSequence: number;
  disruptionSummary: string;
  entryId: string;
  classGroup: string;
  subject: string;
  requiresLab: boolean;
  action: ChangeAction;
  priorFixStatus: PriorFixStatus;
  before: Pick<TimetableEntry, 'slot' | 'teacher' | 'room'>;
  after: Pick<TimetableEntry, 'slot' | 'teacher' | 'room'> | null;
  reason: string;
  noticeText: string;
  timestamp: string;
}

export interface ConstraintViolation {
  type: 'teacher_clash' | 'class_clash' | 'room_clash' | 'lab_mismatch';
  slot: TimeSlot;
  message: string;
  entryIds: string[];
}

export interface ConstraintCheckSummary {
  teacherClashes: ConstraintViolation[];
  classClashes: ConstraintViolation[];
  roomClashes: ConstraintViolation[];
  labMismatches: ConstraintViolation[];
  allPassed: boolean;
}

export interface SolverOptions {
  /** If true (default), allows moving an entry to another valid slot when no same-slot fix exists. */
  allowSlotReschedule: boolean;
}

export interface SolverResult {
  workingEntries: WorkingTimetableEntry[];
  disruptionHistory: ParsedDisruption[];
  changeLogs: ChangeLogEntry[];
  latestLogs: ChangeLogEntry[];
  constraints: ConstraintCheckSummary;
  unavailableTeachers: Record<TimeSlot, string[]>;
  unavailableRooms: Record<TimeSlot, string[]>;
  stats: {
    total: number;
    original: number;
    repaired: number;
    reRepaired: number;
    unresolved: number;
    invalidatedPriorFixes: number;
  };
}
