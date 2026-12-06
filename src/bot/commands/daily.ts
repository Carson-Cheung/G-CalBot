import { AutocompleteInteraction, SlashCommandBuilder } from 'discord.js';
import { getDailyTimeChoices } from '../autocomplete';
import { COMMAND_CONTEXTS, COMMAND_NAMES, INTEGRATION_TYPES } from '../const';
import { handleDaily } from './calendar/handlers/daily';

export const dailyCommand = {
  data: new SlashCommandBuilder()
    .setName(COMMAND_NAMES.DAILY)
    .setDescription('Configure your daily morning schedule briefing')
    .setIntegrationTypes(INTEGRATION_TYPES)
    .setContexts(COMMAND_CONTEXTS)
    .addSubcommand((sub) =>
      sub.setName('status').setDescription('View and manage your daily morning briefing settings'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('time')
        .setDescription('Set the 24-hour time to receive your daily briefing')
        .addStringOption((opt) =>
          opt
            .setName('time')
            .setMaxLength(5)
            .setDescription('24-hour time (e.g. 08:30)')
            .setAutocomplete(true)
            .setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('toggle')
        .setDescription('Turn your daily morning briefing on or off')
        .addBooleanOption((opt) =>
          opt
            .setName('enabled')
            .setDescription('Enable or disable the daily briefing')
            .setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('test')
        .setDescription("Send today's daily briefing to your DMs right now to test"),
    ),
  execute: handleDaily,
  autocomplete: (interaction: AutocompleteInteraction) =>
    interaction.respond(getDailyTimeChoices(interaction.options.getFocused())),
};
