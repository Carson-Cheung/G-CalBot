import {
  Client,
  Partials,
  ActivityType,
  Events,
  GatewayIntentBits,
  ChatInputCommandInteraction,
} from 'discord.js';
import { commandsMap } from './commands';
import { storage } from '../db/storage';
import { ReminderEngine } from '../calendar/reminderEngine';
import { deployCommands } from './deploy-commands';
import { activityLogger, censorUsername } from '../utils/activityLogger';
import { EPHEMERAL, replyError } from './helpers';
import { isPagerId } from './pager';
import { handlePagerInteraction } from './pagerRoutes';
import {
  DELETE_DATA_PREFIX,
  handleDeleteDataButton,
} from './commands/calendar/handlers/deleteData';
import {
  DAILY_BUTTON_PREFIX,
  handleDailyButton,
} from './commands/calendar/handlers/daily';

function describeCommand(interaction: ChatInputCommandInteraction): string {
  const parts = [
    interaction.commandName,
    interaction.options.getSubcommandGroup(false),
    interaction.options.getSubcommand(false),
  ].filter(Boolean);
  const context = interaction.guildId ? 'guild' : 'DM';
  return `/${parts.join(' ')} (${context})`;
}

export function formatBotActivity(userCount: number): string {
  return `/help | 📅 ${userCount} ${userCount === 1 ? 'user' : 'users'}`;
}

export function createBot() {
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.DirectMessages],
    partials: [Partials.Channel, Partials.Message],
  });

  const reminderEngine = new ReminderEngine(client);
  let unsubscribeUserCount: (() => void) | null = null;
  let destroyed = false;

  const updatePresence = (count: number) => {
    if (!client.isReady()) return;
    client.user?.setActivity(formatBotActivity(count), {
      type: ActivityType.Watching,
    });
  };

  const originalDestroy = client.destroy.bind(client);
  client.destroy = async () => {
    destroyed = true;
    unsubscribeUserCount?.();
    unsubscribeUserCount = null;
    return originalDestroy();
  };

  client.on(Events.Error, (err) => console.error('Discord client error:', err));
  client.on(Events.ShardError, (err) => console.error('Discord shard error:', err));
  client.on(Events.ShardDisconnect, (event, id) =>
    console.warn(`Discord shard ${id} disconnected (code ${event.code})`),
  );
  client.on(Events.ShardResume, (id, replayed) =>
    console.log(`✅ Discord shard ${id} reconnected (replayed ${replayed} events)`),
  );
  client.rest.on('rateLimited', (info) =>
    console.warn(`Discord REST rate limited: ${info.method} ${info.route}, retry in ${info.timeToReset}ms`),
  );
  client.on(Events.Debug, (msg) => {
    if (/gateway|shard|identify|session|heartbeat/i.test(msg) && !/Heartbeat acknowledged/i.test(msg)) {
      console.log(`[discord] ${msg.replace(/Token: \S+/g, 'Token: [redacted]')}`);
    }
  });

  client.once(Events.ClientReady, async () => {
    const botTag = client.user?.tag || 'G-CalBot#2765';
    console.log(`🤖 Discord bot logged in as ${botTag}!`);
    activityLogger.log('system', '🤖', `Discord bot logged in as ${botTag}!`);
    updatePresence(storage.getUserCount());
    if (!destroyed && !unsubscribeUserCount) {
      unsubscribeUserCount = storage.onUserCountChange(updatePresence);
    }
    reminderEngine.start();

    await deployCommands();
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (interaction.isAutocomplete()) {
      const command = commandsMap.get(interaction.commandName);
      if (!command?.autocomplete) return;
      try {
        await command.autocomplete(interaction);
      } catch (err) {
        console.error('Error handling autocomplete:', err);
        if (!interaction.responded) {
          await interaction.respond([]).catch(() => {});
        }
      }
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(DELETE_DATA_PREFIX)) {
      try {
        await handleDeleteDataButton(interaction, reminderEngine);
      } catch (err) {
        console.error('Error handling data deletion:', err);
        const notice = {
          content: '❌ Something went wrong. Please run `/settings deletedata` again.',
          flags: EPHEMERAL,
        } as const;
        const answered = interaction.replied || interaction.deferred;
        await (answered ? interaction.followUp(notice) : interaction.reply(notice)).catch(() => {});
      }
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(DAILY_BUTTON_PREFIX)) {
      try {
        await handleDailyButton(interaction, reminderEngine);
      } catch (err) {
        console.error('Error handling daily briefing button:', err);
        const notice = {
          content: '❌ Something went wrong. Please run `/daily status` again.',
          flags: EPHEMERAL,
        } as const;
        const answered = interaction.replied || interaction.deferred;
        await (answered ? interaction.followUp(notice) : interaction.reply(notice)).catch(() => {});
      }
      return;
    }

    if (interaction.isButton() || interaction.isStringSelectMenu()) {
      if (!isPagerId(interaction.customId)) return;
      try {
        await handlePagerInteraction(interaction, reminderEngine);
      } catch (err) {
        console.error('Error handling page navigation:', err);
      }
      return;
    }

    if (!interaction.isChatInputCommand()) return;

    const description = describeCommand(interaction);
    const command = commandsMap.get(interaction.commandName);

    if (!command?.execute) {
      console.warn(`Unrecognized command received: ${interaction.commandName}`);
      activityLogger.log('warn', '⚠️', `Unrecognized command received: ${description}`);
      await replyError(interaction, 'That command is no longer available. Run `/help` to see the current list.');
      return;
    }

    try {
      const userMention = censorUsername(
        interaction.user.globalName || interaction.user.username,
      );
      activityLogger.log(
        'command',
        '⚡',
        `Executed slash command by ${userMention}: ${description}`,
      );
      await command.execute(interaction, reminderEngine);
    } catch (err) {
      console.error('Error handling slash command:', err);
      activityLogger.log('warn', '⚠️', `Error executing slash command: ${description}`);
      await replyError(
        interaction,
        'An error occurred while executing this command.',
      );
    }
  });

  return { client, reminderEngine };
}

export default createBot;
