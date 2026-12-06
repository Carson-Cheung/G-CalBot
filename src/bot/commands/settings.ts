import { AutocompleteInteraction, SlashCommandBuilder } from 'discord.js';
import { getReminderLeadChoices, getTimezoneChoices } from '../autocomplete';
import { COMMAND_CONTEXTS, COMMAND_NAMES, INTEGRATION_TYPES } from '../const';
import { handleSettings } from './calendar/handlers/settings';

export const settingsCommand = {
  data: new SlashCommandBuilder()
    .setName(COMMAND_NAMES.SETTINGS)
    .setDescription('Configure reminders, timezone, tests and privacy')
    .setIntegrationTypes(INTEGRATION_TYPES)
    .setContexts(COMMAND_CONTEXTS)
    .addSubcommand((sub) =>
      sub.setName('view').setDescription('View your current reminder, timezone and daily settings'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('reminder')
        .setDescription('Set how long before each event your reminder DM arrives')
        .addStringOption((opt) =>
          opt
            .setName('before')
            .setMaxLength(20)
            .setDescription('e.g. 0, 10m, 45m, 2h, 1h30m, 1d (up to 7d)')
            .setAutocomplete(true)
            .setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('timezone')
        .setDescription('Set your timezone for reminders, /daily, /view and /share')
        .addStringOption((opt) =>
          opt
            .setName('zone')
            .setMaxLength(64)
            .setDescription('IANA timezone name (e.g. America/Toronto, Europe/London, UTC)')
            .setAutocomplete(true)
            .setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('test')
        .setDescription('Send an immediate test reminder DM to your account'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('deletedata')
        .setDescription('Permanently delete everything this bot stores about you'),
    ),
  execute: handleSettings,
  autocomplete: (interaction: AutocompleteInteraction) => {
    const focused = interaction.options.getFocused(true);
    if (focused.name === 'before') {
      return interaction.respond(getReminderLeadChoices(focused.value));
    }
    if (focused.name === 'zone') {
      return interaction.respond(getTimezoneChoices(focused.value));
    }
    return interaction.respond([]);
  },
};
