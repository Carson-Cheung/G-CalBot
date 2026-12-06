import { SlashCommandBuilder } from 'discord.js';
import { COMMAND_CONTEXTS, COMMAND_NAMES, INTEGRATION_TYPES } from '../const';
import { handleGuide } from './calendar/handlers/guide';

export const guideCommand = {
  data: new SlashCommandBuilder()
    .setName(COMMAND_NAMES.GUIDE)
    .setDescription('Step-by-step guide to finding your Google Calendar secret iCal link')
    .setIntegrationTypes(INTEGRATION_TYPES)
    .setContexts(COMMAND_CONTEXTS),
  execute: handleGuide,
};
