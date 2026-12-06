import { SlashCommandBuilder } from 'discord.js';
import { COMMAND_CONTEXTS, COMMAND_NAMES, INTEGRATION_TYPES } from '../const';
import { handleLink } from './calendar/handlers/link';

export const linkCommand = {
  data: new SlashCommandBuilder()
    .setName(COMMAND_NAMES.LINK)
    .setDescription('Privately link a Google Calendar secret iCal URL')
    .setIntegrationTypes(INTEGRATION_TYPES)
    .setContexts(COMMAND_CONTEXTS)
    .addStringOption((opt) =>
      opt
        .setName('url')
        .setDescription('The Secret address in iCal format from Google Calendar settings')
        .setMaxLength(2000)
        .setRequired(true),
    )
    .addStringOption((opt) =>
      opt
        .setName('name')
        .setMaxLength(100)
        .setDescription('Optional name for this calendar (e.g. Work, School, Family)'),
    ),
  execute: handleLink,
};
