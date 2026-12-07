/**
 * Hide giveaways in a clue: the subreddit's own name and community acronyms.
 * Lesson from earlier games: names alone are not enough.
 */
export const ACRONYMS = [
  'AITA',
  'WIBTA',
  'TIL',
  'LPT',
  'ELI5',
  'TIFU',
  'IAMA',
  'AMA',
  'YSK',
  'CMV',
  'DAE',
  'MRW',
  'NTA',
  'YTA',
  'ESH',
  'NAH',
  'PSA',
];

/**
 * Other names a sub goes by in titles. CamelCase names are split
 * automatically (StardewValley -> "Stardew Valley"); this list covers the rest.
 */
export const SUB_ALIASES: Record<string, string[]> = {
  formula1: ['F1', 'Formula 1', 'Formula One'],
  Eldenring: ['Elden Ring'],
  leagueoflegends: ['League of Legends', 'LoL'],
  marvelstudios: ['Marvel Studios', 'MCU'],
  xboxone: ['Xbox One', 'Xbox'],
  pokemon: ['Pokémon'],
  PS5: ['PlayStation 5', 'PlayStation'],
  NintendoSwitch: ['Switch 2'],
  Showerthoughts: ['shower thoughts', 'shower thought'],
  solotravel: ['solo travel', 'solo trip'],
  MealPrepSunday: ['meal prep'],
  malelivingspace: ['male living space'],
  hiphopheads: ['hip hop', 'hip-hop'],
  askscience: ['ask science'],
  dataisbeautiful: ['data is beautiful'],
  Damnthatsinteresting: ["damn that's interesting", 'damn thats interesting'],
  interestingasfuck: ['interesting as fuck'],
  nottheonion: ['not the onion', 'the onion'],
  buildapc: ['build a pc', 'PC build'],
  explainlikeimfive: ["explain like I'm five", 'explain like im five'],
  todayilearned: ['today I learned'],
  rarepuppers: ['rare pupper', 'rare puppers'],
  '3Dprinting': ['3D printing', '3D printed', '3D printer', '3D print'],
  techsupport: ['tech support'],
  AskHistorians: ['historians'],
  WritingPrompts: ['writing prompt', '[WP]'],
  StarWars: ['Star Wars'],
  JapanTravel: ['Japan trip'],
  AskReddit: ['of Reddit'],
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "StardewValley" -> "Stardew Valley"; undefined when the name has no humps. */
const splitCamel = (sub: string): string | undefined => {
  const words = sub.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  return words === sub ? undefined : words;
};

/** Every way the sub may be named in a title, longest first. */
export const subNames = (sub: string): string[] => {
  const names = [sub, splitCamel(sub), ...(SUB_ALIASES[sub] ?? [])].filter(
    (n): n is string => !!n,
  );
  return [...new Set(names)].sort((a, b) => b.length - a.length);
};

/** Flair-like tags at the start of a title: "[OT]", "[Serious]". */
const LEADING_TAGS = /^(\s*\[[^\]]{1,30}\]\s*)+/;

/** Markdown that reads as noise in a clue: headings, emphasis, links. */
export const stripMarkdown = (s: string): string =>
  s
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(\*\*|~~)(\S[^\n]*?)\1/g, '$2')
    .replace(/(^|\s)__([^_\s][^_\n]*?)__(?=\s|[,!?]|\.(?:\s|$)|$)/g, '$1$2')
    .replace(/(^|\s)\*([^*\s][^*\n]*)\*(?=\s|[.,!?]|$)/g, '$1$2')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export const redact = (text: string, sub: string): string => {
  const patterns = [
    `r/${escape(sub)}`,
    `/r/${escape(sub)}`,
    ...subNames(sub).map((n) => escape(n).replace(/ /g, '[\\s-]?')),
    ...ACRONYMS,
  ];
  let out = text.replace(LEADING_TAGS, '');
  for (const p of patterns) {
    out = out.replace(new RegExp(`(?<![\\w/])${p}(?!\\w)`, 'gi'), '…');
  }
  return out
    .replace(/(…\s*){2,}/g, '… ')
    .replace(/^\s*…\s*(:|\s[-–—])\s*/, '')
    .trim();
};

export const truncate = (s: string, max: number): string =>
  s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
