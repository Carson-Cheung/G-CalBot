import { ChatInputCommandInteraction } from 'discord.js';
import { MAX_REMINDER_MINUTES } from '../../../../config';
import { ReminderEngine } from '../../../../calendar/reminderEngine';
import { storage } from '../../../../db/storage';
import {
  formatDurationMinutes,
  isValidTimezone,
  parseDurationMinutes,
} from '../../../../utils/time';
import { DEFAULT_DIGEST_TIME, DEFAULT_TIMEZONE } from '../../../const';
import { EPHEMERAL } from '../../../helpers';
import { handleDeleteData } from './deleteData';
import { handleTest } from './test';

function describeLead(minutes: number): string {
  return minutes === 0
    ? 'when each event **starts**'
    : `**${formatDurationMinutes(minutes)}** before each event`;
}

export async function handleSettings(
  interaction: ChatInputCommandInteraction,
  reminderEngine: ReminderEngine,
) {
  const subcommand = interaction.options.getSubcommand();

  if (subcommand === 'test') {
    return handleTest(interaction, reminderEngine);
  }
  if (subcommand === 'deletedata') {
    return handleDeleteData(interaction);
  }

  const user = storage.getUser(interaction.user.id);
  if (!user) {
    return interaction.reply({
      content: '⚠️ You have not linked a calendar yet. Use `/link` first!',
      flags: EPHEMERAL,
    });
  }

  if (subcommand === 'view') {
    const timezone = user.timezone || DEFAULT_TIMEZONE;
    const dailyStatus = user.dailyDigestEnabled ? '✅ Active' : '❌ Disabled';
    const dailyTime = user.dailyDigestTime || DEFAULT_DIGEST_TIME;

    return interaction.reply({
      content:
        `⚙️ **Your G-CalBot Settings:**\n\n` +
        `• **Reminder lead time:** ${describeLead(user.reminderMinutes)}\n` +
        `• **Timezone:** \`${timezone}\` *(used for reminders, \`/daily\`, \`/view\`, and \`/share\`)*\n` +
        `• **Daily briefing:** ${dailyStatus} at \`${dailyTime}\` — manage or test via \`/daily status\`\n\n` +
        `Change these with \`/settings reminder\` or \`/settings timezone\`.`,
      flags: EPHEMERAL,
    });
  }

  if (subcommand === 'reminder') {
    const input = interaction.options.getString('before', true);
    const minutes = parseDurationMinutes(input);
    if (minutes === null || minutes > MAX_REMINDER_MINUTES) {
      return interaction.reply({
        content:
          minutes === null
            ? `❌ I couldn't read \`${input}\`. Use minutes, hours or days, like \`10m\`, \`2h\`, \`1h30m\` or \`1d\`.`
            : `❌ Reminders can be at most **7 days** before an event.`,
        flags: EPHEMERAL,
      });
    }

    user.reminderMinutes = minutes;
    user.updatedAt = new Date().toISOString();
    storage.saveUser(user);

    return interaction.reply({
      content: `✅ Reminders will now arrive ${describeLead(minutes)}.`,
      flags: EPHEMERAL,
    });
  }

  if (subcommand === 'timezone') {
    const zone = interaction.options.getString('zone', true).trim();
    if (!isValidTimezone(zone)) {
      return interaction.reply({
        content:
          '⚠️ Invalid timezone. Please enter a valid IANA timezone name (e.g. `America/Toronto`, `America/New_York`, `Europe/London`, `UTC`).',
        flags: EPHEMERAL,
      });
    }

    user.timezone = zone;
    user.updatedAt = new Date().toISOString();
    storage.saveUser(user);

    return interaction.reply({
      content:
        `✅ Timezone set to \`${zone}\`.\n` +
        'This applies to event reminders, `/daily`, `/view`, and `/share`.',
      flags: EPHEMERAL,
    });
  }

  return interaction.reply({
    content: `Unknown subcommand: ${subcommand}`,
    flags: EPHEMERAL,
  });
}
