import {
  ButtonBuilder,
  ButtonStyle,
  ChatInputCommandInteraction,
  EmbedBuilder,
  SlashCommandBuilder,
} from 'discord.js';
import {
  COMMAND_CONTEXTS,
  COMMAND_NAMES,
  EMBED_COLORS,
  GOOGLE_CALENDAR_URL,
  INTEGRATION_TYPES,
} from '../const';
import { EPHEMERAL, legalButtons } from '../helpers';
import { PagerPayload, PagerState, buildPager, clampPage } from '../pager';

export const COMMANDS_PAGER_KIND = 'c';

interface CommandInfo {
  usage: string;
  description: string;
  example?: string;
}

interface CommandCategory {
  title: string;
  emoji: string;
  summary: string;
  commands: CommandInfo[];
}

const CATEGORIES: CommandCategory[] = [
  {
    title: 'Getting started',
    emoji: '🚀',
    summary: 'Connect and manage your calendars',
    commands: [
      {
        usage: '/guide',
        description: 'Step-by-step walkthrough for finding your secret iCal link',
      },
      {
        usage: '/link <url> [name]',
        description: 'Connect a Google Calendar or any .ics feed (up to 10)',
        example: '/link url:<secret link> name:Work',
      },
      {
        usage: '/calendars list',
        description: 'See every calendar you have connected',
      },
      {
        usage: '/calendars unlink [calendar]',
        description: 'Remove one calendar by name, or all of them',
      },
      {
        usage: '/calendars colour <calendar> <colour>',
        description:
          "Pick a Google Calendar colour for a calendar. It shows as that calendar's bar in your schedule, shares, reminders and the dashboard",
        example: '/calendars colour calendar:Work colour:Tomato',
      },
      {
        usage: '/calendars top <calendar>',
        description: "Show a calendar's group first in your schedule and in /calendars list",
        example: '/calendars top calendar:School',
      },
    ],
  },
  {
    title: 'Your schedule',
    emoji: '📅',
    summary: 'View and share upcoming events',
    commands: [
      {
        usage: '/view',
        description:
          'Browse your next 7 days, one day per page, with one coloured card per calendar (only you can see it)',
      },
      {
        usage: '/share [until]',
        description:
          'Post your schedule in the channel for everyone to see, with each calendar in its own colour',
        example: '/share until:tmr   (tdy, tmr, 3d, week, 2w)',
      },
    ],
  },
  {
    title: 'Reminders & daily briefing',
    emoji: '🔔',
    summary: 'Control when DMs and morning briefings arrive',
    commands: [
      {
        usage: '/daily status',
        description: 'View your daily morning briefing settings with quick toggle and test buttons',
      },
      {
        usage: '/daily time <time>',
        description: 'Set the 24-hour time for your daily morning briefing',
        example: '/daily time time:08:30',
      },
      {
        usage: '/daily toggle <enabled>',
        description: 'Turn your daily morning briefing on or off',
        example: '/daily toggle enabled:True',
      },
      {
        usage: '/daily test',
        description: "Send today's daily briefing to your DMs right now",
      },
      {
        usage: '/settings view',
        description: 'See your reminder lead time, timezone and daily briefing summary',
      },
      {
        usage: '/settings reminder <before>',
        description: 'Set how long before each event your reminder arrives (up to 7 days)',
        example: '/settings reminder before:1h30m   (0, 45m, 2h, 1d)',
      },
      {
        usage: '/settings timezone <zone>',
        description: 'Set your timezone for reminders, /daily, /view and /share',
        example: '/settings timezone zone:America/Toronto',
      },
      {
        usage: '/settings test',
        description: 'Send yourself a test reminder to check your DMs work',
      },
    ],
  },
  {
    title: 'Dashboard, privacy & help',
    emoji: '🧭',
    summary: 'The dashboard, your data and this list',
    commands: [
      {
        usage: '/dashboard',
        description: 'Open the dashboard Activity inside Discord',
      },
      {
        usage: '/settings deletedata',
        description: 'Permanently delete everything the bot stores about you',
      },
      {
        usage: '/help',
        description: 'Show this list',
      },
    ],
  },
];

function formatCommand(cmd: CommandInfo): string {
  const details = [cmd.description, cmd.example ? `e.g. \`${cmd.example}\`` : null]
    .filter((line): line is string => Boolean(line))
    .map((line, i, all) => `${i === all.length - 1 ? '╰' : '├'} ${line}`);
  return [`**\`${cmd.usage}\`**`, ...details].join('\n');
}

export function renderCommandsPage(state: PagerState): PagerPayload {
  const index = clampPage(state.page, CATEGORIES.length);
  const category = CATEGORIES[index]!;

  const embed = new EmbedBuilder()
    .setColor(EMBED_COLORS.DISCORD_BLURPLE)
    .setAuthor({ name: '📜 G-CalBot commands' })
    .setTitle(`${category.emoji} ${category.title}`)
    .setDescription(category.commands.map(formatCommand).join('\n\n'));

  return buildPager(embed, { ...state, page: index, filter: String(index) }, CATEGORIES.length, {
    select: {
      placeholder: 'Jump to a category',
      options: CATEGORIES.map((c, i) => ({
        value: String(i),
        label: c.title,
        description: c.summary,
        emoji: c.emoji,
      })),
    },
    extraButtons: [
      new ButtonBuilder()
        .setLabel('Open Google Calendar')
        .setStyle(ButtonStyle.Link)
        .setURL(GOOGLE_CALENDAR_URL)
        .setEmoji('📅'),
      ...legalButtons(),
    ],
  });
}

async function executeHelp(interaction: ChatInputCommandInteraction) {
  const page = renderCommandsPage({
    kind: COMMANDS_PAGER_KIND,
    ownerId: interaction.user.id,
    page: 0,
    filter: '0',
    extra: '',
  });
  return interaction.reply({ ...page, flags: EPHEMERAL });
}

export const helpCommand = {
  data: new SlashCommandBuilder()
    .setName(COMMAND_NAMES.HELP)
    .setDescription('List every command this bot has')
    .setIntegrationTypes(INTEGRATION_TYPES)
    .setContexts(COMMAND_CONTEXTS),
  execute: executeHelp,
};
