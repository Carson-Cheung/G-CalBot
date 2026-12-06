import { MAX_REMINDER_MINUTES } from '../config';
import { storage } from '../db/storage';
import {
  formatDurationMinutes,
  isValid24HourTime,
  isValidTimezone,
  parseDurationMinutes,
} from '../utils/time';
import { truncate } from './helpers';

export interface AutocompleteChoice {
  name: string;
  value: string;
}

const MAX_CHOICES = 25;
const MAX_CHOICE_LEN = 100;

const POPULAR_TIMEZONES = [
  'America/Toronto',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Vancouver',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Amsterdam',
  'Europe/Madrid',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Asia/Singapore',
  'Asia/Seoul',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Australia/Sydney',
  'Pacific/Auckland',
  'UTC',
];

const SHARE_PRESETS: readonly AutocompleteChoice[] = [
  { name: 'tdy — Rest of today', value: 'tdy' },
  { name: 'tmr — Tomorrow', value: 'tmr' },
  { name: '3d — Next 3 days', value: '3d' },
  { name: 'week — Next 7 days', value: 'week' },
  { name: '2w — Next 2 weeks', value: '2w' },
];

const REMINDER_PRESETS: readonly AutocompleteChoice[] = [
  { name: 'At event start (0m)', value: '0' },
  { name: '5 minutes (5m)', value: '5m' },
  { name: '10 minutes (10m)', value: '10m' },
  { name: '15 minutes (15m)', value: '15m' },
  { name: '30 minutes (30m)', value: '30m' },
  { name: '1 hour (1h)', value: '1h' },
  { name: '2 hours (2h)', value: '2h' },
  { name: '1 day (1d)', value: '1d' },
];

const DAILY_TIME_PRESETS: readonly string[] = [
  '06:00',
  '07:00',
  '07:30',
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '12:00',
  '18:00',
  '21:00',
];

let cachedTimezones: string[] | null = null;

function getSupportedTimezones(): string[] {
  if (cachedTimezones) return cachedTimezones;

  let zones: string[];
  try {
    zones = Intl.supportedValuesOf('timeZone');
  } catch {
    zones = [...POPULAR_TIMEZONES];
  }

  if (!zones.includes('UTC') && isValidTimezone('UTC')) {
    zones = [...zones, 'UTC'];
  }

  cachedTimezones = zones;
  return cachedTimezones;
}

function toChoice(name: string, value: string): AutocompleteChoice {
  return {
    name: truncate(name, MAX_CHOICE_LEN),
    value: value.slice(0, MAX_CHOICE_LEN),
  };
}

export function getCalendarChoices(userId: string, query: string): AutocompleteChoice[] {
  const calendars = storage.getUser(userId)?.calendars ?? [];
  if (calendars.length === 0) return [];

  const nameCounts = new Map<string, number>();
  for (const cal of calendars) {
    const key = cal.name.toLowerCase();
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }

  const q = query.trim().toLowerCase();
  const matched = q
    ? calendars.filter(
        (cal) => cal.name.toLowerCase().includes(q) || cal.id.toLowerCase().includes(q),
      )
    : calendars;

  return matched.slice(0, MAX_CHOICES).map((cal) => {
    const hasDuplicateName = (nameCounts.get(cal.name.toLowerCase()) ?? 0) > 1;
    if (hasDuplicateName) {
      return toChoice(`${cal.name} (${cal.id})`, cal.id);
    }
    return toChoice(cal.name, cal.name);
  });
}

export function getTimezoneChoices(query: string): AutocompleteChoice[] {
  const supported = getSupportedTimezones();
  const normalized = query.trim().replace(/\s+/g, '_').toLowerCase();

  if (!normalized) {
    const supportedSet = new Set(supported);
    return POPULAR_TIMEZONES.filter((tz) => supportedSet.has(tz))
      .slice(0, MAX_CHOICES)
      .map((tz) => toChoice(tz, tz));
  }

  const prefixMatches: string[] = [];
  const substringMatches: string[] = [];

  for (const tz of supported) {
    const lower = tz.toLowerCase();
    if (lower.startsWith(normalized)) {
      prefixMatches.push(tz);
    } else if (lower.includes(normalized)) {
      substringMatches.push(tz);
    }
  }

  return [...prefixMatches, ...substringMatches]
    .slice(0, MAX_CHOICES)
    .map((tz) => toChoice(tz, tz));
}

export function getShareUntilChoices(query: string): AutocompleteChoice[] {
  const trimmed = query.trim();
  const q = trimmed.toLowerCase();

  const filtered = q
    ? SHARE_PRESETS.filter(
        (p) => p.name.toLowerCase().includes(q) || p.value.toLowerCase().includes(q),
      )
    : [...SHARE_PRESETS];

  if (
    trimmed &&
    trimmed.length <= 10 &&
    !SHARE_PRESETS.some((p) => p.value.toLowerCase() === q)
  ) {
    return [toChoice(`Custom: ${trimmed}`, trimmed), ...filtered].slice(0, MAX_CHOICES);
  }

  return filtered.slice(0, MAX_CHOICES);
}

export function getReminderLeadChoices(query: string): AutocompleteChoice[] {
  const trimmed = query.trim();
  const q = trimmed.toLowerCase();

  const filtered = q
    ? REMINDER_PRESETS.filter(
        (p) => p.name.toLowerCase().includes(q) || p.value.toLowerCase().includes(q),
      )
    : [...REMINDER_PRESETS];

  if (trimmed && !REMINDER_PRESETS.some((p) => p.value.toLowerCase() === q)) {
    const mins = parseDurationMinutes(trimmed);
    if (mins !== null && mins <= MAX_REMINDER_MINUTES) {
      return [
        toChoice(`${formatDurationMinutes(mins)} (${trimmed})`, trimmed),
        ...filtered,
      ].slice(0, MAX_CHOICES);
    }
  }

  return filtered.slice(0, MAX_CHOICES);
}

export function getDailyTimeChoices(query: string): AutocompleteChoice[] {
  const trimmed = query.trim();
  const filtered = trimmed
    ? DAILY_TIME_PRESETS.filter((t) => t.includes(trimmed)).map((t) => toChoice(t, t))
    : DAILY_TIME_PRESETS.map((t) => toChoice(t, t));

  if (trimmed && isValid24HourTime(trimmed)) {
    const [hh, mm] = trimmed.split(':');
    const normalized = `${hh!.padStart(2, '0')}:${mm}`;
    if (!filtered.some((c) => c.value === normalized)) {
      return [toChoice(normalized, normalized), ...filtered].slice(0, MAX_CHOICES);
    }
  }

  return filtered.slice(0, MAX_CHOICES);
}
