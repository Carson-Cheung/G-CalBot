import {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  RESTPostAPIApplicationCommandsJSONBody,
} from 'discord.js';
import { ReminderEngine } from '../../calendar/reminderEngine';
import { COMMAND_CONTEXTS, COMMAND_NAMES, INTEGRATION_TYPES } from '../const';
import { calendarsCommand } from './calendars';
import { helpCommand } from './commandsList';
import { dailyCommand } from './daily';
import { dashboardCommand } from './dashboard';
import { guideCommand } from './guide';
import { linkCommand } from './link';
import { settingsCommand } from './settings';
import { shareCommand } from './share';
import { viewCommand } from './view';

export interface BotCommand {
  data: { name: string; toJSON(): RESTPostAPIApplicationCommandsJSONBody };
  execute?: (
    interaction: ChatInputCommandInteraction,
    reminderEngine: ReminderEngine,
  ) => Promise<unknown>;
  autocomplete?: (interaction: AutocompleteInteraction) => Promise<unknown>;
}

const PRIMARY_ENTRY_POINT = 4;
const ENTRY_POINT_HANDLER_DISCORD = 2;

// Required by Discord when Activities are enabled; Discord launches the activity itself.
const entryPointCommand: BotCommand = {
  data: {
    name: COMMAND_NAMES.LAUNCH,
    toJSON: () =>
      ({
        name: COMMAND_NAMES.LAUNCH,
        description: 'Launch an activity',
        type: PRIMARY_ENTRY_POINT,
        handler: ENTRY_POINT_HANDLER_DISCORD,
        integration_types: INTEGRATION_TYPES,
        contexts: COMMAND_CONTEXTS,
      }) as RESTPostAPIApplicationCommandsJSONBody,
  },
};

export const allCommands: BotCommand[] = [
  viewCommand,
  shareCommand,
  linkCommand,
  guideCommand,
  calendarsCommand,
  dailyCommand,
  settingsCommand,
  dashboardCommand,
  helpCommand,
  entryPointCommand,
];

export const commandsMap = new Map<string, BotCommand>(
  allCommands
    .filter((cmd) => typeof cmd.execute === 'function')
    .map((cmd) => [cmd.data.name, cmd]),
);
