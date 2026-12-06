import { AutocompleteInteraction, SlashCommandBuilder } from 'discord.js';
import { getShareUntilChoices } from '../autocomplete';
import { COMMAND_CONTEXTS, COMMAND_NAMES, INTEGRATION_TYPES } from '../const';
import { handleShare } from './calendar/handlers/share';

export const shareCommand = {
  data: new SlashCommandBuilder()
    .setName(COMMAND_NAMES.SHARE)
    .setDescription('Post your schedule publicly in this channel for others to see')
    .setIntegrationTypes(INTEGRATION_TYPES)
    .setContexts(COMMAND_CONTEXTS)
    .addStringOption((opt) =>
      opt
        .setName('until')
        .setMaxLength(10)
        .setDescription('e.g. tdy, tmr, 3d, week, 2w')
        .setAutocomplete(true)
        .setRequired(false),
    ),
  execute: handleShare,
  autocomplete: (interaction: AutocompleteInteraction) =>
    interaction.respond(getShareUntilChoices(interaction.options.getFocused())),
};
