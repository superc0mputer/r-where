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

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const redact = (text: string, sub: string): string => {
  const patterns = [
    `r/${escape(sub)}`,
    `/r/${escape(sub)}`,
    escape(sub),
    ...ACRONYMS,
  ];
  let out = text;
  for (const p of patterns) {
    out = out.replace(new RegExp(`(?<![\\w/])${p}(?!\\w)`, 'gi'), '…');
  }
  return out.replace(/(…\s*){2,}/g, '… ').trim();
};

export const truncate = (s: string, max: number): string =>
  s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
