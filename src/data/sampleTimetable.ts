import type {
  FacultyDefinition,
  RoomDefinition,
  SubjectDefinition,
  TimeSlot,
  TimetableEntry,
} from '../types/timetable';

/** Exact ordered teaching slots */
export const TIME_SLOTS: readonly TimeSlot[] = ['10-11', '11-12', '12-1'] as const;

/** Human-friendly display labels for slots */
export const SLOT_DISPLAY_LABELS: Record<TimeSlot, string> = {
  '10-11': '10:00 – 11:00',
  '11-12': '11:00 – 12:00',
  '12-1': '12:00 – 1:00',
};

/** Exact classes represented in the baseline timetable */
export const CLASS_GROUPS: readonly string[] = ['SY-A', 'SY-B'] as const;

/**
 * Rooms catalog with explicit type ('classroom' | 'lab')
 * ONLY the listed freeSlots are available as free periods.
 */
export const ROOMS: readonly RoomDefinition[] = [
  {
    id: '301',
    label: 'Room 301',
    type: 'classroom',
    aliases: ['room 301', '301', 'r301', 'r-301'],
    freeSlots: [],
  },
  {
    id: '302',
    label: 'Room 302',
    type: 'classroom',
    aliases: ['room 302', '302', 'r302', 'r-302'],
    freeSlots: [],
  },
  {
    id: '303',
    label: 'Room 303',
    type: 'classroom',
    aliases: ['room 303', '303', 'r303', 'r-303'],
    freeSlots: ['10-11', '11-12', '12-1'],
  },
  {
    id: 'Lab 1',
    label: 'Lab 1',
    type: 'lab',
    aliases: ['lab 1', 'lab1', 'lab-1', 'computer lab 1'],
    freeSlots: ['12-1'],
  },
  {
    id: 'Lab 2',
    label: 'Lab 2',
    type: 'lab',
    aliases: ['lab 2', 'lab2', 'lab-2', 'computer lab 2'],
    freeSlots: [],
  },
] as const;

/**
 * Faculty catalog with explicit free periods.
 * ONLY the listed freeSlots are free:
 *   Joshi: 10-12  -> ['10-11', '11-12']
 *   Deshmukh: 11-1 -> ['11-12', '12-1']
 *   Kulkarni: 12-1 -> ['12-1']
 *   Patil: none
 */
export const FACULTY: readonly FacultyDefinition[] = [
  {
    id: 'Patil',
    name: 'Patil',
    aliases: ['patil', 'prof patil', 'prof. patil', 'dr patil', 'dr. patil', 'mr patil', 'mr. patil', 'ms patil', 'ms. patil'],
    freeSlots: [],
  },
  {
    id: 'Kulkarni',
    name: 'Kulkarni',
    aliases: ['kulkarni', 'prof kulkarni', 'prof. kulkarni', 'dr kulkarni', 'dr. kulkarni', 'mr kulkarni', 'mr. kulkarni', 'ms kulkarni', 'ms. kulkarni'],
    freeSlots: ['12-1'],
  },
  {
    id: 'Joshi',
    name: 'Joshi',
    aliases: ['joshi', 'prof joshi', 'prof. joshi', 'dr joshi', 'dr. joshi', 'mr joshi', 'mr. joshi', 'ms joshi', 'ms. joshi'],
    freeSlots: ['10-11', '11-12'],
  },
  {
    id: 'Deshmukh',
    name: 'Deshmukh',
    aliases: ['deshmukh', 'prof deshmukh', 'prof. deshmukh', 'dr deshmukh', 'dr. deshmukh', 'mr deshmukh', 'mr. deshmukh', 'ms deshmukh', 'ms. deshmukh'],
    freeSlots: ['11-12', '12-1'],
  },
] as const;

/** Subject metadata marking lab requirements explicitly */
export const SUBJECTS: readonly SubjectDefinition[] = [
  { id: 'DSA', name: 'DSA', requiresLab: false },
  { id: 'DBMS Lab', name: 'DBMS Lab', requiresLab: true },
  { id: 'Maths', name: 'Maths', requiresLab: false },
] as const;

