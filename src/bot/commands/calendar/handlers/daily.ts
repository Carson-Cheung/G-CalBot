import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  ChatInputCommandInteraction,
} from 'discord.js';
import { storage } from '../../../../db/storage';
import { ReminderEngine } from '../../../../calendar/reminderEngine';
import { DEFAULT_DIGEST_TIME, DEFAULT_TIMEZONE } from '../../../const';
import { EPHEMERAL, hasLinkedCalendar } from '../../../helpers';
import { isValid24HourTime } from '../../../../utils/time';

export const DAILY_BUTTON_PREFIX = 'daily|';

const NOT_LINKED_MSG = "⚠️ You haven't linked a calendar yet! Use `/link` first.";
const DM_FAILED_MSG =
  '⚠️ Failed to send test DM. Make sure your Discord privacy settings allow DMs from server members.';

export function renderDailyStatus(userId: string) {
  const user = storage.getUser(userId);
  const enabled = Boolean(user?.dailyDigestEnabled);
  const status = enabled ? '✅ Active' : '❌ Disabled';
  const deliveryTime = user?.dailyDigestTime || DEFAULT_DIGEST_TIME;
  const timezone = user?.timezone || DEFAULT_TIMEZONE;

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${DAILY_BUTTON_PREFIX}${userId}|toggle`)
      .setLabel(enabled ? 'Turn Off' : 'Turn On')
      .setStyle(enabled ? ButtonStyle.Secondary : ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`${DAILY_BUTTON_PREFIX}${userId}|test`)
      .setLabel('Send Test Briefing')
      .setStyle(ButtonStyle.Primary),
  );

  return {
    content:
      `⚙️ **Daily Schedule Briefing Settings:**\n\n` +
      `• Status: ${status}\n` +
      `• Delivery Time: \`${deliveryTime}\` every morning\n` +
      `• Timezone: \`${timezone}\`\n\n` +
      `*Tip: Timezone is shared with /view & /share — change it via \`/settings timezone\`.*`,
    components: [row],
  };
}

export async function handleDaily(
  interaction: ChatInputCommandInteraction,
  reminderEngine: ReminderEngine,
) {
  const userId = interaction.user.id;
  const subcommand = interaction.options.getSubcommand();
  const user = storage.getUser(userId);

  if (!hasLinkedCalendar(user)) {
    return interaction.reply({ content: NOT_LINKED_MSG, flags: EPHEMERAL });
  }

  if (subcommand === 'status') {
    return interaction.reply({ ...renderDailyStatus(userId), flags: EPHEMERAL });
  }

  if (subcommand === 'time') {
    const timeInput = interaction.options.getString('time', true).trim();
    if (!isValid24HourTime(timeInput)) {
      return interaction.reply({
        content:
          '⚠️ Please enter a valid 24-hour time between `00:00` and `23:59` (e.g. `08:00` or `14:30`).',
        flags: EPHEMERAL,
      });
    }

    const [hh, mm] = timeInput.split(':');
    const normalized = `${hh!.padStart(2, '0')}:${mm}`;
    user.dailyDigestTime = normalized;
    user.dailyDigestEnabled = true;
    user.updatedAt = new Date().toISOString();
    storage.saveUser(user);

    const statusPayload = renderDailyStatus(userId);
    return interaction.reply({
      content: `✅ Daily briefing time set to \`${normalized}\`.\n\n${statusPayload.content}`,
      components: statusPayload.components,
      flags: EPHEMERAL,
    });
  }

  if (subcommand === 'toggle') {
    const enabled = interaction.options.getBoolean('enabled', true);
    user.dailyDigestEnabled = enabled;
    user.updatedAt = new Date().toISOString();
    storage.saveUser(user);

    const statusPayload = renderDailyStatus(userId);
    return interaction.reply({
      content: `✅ Daily briefing ${enabled ? 'enabled' : 'disabled'}.\n\n${statusPayload.content}`,
      components: statusPayload.components,
      flags: EPHEMERAL,
    });
  }

  if (subcommand === 'test') {
    await interaction.deferReply({ flags: EPHEMERAL });
    const sent = await reminderEngine.sendDailyDigest(userId, true);
    return interaction.editReply({
      content: sent
        ? '📬 **Test daily briefing sent to your DMs!** Check your direct messages from this bot.'
        : DM_FAILED_MSG,
    });
  }

  return interaction.reply({
    content: `Unknown subcommand: ${subcommand}`,
    flags: EPHEMERAL,
  });
}

export async function handleDailyButton(
  interaction: ButtonInteraction,
  reminderEngine: ReminderEngine,
) {
  const [, ownerId, action] = interaction.customId.split('|');
  if (ownerId !== interaction.user.id) {
    return interaction.reply({ content: 'This button is not for you.', flags: EPHEMERAL });
  }

  const user = storage.getUser(ownerId);
  if (!hasLinkedCalendar(user)) {
    return interaction.reply({ content: NOT_LINKED_MSG, flags: EPHEMERAL });
  }

  if (action === 'toggle') {
    user.dailyDigestEnabled = !user.dailyDigestEnabled;
    user.updatedAt = new Date().toISOString();
    storage.saveUser(user);
    return interaction.update(renderDailyStatus(ownerId));
  }

  if (action === 'test') {
    await interaction.deferUpdate();
    const sent = await reminderEngine.sendDailyDigest(ownerId, true);
    return interaction.followUp({
      content: sent
        ? '📬 **Test daily briefing sent to your DMs!** Check your direct messages from this bot.'
        : DM_FAILED_MSG,
      flags: EPHEMERAL,
    });
  }
}
