import { FACULTY, ROOMS, TIME_SLOTS } from '../data/sampleTimetable';
import type {
  ClarificationOption,
  DisruptionKind,
  ParsedDisruption,
  ParseResult,
  TimeSlot,
} from '../types/timetable';

interface MatchedEntity {
  kind: DisruptionKind;
  entity: string;
  label: string;
  matchedAlias: string;
}

const SLOT_ORDER: Record<TimeSlot, number> = {
  '10-11': 0,
  '11-12': 1,
  '12-1': 2,
};

function sortAndDedupeSlots(slots: TimeSlot[]): TimeSlot[] {
  return Array.from(new Set(slots)).sort((a, b) => SLOT_ORDER[a] - SLOT_ORDER[b]);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findMatchingEntities(normalized: string): MatchedEntity[] {
  const candidates: Array<MatchedEntity & { aliasLength: number }> = [];

  for (const member of FACULTY) {
    for (const alias of member.aliases) {
      const pattern = new RegExp(`(?<![a-z0-9])${escapeRegex(alias)}(?![a-z0-9])`, 'i');
      if (pattern.test(normalized)) {
        candidates.push({
          kind: 'teacher_unavailable',
          entity: member.id,
          label: member.name,
          matchedAlias: alias,
          aliasLength: alias.length,
        });
        break;
      }
    }
  }

  for (const room of ROOMS) {
    for (const alias of room.aliases) {
      const pattern = new RegExp(`(?<![a-z0-9])${escapeRegex(alias)}(?![a-z0-9])`, 'i');
      if (pattern.test(normalized)) {
        candidates.push({
          kind: 'room_unavailable',
          entity: room.id,
          label: room.label,
          matchedAlias: alias,
          aliasLength: alias.length,
        });
        break;
      }
    }
  }

  // Dedupe by entity key
  const byEntity = new Map<string, MatchedEntity>();
  for (const c of candidates.sort((a, b) => b.aliasLength - a.aliasLength)) {
    const key = `${c.kind}:${c.entity}`;
    if (!byEntity.has(key)) {
      byEntity.set(key, {
        kind: c.kind,
        entity: c.entity,
        label: c.label,
        matchedAlias: c.matchedAlias,
      });
    }
  }

  return Array.from(byEntity.values());
}

/** Normalize clock hour numbers into canonical timetable hours (10, 11, 12, 13) */
function toTimetableHour(rawHour: string, meridiem?: string): number | null {
  const num = parseInt(rawHour, 10);
  if (Number.isNaN(num)) return null;
  const m = meridiem?.toLowerCase();

  if (num === 10 || (num === 10 && m === 'am')) return 10;
  if (num === 11 || (num === 11 && m === 'am')) return 11;
  if (num === 12 || (num === 12 && m === 'pm')) return 12;
  if (num === 1 || num === 13) {
    if (m === 'am') return null;
    return 13;
  }
  return null;
}

function slotsFromHourRange(startHour: number, endHour: number): TimeSlot[] {
  const result: TimeSlot[] = [];
  if (startHour <= 10 && endHour >= 11) result.push('10-11');
  if (startHour <= 11 && endHour >= 12) result.push('11-12');
  if (startHour <= 12 && endHour >= 13) result.push('12-1');
  return result;
}

function extractTimeSlots(normalized: string): {
  slots: TimeSlot[];
  hasVagueTime: boolean;
} {
  const matched: TimeSlot[] = [];
  let hasExplicit = false;

  // Mask out room numbers so "room 301" or "lab 1" are never read as clock hour "1"
  const masked = normalized
    .replace(/\b(?:room|rm|r)\s*-?\s*\d{3}\b/g, ' __room__ ')
    .replace(/\b(?:computer\s+)?lab\s*-?\s*[12]\b/g, ' __lab__ ')
    .replace(/\b30[123]\b/g, ' __room__ ');

  // 1. Full day / today cues
  if (
    /\b(today|all day|full day|whole day|entire day|all slots|all lectures|rest of the day|for the day)\b/.test(
      masked
    )
  ) {
    matched.push(...TIME_SLOTS);
    hasExplicit = true;
  }

  // 2. Explicit ranges like "10-12", "11 to 1", "10:00-11:00", "11am - 1pm", "12-1"
  const rangeRegex =
    /\b(\d{1,2})(?::00)?\s*(am|pm)?\s*(?:-|–|—|to|through|thru)\s*(\d{1,2})(?::00)?\s*(am|pm)?\b/g;
  let rangeMatch: RegExpExecArray | null;
  while ((rangeMatch = rangeRegex.exec(masked)) !== null) {
    const start = toTimetableHour(rangeMatch[1], rangeMatch[2]);
    const end = toTimetableHour(rangeMatch[3], rangeMatch[4]);
    if (start !== null && end !== null && end > start) {
      const rangeSlots = slotsFromHourRange(start, end);
      if (rangeSlots.length > 0) {
        matched.push(...rangeSlots);
        hasExplicit = true;
      }
    }
  }

  // 3. "after 11", "post 11", "from 11 onwards", "11 onwards", "starting 11"
  const afterRegex =
    /\b(?:after|post|from|starting|starting at|since|beyond)\s*(\d{1,2})(?::00)?\s*(am|pm)?(?:\s*onwards|\s*onward)?\b/g;
  let afterMatch: RegExpExecArray | null;
  while ((afterMatch = afterRegex.exec(masked)) !== null) {
    // Skip if this "from X" was already part of an explicit "from X to Y" range
    const tail = masked.slice(afterMatch.index + afterMatch[0].length);
    if (/^\s*(?:-|–|—|to|through|thru)\s*\d{1,2}/.test(tail)) continue;

    const hour = toTimetableHour(afterMatch[1], afterMatch[2]);
    if (hour !== null && hour < 13) {
      const afterSlots = slotsFromHourRange(hour, 13);
      if (afterSlots.length > 0) {
        matched.push(...afterSlots);
        hasExplicit = true;
      }
    }
  }

  const onwardsRegex = /\b(\d{1,2})(?::00)?\s*(am|pm)?\s*(?:onwards|onward)\b/g;
  let onwardsMatch: RegExpExecArray | null;
  while ((onwardsMatch = onwardsRegex.exec(masked)) !== null) {
    const hour = toTimetableHour(onwardsMatch[1], onwardsMatch[2]);
    if (hour !== null && hour < 13) {
      const afterSlots = slotsFromHourRange(hour, 13);
      if (afterSlots.length > 0) {
        matched.push(...afterSlots);
        hasExplicit = true;
      }
    }
  }

  // 4. "before 12", "till 11", "until 12", "up to 11", "upto 12"
  const beforeRegex =
    /\b(?:before|till|until|up to|upto|by)\s*(\d{1,2})(?::00)?\s*(am|pm)?\b/g;
  let beforeMatch: RegExpExecArray | null;
  while ((beforeMatch = beforeRegex.exec(masked)) !== null) {
    const hour = toTimetableHour(beforeMatch[1], beforeMatch[2]);
    if (hour !== null && hour > 10) {
      const beforeSlots = slotsFromHourRange(10, hour);
      if (beforeSlots.length > 0) {
        matched.push(...beforeSlots);
        hasExplicit = true;
      }
    }
  }

  // 5. Named slot ordinals
  if (/\b(first|1st)\s+(slot|period|lecture|hour)\b/.test(masked)) {
    matched.push('10-11');
    hasExplicit = true;
  }
  if (/\b(second|2nd)\s+(slot|period|lecture|hour)\b/.test(masked)) {
    matched.push('11-12');
    hasExplicit = true;
  }
  if (/\b(third|3rd|last)\s+(slot|period|lecture|hour)\b/.test(masked)) {
    matched.push('12-1');
    hasExplicit = true;
  }

  // 6. Single slot cues like "at 11", "11 am slot", "12 pm"
  if (!hasExplicit) {
    const singleHourRegex =
      /\b(?:at|for|during|in)\s*(?:the\s+)?(\d{1,2})(?::00)?\s*(am|pm)?(?:\s*(?:slot|lecture|period|hour))?\b/g;
    let singleMatch: RegExpExecArray | null;
    while ((singleMatch = singleHourRegex.exec(masked)) !== null) {
      const hour = toTimetableHour(singleMatch[1], singleMatch[2]);
      if (hour === 10) {
        matched.push('10-11');
        hasExplicit = true;
      } else if (hour === 11) {
        matched.push('11-12');
        hasExplicit = true;
      } else if (hour === 12) {
        matched.push('12-1');
        hasExplicit = true;
      }
    }
  }

  // Detect vague time cues that must NOT be guessed
  const hasVagueTime =
    !hasExplicit &&
    /\b(later|soon|morning|afternoon|sometime|some time|for a while|briefly|half day|second half|first half|tomorrow|yesterday|next week)\b/.test(
      masked
    );

  return {
    slots: sortAndDedupeSlots(matched),
    hasVagueTime,
  };
}

function extractReason(rawText: string, kind: DisruptionKind): string {
  const lower = rawText.toLowerCase();

  if (/\b(pc|pcs|computer|computers|system|systems)\b.*\b(down|broken|faulty|dead|crash|out|issue|not working)\b/.test(lower)) {
    return 'PCs down / hardware outage';
  }
  if (/\b(projector|smart\s*board|ac|air conditioning|mic|audio)\b.*\b(down|broken|faulty|not working|issue|dead)\b/.test(lower)) {
    return 'Equipment failure';
  }
  if (/\b(network|internet|wifi|wi-fi|lan)\b.*\b(down|out|issue|not working|no)\b/.test(lower)) {
    return 'Network / internet outage';
  }
  if (/\b(power|electricity|blackout)\b/.test(lower)) {
    return 'Power outage';
  }
  if (/\b(maintenance|repair|renovation|cleaning|blocked|closed|locked|unavailable|occupied|booked|event|exam|seminar|flooded)\b/.test(lower)) {
    return kind === 'room_unavailable' ? 'Room under maintenance / unavailable' : 'Unavailable';
  }
  if (/\b(medical|sick|ill|unwell|hospital|health|emergency|fever)\b/.test(lower)) {
    return 'Medical / emergency leave';
  }
  if (/\b(meeting|workshop|conference|duty|invigilation|committee|training)\b/.test(lower)) {
    return 'Official duty / meeting';
  }
  if (/\b(leave|absent|out of office|ooo|off|vacation|holiday)\b/.test(lower)) {
    return 'On leave';
  }
  if (/\b(won't be there|wont be there|not coming|not available|unavailable|can't take|cant take|cannot take|not around|absent|busy)\b/.test(lower)) {
    return 'Unavailable';
  }

  return kind === 'room_unavailable' ? 'Room unavailable' : 'Faculty unavailable';
}

function buildTimeClarifications(rawText: string, entityLabel: string): ClarificationOption[] {
  const base = rawText.trim().replace(/[.!?]+$/, '');
  return [
    { label: '10-11', resolvedText: `${base} from 10-11`, field: 'time' },
    { label: '11-12', resolvedText: `${base} from 11-12`, field: 'time' },
    { label: '12-1', resolvedText: `${base} from 12-1`, field: 'time' },
    { label: `After 11 (${entityLabel} out 11-1)`, resolvedText: `${base} after 11`, field: 'time' },
    { label: 'Before 12 (10-12)', resolvedText: `${base} before 12`, field: 'time' },
    { label: 'Today (all slots)', resolvedText: `${base} today`, field: 'time' },
  ];
}

function buildEntityClarifications(rawText: string, entities?: MatchedEntity[]): ClarificationOption[] {
  const lower = rawText.toLowerCase();
  const base = rawText.trim().replace(/[.!?]+$/, '');

  if (entities && entities.length > 1) {
    return entities.map((item) => {
      const others = entities
        .filter((e) => e.entity !== item.entity)
        .map((e) => escapeRegex(e.matchedAlias));
      const othersPattern = new RegExp(
        `(?:\\s*(?:,|&|\\band\\b|\\bor\\b)\\s*)?(?:${others.join('|')})(?:\\s*(?:,|&|\\band\\b|\\bor\\b)\\s*)?`,
        'gi'
      );
      const cleaned = base
        .replace(othersPattern, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return {
        label: item.kind === 'room_unavailable' ? item.label : `Prof. ${item.label}`,
        resolvedText: cleaned || `${item.label} unavailable`,
        field: 'entity',
      };
    });
  }

  const looksLikeRoom = /\b(room|lab|pc|pcs|computer|projector|wifi|network|power|maintenance|ac|board)\b/.test(
    lower
  );

  if (looksLikeRoom) {
    return ROOMS.map((r) => ({
      label: `${r.label} (${r.type})`,
      resolvedText: `${r.label} ${base}`,
      field: 'entity',
    }));
  }

  return FACULTY.map((f) => ({
    label: f.name,
    resolvedText: `${f.name} ${base}`,
    field: 'entity',
  }));
}

let disruptionCounter = 1;

function nextDisruptionId(): string {
  const id = `D${disruptionCounter}`;
  disruptionCounter += 1;
  return id;
}

export function resetParserSequence(): void {
  disruptionCounter = 1;
}

function formatSlotSummary(slots: TimeSlot[]): string {
  if (slots.length === TIME_SLOTS.length) return 'Today (10-1)';
  if (slots.length === 2 && slots[0] === '11-12' && slots[1] === '12-1') return '11-1 (after 11)';
  if (slots.length === 2 && slots[0] === '10-11' && slots[1] === '11-12') return '10-12';
  return slots.join(', ');
}

/**
 * Deterministic natural-language disruption parser.
 * Never guesses missing faculty/room entities or missing time ranges.
 */
export function parseDisruptionInput(rawText: string): ParseResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      needsClarification: true,
      rawText,
      missing: ['entity', 'time'],
      question: 'Please enter which faculty member or room is affected and for which time slot(s).',
      suggestions: [],
    };
  }

  const normalized = trimmed.toLowerCase().replace(/[’`]/g, "'");
  const matchedEntities = findMatchingEntities(normalized);
  const { slots, hasVagueTime } = extractTimeSlots(normalized);

  // Ambiguous: multiple entities referenced in one message
  if (matchedEntities.length > 1) {
    const names = matchedEntities.map((e) => e.label).join(', ');
    return {
      ok: false,
      needsClarification: true,
      rawText: trimmed,
      missing: slots.length === 0 ? ['ambiguous_entity', 'time'] : ['ambiguous_entity'],
      question: `Multiple resources detected (${names}). Please submit one at a time — which one should I process first?`,
      detectedSlots: slots.length > 0 ? slots : undefined,
      suggestions: buildEntityClarifications(trimmed, matchedEntities),
    };
  }

  // Missing entity (neither known faculty nor known room found)
  if (matchedEntities.length === 0) {
    const missing: ('entity' | 'time')[] = slots.length === 0 ? ['entity', 'time'] : ['entity'];
    return {
      ok: false,
      needsClarification: true,
      rawText: trimmed,
      missing,
      question:
        slots.length === 0
          ? "I couldn't identify the faculty member or room, or the time slot. Which known teacher (Patil, Kulkarni, Joshi, Deshmukh) or room (301, 302, 303, Lab 1, Lab 2) is affected, and when?"
          : `I detected slot(s) ${formatSlotSummary(slots)}, but couldn't match a known faculty member or room. Please pick who/what is unavailable (I won't invent new faculty or rooms).`,
      detectedSlots: slots.length > 0 ? slots : undefined,
      suggestions: buildEntityClarifications(trimmed),
    };
  }

  const entity = matchedEntities[0];
  const reason = extractReason(trimmed, entity.kind);

  // Missing or vague time slot
  if (slots.length === 0) {
    const question = hasVagueTime
      ? `The timing for ${entity.label} is vague. Which exact slot(s) are affected — 10-11, 11-12, 12-1, after 11, or today?`
      : `Which time slot(s) is ${entity.label} unavailable? (e.g., "after 11", "11-12", "before 12", or "today")`;

    return {
      ok: false,
      needsClarification: true,
      rawText: trimmed,
      missing: ['time'],
      question,
      detectedKind: entity.kind,
      detectedEntity: entity.entity,
      detectedReason: reason,
      suggestions: buildTimeClarifications(trimmed, entity.label),
    };
  }

  const summary =
    entity.kind === 'room_unavailable'
      ? `${entity.label} unavailable · ${formatSlotSummary(slots)}`
      : `${entity.label} unavailable · ${formatSlotSummary(slots)}`;

  const disruption: ParsedDisruption = {
    id: nextDisruptionId(),
    rawText: trimmed,
    kind: entity.kind,
    entity: entity.entity,
    slots,
    reason,
    summary,
  };

  return {
    ok: true,
    needsClarification: false,
    disruption,
  };
}