/** Lookup maps for fast, deterministic access */
export const ROOM_MAP: Readonly<Record<string, RoomDefinition>> = Object.fromEntries(
  ROOMS.map((room) => [room.id, room])
);

export const FACULTY_MAP: Readonly<Record<string, FacultyDefinition>> = Object.fromEntries(
  FACULTY.map((member) => [member.id, member])
);

export const SUBJECT_MAP: Readonly<Record<string, SubjectDefinition>> = Object.fromEntries(
  SUBJECTS.map((subject) => [subject.id, subject])
);

/**
 * Exact baseline timetable entries from the problem statement:
 *   10-11 | SY-A | DSA      | Patil    | 301
 *   11-12 | SY-A | DBMS Lab | Kulkarni | Lab 2
 *   11-12 | SY-B | DSA      | Patil    | 302
 *   12-1  | SY-B | Maths    | Joshi    | 302
 *
 * Treat as strictly immutable baseline. The solver always clones before working.
 */
export const SAMPLE_TIMETABLE: readonly TimetableEntry[] = [
  {
    id: 'E1',
    slot: '10-11',
    classGroup: 'SY-A',
    subject: 'DSA',
    requiresLab: false,
    teacher: 'Patil',
    room: '301',
  },
  {
    id: 'E2',
    slot: '11-12',
    classGroup: 'SY-A',
    subject: 'DBMS Lab',
    requiresLab: true,
    teacher: 'Kulkarni',
    room: 'Lab 2',
  },
  {
    id: 'E3',
    slot: '11-12',
    classGroup: 'SY-B',
    subject: 'DSA',
    requiresLab: false,
    teacher: 'Patil',
    room: '302',
  },
  {
    id: 'E4',
    slot: '12-1',
    classGroup: 'SY-B',
    subject: 'Maths',
    requiresLab: false,
    teacher: 'Joshi',
    room: '302',
  },
] as const;

/** Free-period summary labels matching the problem statement verbatim */
export const FREE_PERIOD_DECLARATIONS = [
  { entity: 'Joshi', type: 'faculty' as const, range: '10-12', slots: ['10-11', '11-12'] as TimeSlot[] },
  { entity: 'Deshmukh', type: 'faculty' as const, range: '11-1', slots: ['11-12', '12-1'] as TimeSlot[] },
  { entity: 'Kulkarni', type: 'faculty' as const, range: '12-1', slots: ['12-1'] as TimeSlot[] },
  { entity: 'Room 303', type: 'room' as const, range: '10-1', slots: ['10-11', '11-12', '12-1'] as TimeSlot[] },
  { entity: 'Lab 1', type: 'room' as const, range: '12-1', slots: ['12-1'] as TimeSlot[] },
] as const;

/** Helper to deep-clone baseline entries safely */
export function cloneBaselineTimetable(): TimetableEntry[] {
  return SAMPLE_TIMETABLE.map((entry) => ({ ...entry }));
}

/** Preset demo phrases showcasing sequential repairs, invalidation, and ambiguity detection */
export const DEMO_PRESETS = [
  {
    label: '1. Patil on leave after 11',
    text: 'Patil is on leave after 11',
    tag: 'Substitutes SY-B DSA',
  },
  {
    label: "2. Deshmukh won't be there post 11",
    text: "Deshmukh won't be there post 11",
    tag: 'Invalidates prior fix',
  },
  {
    label: '3. Lab 2 PCs down today',
    text: 'Lab 2 PCs are down today',
    tag: 'Lab constraint repair',
  },
  {
    label: '4. Joshi on leave today',
    text: 'Joshi is on leave today',
    tag: 'Triggers UNRESOLVED',
  },
  {
    label: 'Test ambiguity: Patil on leave',
    text: 'Patil is on leave',
    tag: 'Needs clarification',
  },
] as const;
