import { SlashCommandBuilder } from 'discord.js';
import { COMMAND_CONTEXTS, COMMAND_NAMES, INTEGRATION_TYPES } from '../const';
import { handleView } from './calendar/handlers/view';

export const viewCommand = {
  data: new SlashCommandBuilder()
    .setName(COMMAND_NAMES.VIEW)
    .setDescription('Browse your upcoming calendar events for the next 7 days')
    .setIntegrationTypes(INTEGRATION_TYPES)
    .setContexts(COMMAND_CONTEXTS),
  execute: handleView,
};
