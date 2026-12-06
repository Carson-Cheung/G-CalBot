import { describe, it, expect, afterAll, vi } from 'vitest';

const tempDir = await vi.hoisted(async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcalbot-commands-test-'));
  process.env.STORAGE_PATH = path.join(dir, 'database.json');
  delete process.env.DATABASE_BACKUP;
  return dir;
});

import fs from 'node:fs';
import { ButtonStyle, type ButtonInteraction } from 'discord.js';
import type {
  APIApplicationCommandOption,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord-api-types/v10';
import { storage } from '../src/db/storage';
import { allCommands } from '../src/bot/commands';
import { COMMANDS_PAGER_KIND, renderCommandsPage } from '../src/bot/commands/commandsList';
import { DAILY_BUTTON_PREFIX, handleDailyButton } from '../src/bot/commands/calendar/handlers/daily';
import { GOOGLE_CALENDAR_URL } from '../src/bot/const';
import type { ReminderEngine } from '../src/calendar/reminderEngine';

afterAll(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

function getOption(
  commandName: string,
  subcommandOrOption: string,
  nestedOptionName?: string,
): APIApplicationCommandOption | undefined {
  const cmd = allCommands.find((c) => c.data.name === commandName);
  const json = cmd?.data.toJSON() as RESTPostAPIChatInputApplicationCommandsJSONBody | undefined;
  const options: APIApplicationCommandOption[] = json?.options ?? [];
  const first = options.find((o) => o.name === subcommandOrOption);
  if (!nestedOptionName) return first;
  if (!first || !('options' in first) || !Array.isArray(first.options)) return undefined;
  return first.options.find((o) => o.name === nestedOptionName);
}

describe('allCommands schema', () => {
  const expectedNames = [
    'view',
    'share',
    'link',
    'guide',
    'calendars',
    'daily',
    'settings',
    'dashboard',
    'help',
    'launch',
  ];

  it('contains exact 10 commands and zero legacy aliases', () => {
    const names = allCommands.map((c) => c.data.name);
    expect(names).toHaveLength(10);
    expect(names).toEqual(expectedNames);

    const legacyAliases = ['cal', 'calendar', 'dash', 'act', 'open', 'o', 'commands', 'comms'];
    for (const alias of legacyAliases) {
      expect(names).not.toContain(alias);
    }
  });

  it('serializes valid toJSON() payloads and preserves PRIMARY_ENTRY_POINT on /launch', () => {
    const serialized = allCommands.map((cmd) => cmd.data.toJSON());
    expect(serialized).toHaveLength(10);
    for (const payload of serialized) {
      expect(typeof payload.name).toBe('string');
      expect(payload.name.length).toBeGreaterThan(0);
      expect('description' in payload && typeof payload.description).toBe('string');
    }

    const launch = serialized.find((p) => p.name === 'launch');
    expect(launch).toBeDefined();
    expect(launch?.type).toBe(4);
  });

  it('enables autocomplete on all expected command options', () => {
    const autocompleteTargets: Array<[string, string, string?]> = [
      ['share', 'until'],
      ['calendars', 'unlink', 'calendar'],
      ['calendars', 'colour', 'calendar'],
      ['calendars', 'top', 'calendar'],
      ['daily', 'time', 'time'],
      ['settings', 'reminder', 'before'],
      ['settings', 'timezone', 'zone'],
    ];

    for (const [cmdName, first, second] of autocompleteTargets) {
      const option = getOption(cmdName, first, second);
      expect(option, `${cmdName}.${first}${second ? `.${second}` : ''}`).toBeDefined();
      expect((option as { autocomplete?: boolean }).autocomplete).toBe(true);
    }
  });
});

describe('help pager', () => {
  it('includes an Open Google Calendar link button', () => {
    const payload = renderCommandsPage({
      kind: COMMANDS_PAGER_KIND,
      ownerId: '400000000000000001',
      page: 0,
      filter: '0',
      extra: '',
    });

    const buttons = payload.components.flatMap((row) =>
      row.toJSON().components.filter((c) => c.type === 2),
    );
    const gcalBtn = buttons.find((b) => 'label' in b && b.label === 'Open Google Calendar');
    expect(gcalBtn).toBeDefined();
    expect(gcalBtn).toMatchObject({
      style: ButtonStyle.Link,
      url: GOOGLE_CALENDAR_URL,
    });
  });
});

describe('handleDailyButton', () => {
  const fakeReminderEngine = {
    sendDailyDigest: vi.fn(async () => true),
  } as unknown as ReminderEngine;

  it('rejects clicks from non-owners without mutating user settings', async () => {
    const ownerId = '400000000000000010';
    const strangerId = '400000000000000011';
    try {
      storage.addCalendar(ownerId, 'Primary', 'https://calendar.example/daily-guard.ics');
      const reply = vi.fn(async () => undefined);
      const update = vi.fn(async () => undefined);

      const interaction = {
        customId: `${DAILY_BUTTON_PREFIX}${ownerId}|toggle`,
        user: { id: strangerId },
        reply,
        update,
      } as unknown as ButtonInteraction;

      await handleDailyButton(interaction, fakeReminderEngine);

      expect(reply).toHaveBeenCalledTimes(1);
      expect(reply).toHaveBeenCalledWith(
        expect.objectContaining({ content: 'This button is not for you.' }),
      );
      expect(update).not.toHaveBeenCalled();
      expect(Boolean(storage.getUser(ownerId)?.dailyDigestEnabled)).toBe(false);
    } finally {
      storage.deleteUser(ownerId);
    }
  });

  it('toggles dailyDigestEnabled and updates the message for the owner', async () => {
    const ownerId = '400000000000000012';
    try {
      storage.addCalendar(ownerId, 'Primary', 'https://calendar.example/daily-toggle.ics');
      const reply = vi.fn(async () => undefined);
      const update = vi.fn(async () => undefined);

      const interaction = {
        customId: `${DAILY_BUTTON_PREFIX}${ownerId}|toggle`,
        user: { id: ownerId },
        reply,
        update,
      } as unknown as ButtonInteraction;

      await handleDailyButton(interaction, fakeReminderEngine);
      expect(storage.getUser(ownerId)?.dailyDigestEnabled).toBe(true);
      expect(update).toHaveBeenCalledTimes(1);

      await handleDailyButton(interaction, fakeReminderEngine);
      expect(storage.getUser(ownerId)?.dailyDigestEnabled).toBe(false);
      expect(update).toHaveBeenCalledTimes(2);
      expect(reply).not.toHaveBeenCalled();
    } finally {
      storage.deleteUser(ownerId);
    }
  });
});
