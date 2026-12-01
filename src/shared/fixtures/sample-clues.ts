import type { Clue } from '../clue';

/**
 * FAKE clues for CI, tests and local preview (CLUE_MODE=fake).
 * Written by us, NOT real Reddit posts. The UI labels them "Sample clue".
 * Never use these in the demo post, a screenshot or a claim.
 */
const raw: Array<[sub: string, title: string, body: string | null]> = [
  [
    'Plumbing',
    'Landlord says the banging pipes every morning are normal. Are they?',
    null,
  ],
  [
    'Breadit',
    'Third loaf this week and the crumb is still gummy in the middle',
    'Hydration 72%, baked 40 min at 230C.',
  ],
  [
    'nba',
    'That fourth quarter comeback last night was the best game of the season so far',
    null,
  ],
  [
    'houseplants',
    'My monstera has started crying from the leaf tips, is it overwatered?',
    null,
  ],
  [
    'buildapc',
    'First build booted on the first try, but the RAM shows half speed',
    'Do I need to turn something on in the BIOS?',
  ],
  [
    'solotravel',
    'Two weeks alone in Japan next spring with no plan. Talk me out of it',
    null,
  ],
  [
    'personalfinance',
    'Got my first raise and want to stop wasting it. Where do I start?',
    null,
  ],
  [
    'birding',
    'Small brown bird with a striped head at my feeder every morning',
    'Northern Europe, about sparrow size.',
  ],
  ['lego', 'Finally finished the castle my dad and I started in 1998', null],
  [
    'formula1',
    'That pit stop strategy call cost them the race, change my mind',
    null,
  ],
  [
    'space',
    'Caught the station passing over with just my phone and a tripod',
    null,
  ],
  [
    'knitting',
    'My first sweater has one sleeve noticeably longer than the other',
    null,
  ],
  [
    'MechanicAdvice',
    'Grinding noise only when turning left at low speed',
    '2012 hatchback, 140k km.',
  ],
  [
    'anime',
    'Started a 2000s series on a friend’s advice and now I can’t sleep',
    null,
  ],
  [
    'Coffee',
    'Is a hand grinder really worth it over pre-ground for a moka pot?',
    null,
  ],
];

export const SAMPLE_CLUES: Clue[] = raw.map(([sub, title, body], i) => ({
  id: `fake-${i}`,
  sub,
  title,
  body,
  permalink: null,
  mode: 'fake',
}));
