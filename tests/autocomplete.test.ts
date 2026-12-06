import { describe, it, expect, afterAll, vi } from 'vitest';

const tempDir = await vi.hoisted(async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcalbot-autocomplete-test-'));
  process.env.STORAGE_PATH = path.join(dir, 'database.json');
  delete process.env.DATABASE_BACKUP;
  return dir;
});

import fs from 'node:fs';
import { storage } from '../src/db/storage';
import {
  getCalendarChoices,
  getDailyTimeChoices,
  getReminderLeadChoices,
  getShareUntilChoices,
  getTimezoneChoices,
} from '../src/bot/autocomplete';

afterAll(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('getTimezoneChoices', () => {
  it('returns the popular timezone list for an empty query', () => {
    const choices = getTimezoneChoices('');
    expect(choices.length).toBeGreaterThan(0);
    expect(choices.length).toBeLessThanOrEqual(25);
    const values = choices.map((c) => c.value);
    expect(values).toContain('America/Toronto');
    expect(values).toContain('America/New_York');
    expect(values).toContain('UTC');
  });

  it('normalizes spaces to underscores when matching timezones', () => {
    const choices = getTimezoneChoices('new york');
    expect(choices.map((c) => c.value)).toContain('America/New_York');
  });

  it('caps results at 25 choices', () => {
    const choices = getTimezoneChoices('a');
    expect(choices.length).toBe(25);
  });
});

describe('getCalendarChoices', () => {
  it('returns empty array when user has no linked calendars', () => {
    expect(getCalendarChoices('300000000000000001', '')).toEqual([]);
  });

  it('filters by calendar name or ID and disambiguates duplicate names with IDs', () => {
    const userId = '300000000000000002';
    try {
      const work1 = storage.addCalendar(userId, 'Work', 'https://calendar.example/work1.ics');
      const work2 = storage.addCalendar(userId, 'Work', 'https://calendar.example/work2.ics');
      const personal = storage.addCalendar(userId, 'Personal', 'https://calendar.example/personal.ics');

      const allChoices = getCalendarChoices(userId, '');
      expect(allChoices).toHaveLength(3);
      expect(allChoices).toContainEqual({ name: `Work (${work1.id})`, value: work1.id });
      expect(allChoices).toContainEqual({ name: `Work (${work2.id})`, value: work2.id });
      expect(allChoices).toContainEqual({ name: 'Personal', value: 'Personal' });

      const byName = getCalendarChoices(userId, 'pers');
      expect(byName).toEqual([{ name: 'Personal', value: 'Personal' }]);

      const byId = getCalendarChoices(userId, work2.id);
      expect(byId).toEqual([{ name: `Work (${work2.id})`, value: work2.id }]);
      expect(personal.name).toBe('Personal');
    } finally {
      storage.deleteUser(userId);
    }
  });
});

describe('getShareUntilChoices', () => {
  it('returns presets on empty query and prepends custom values', () => {
    const presets = getShareUntilChoices('');
    expect(presets.map((c) => c.value)).toEqual(['tdy', 'tmr', '3d', 'week', '2w']);

    const custom = getShareUntilChoices('5d');
    expect(custom[0]).toEqual({ name: 'Custom: 5d', value: '5d' });

    const exactPreset = getShareUntilChoices('tmr');
    expect(exactPreset).toEqual([{ name: 'tmr — Tomorrow', value: 'tmr' }]);
  });
});

describe('getReminderLeadChoices', () => {
  it('returns presets, accepts valid custom durations, and ignores invalid or >7d inputs', () => {
    const presets = getReminderLeadChoices('');
    expect(presets.map((c) => c.value)).toEqual(['0', '5m', '10m', '15m', '30m', '1h', '2h', '1d']);

    const customValid = getReminderLeadChoices('1h30m');
    expect(customValid[0]).toEqual({ name: '1 hour 30 minutes (1h30m)', value: '1h30m' });

    expect(getReminderLeadChoices('not-a-duration')).toEqual([]);
    expect(getReminderLeadChoices('8d')).toEqual([]);
  });
});

describe('getDailyTimeChoices', () => {
  it('returns presets and normalizes single-digit hour inputs like 8:30 to 08:30', () => {
    const presets = getDailyTimeChoices('');
    expect(presets.length).toBeGreaterThan(0);
    expect(presets.map((c) => c.value)).toContain('08:00');

    const normalizedExisting = getDailyTimeChoices('8:30');
    expect(normalizedExisting.map((c) => c.value)).toContain('08:30');
    expect(normalizedExisting.filter((c) => c.value === '08:30')).toHaveLength(1);

    const normalizedCustom = getDailyTimeChoices('8:15');
    expect(normalizedCustom).toEqual([{ name: '08:15', value: '08:15' }]);
  });
});
