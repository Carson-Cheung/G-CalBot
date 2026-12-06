import {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  SlashCommandBuilder,
} from 'discord.js';
import { CALENDAR_COLORS } from '../../calendarColors';
import { ReminderEngine } from '../../calendar/reminderEngine';
import { getCalendarChoices } from '../autocomplete';
import { COMMAND_CONTEXTS, COMMAND_NAMES, INTEGRATION_TYPES } from '../const';
import { EPHEMERAL } from '../helpers';
import { handleColor, handleTop } from './calendar/handlers/color';
import { handleList } from './calendar/handlers/list';
import { handleUnlink } from './calendar/handlers/unlink';

export const calendarsCommand = {
  data: new SlashCommandBuilder()
    .setName(COMMAND_NAMES.CALENDARS)
    .setDescription('Manage your connected Google Calendars')
    .setIntegrationTypes(INTEGRATION_TYPES)
    .setContexts(COMMAND_CONTEXTS)
    .addSubcommand((sub) =>
      sub.setName('list').setDescription('View all of your connected Google Calendars'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('unlink')
        .setDescription('Unlink a specific calendar or all calendars')
        .addStringOption((opt) =>
          opt
            .setName('calendar')
            .setMaxLength(100)
            .setDescription('Calendar name/ID to remove (leave blank to unlink all)')
            .setAutocomplete(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('colour')
        .setDescription('Set the colour a calendar shows in on your schedule and reminders')
        .addStringOption((opt) =>
          opt
            .setName('calendar')
            .setMaxLength(100)
            .setDescription('Calendar name or ID (see /calendars list)')
            .setAutocomplete(true)
            .setRequired(true),
        )
        .addStringOption((opt) =>
          opt
            .setName('colour')
            .setDescription('A Google Calendar colour')
            .addChoices(
              ...CALENDAR_COLORS.map((c) => ({ name: `${c.emoji} ${c.name}`, value: c.key })),
            )
            .setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('top')
        .setDescription('Show a calendar first in your schedule and in /calendars list')
        .addStringOption((opt) =>
          opt
            .setName('calendar')
            .setMaxLength(100)
            .setDescription('Calendar name or ID (see /calendars list)')
            .setAutocomplete(true)
            .setRequired(true),
        ),
    ),
  execute: async (interaction: ChatInputCommandInteraction, reminderEngine: ReminderEngine) => {
    const subcommand = interaction.options.getSubcommand();
    switch (subcommand) {
      case 'list':
        return handleList(interaction);
      case 'unlink':
        return handleUnlink(interaction, reminderEngine);
      case 'colour':
        return handleColor(interaction, reminderEngine);
      case 'top':
        return handleTop(interaction, reminderEngine);
      default:
        return interaction.reply({
          content: `Unknown subcommand: ${subcommand}`,
          flags: EPHEMERAL,
        });
    }
  },
  autocomplete: (interaction: AutocompleteInteraction) =>
    interaction.respond(getCalendarChoices(interaction.user.id, interaction.options.getFocused())),
};
