import type { Animal, Sticker } from '../stats/cards'

/** Pictures made of squares: each letter is one, and says its color. A dot stays empty. */
export type Art = string[]
/** Only the left half is written down, up to the middle column. */
const mirrored = (rows: Art): Art => rows.map(row => row + [...row].slice(0, -1).reverse().join(''))
const times = (count: number, row: string): Art => Array.from({ length: count }, () => row)

export const SHOE: Art = [
  '...kkk..................',
  '..kgggk...kkk...........',
  '..kgaaak.kaaak..........',
  '..kgaaaakaawaak.........',
  '..kgaaaaaaaawaak........',
  '..kaaaaaaaawaawak.......',
  '..kaaaaaaaaawaawakk.....',
  '..kaaagaagaaaaaaaaakkk..',
  '..kaaaagaagaaaaaaaaaaak.',
  '..kaaaaagaagaaaaaaawwwwk',
  '..kaaaaaagaagaaaaawwwwwk',
  '.kwwwwwwwwwwwwwwwwwwwwwk',
  '.kwwwwwwwwwwwwwwwwwwwwwk',
  '..kkkkkkkkkkkkkkkkkkkkk.',
]

export const CAMERA: Art = [
  '..ggg....kkkkkkk.......',
  '..kkk...kkwwwwwkk......',
  'kkkkkkkkkkwwwwwkkkkkkkk',
  'kkkkkkkkkkkkkkkkkkkkgkk',
  'kkkkkkkkkkkkkkkkkkkkkkk',
  'aaaaaaaawwwwwwwaaaaaaaa',
  'aaaaaaawwbbbbbwwaaaaaaa',
  'aaaaaawwbhhbbbbwwaaaaaa',
  'aaaaaawbbhhbbbbbwaaaaaa',
  'aaaaaawbbbbbbbbbwaaaaaa',
  'aaaaaawbbbbbbbbbwaaaaaa',
  'aaaaaawwbbbbbbbwwaaaaaa',
  'aaaaaaawwbbbbbwwaaaaaaa',
  'kkkkkkkkwwwwwwwkkkkkkkk',
  'kkkkkkkkkkkkkkkkkkkkkkk',
  '.kkkkkkkkkkkkkkkkkkkkk.',
]

export const FACES: Record<Animal, Art> = {
  goat: mirrored([
    '.hh......', '.hhh.....', '..hhh....', '..hhh.ccc', '...hhcccc', '...hccccc', 'iiccccccc', '.iicccccc', '...ceeccc', '...cewccc',
    '...ceeccc', '...cccwww', '...ccwwww', '....cwwnn', '....cwwwn', '....cwdww', '.....cwdd', '......www', '.......bb', '........b',
  ]),
  bird: mirrored([
    '.......g', '......gg', '...ccccc', '..cccccc', '.ccccccc', '.cwwwccc', '.cweewcc', '.cweewgg', '.ccwwggg', '.ccccggg', '.cccccgg', '..cccccg', '...ccccc',
  ]),
  dog: mirrored([
    '..cccccc', '.ccccccc', 'oocccccc', 'oocccccc', 'ooceeccc', 'ooceeccc', 'oocccwww', 'oo.cwwdd', '...cwwwd', '...cwwdw', '....wwtt', '.....wtt', '......tt',
  ]),
  cat: mirrored([
    'c.......', 'cc......', 'cic.....', 'ciiccccc', 'cccccccc', 'cccccccc', 'ccceeccc', 'ccceeccc', 'cccccccn', 'ccccwwwn', 'cccwwwww', '.ccwwwdw', '..cccccc',
  ]),
}

export const STICKERS: Record<Sticker, Art> = {
  tent: ['....k...', '...kkk..', '...kwk..', '..kkwkk.', '..kwwwk.', '.kkwwwkk'],
  shoe: ['.kk.....', '.kak....', '.kaakk..', '.kaaaakk', 'kwwwwwwk', '.kkkkkk.'],
  camera: ['..kk....', 'kkkkkkkk', 'kkkwwkkk', 'kkwbbwkk', 'kkwbbwkk', 'kkkwwkkk', 'kkkkkkkk'],
}

/** The heights of a mountain, column by column, and the way up to its top. */
export const MOUNTAIN = [2, 3, 5, 6, 8, 9, 11, 13, 15, 16, 18, 20, 21, 19, 17, 16, 14, 14, 12, 10, 9, 7, 5, 3]
export const WAY_UP = [3, 4, 5, 6, 7, 8, 9, 10, 9, 8, 9, 10, 11, 12, 11, 10, 11, 12, 12, 12, 12]

const BAR = '#########'
const LEFT = '###......'
const RIGHT = '......###'
const BOTH = '###...###'
/** Two digits stand next to each other, and two below them. */
const WIDE = 9
const HIGH = 13
const GAP = 2
export const YEAR_COLUMNS = 2 * WIDE + GAP
const DIGITS: Art[] = [
  [...times(3, BAR), ...times(7, BOTH), ...times(3, BAR)],
  ['..#####..', '.######..', '#######..', '#######..', ...times(6, '..#####..'), ...times(3, BAR)],
  [...times(3, BAR), RIGHT, RIGHT, ...times(3, BAR), LEFT, LEFT, ...times(3, BAR)],
  [...times(3, BAR), RIGHT, RIGHT, ...times(3, BAR), RIGHT, RIGHT, ...times(3, BAR)],
  [...times(5, '###..####'), ...times(3, BAR), ...times(5, '.....####')],
  [...times(3, BAR), LEFT, LEFT, ...times(3, BAR), RIGHT, RIGHT, ...times(3, BAR)],
  [...times(3, BAR), LEFT, LEFT, ...times(3, BAR), BOTH, BOTH, ...times(3, BAR)],
  [...times(3, BAR), '###.#####', ...times(3, '....#####'), ...times(3, '...#####.'), ...times(3, '..#####..')],
  [...times(3, BAR), BOTH, BOTH, BAR, '.#######.', BAR, BOTH, BOTH, ...times(3, BAR)],
  [...times(3, BAR), BOTH, BOTH, ...times(3, BAR), RIGHT, RIGHT, ...times(3, BAR)],
]

export interface Cell { x: number; y: number }

/**
 * A year written with exactly as many squares as it has days, in the order of its days. Its digits lose as many of their corners
 * as they have squares too many. Where they have too few, they lose the outer ones all the same, and the days that are left
 * make a line below them.
 */
export function yearCells(year: string, days: number): Cell[] {
  const cells = [...year].flatMap((digit, i) => DIGITS[Number(digit)]!.flatMap((row, y) => [...row].flatMap((mark, x) => {
    if (mark === '.') return []
    const has = (dx: number, dy: number) => (DIGITS[Number(digit)]![y + dy]?.[x + dx] === '#' ? 1 : 0)
    const [beside, above] = [has(-1, 0) + has(1, 0), has(0, -1) + has(0, 1)]
    const isOuter = (x === 0 || x === WIDE - 1) && (y === 0 || y === HIGH - 1)
    // First the upper corners of all digits, then the lower ones. When that isn't enough, those where a digit turns in its middle.
    const inner = y === 5 || y === 7 ? 4 : 5
    const corner = beside === 1 && above === 1 ? (isOuter ? (y ? 2 : 0) + (x ? 1 : 0) : inner) : undefined
    return [{ x: x + (i % 2) * (WIDE + GAP), y: y + Math.floor(i / 2) * (HIGH + 1), corner }]
  })))
  const corners = cells.filter(c => c.corner !== undefined).sort((a, b) => a.corner! - b.corner!)
  const outer = corners.filter(c => c.corner! < 4).length
  const cut = new Set(corners.slice(0, cells.length >= days ? cells.length - days : outer))
  const kept = cells.filter(c => !cut.has(c))
  const below = 2 * HIGH + 2
  return [
    ...kept,
    ...Array.from({ length: Math.max(0, days - kept.length) }, (_, i) => ({ x: i % YEAR_COLUMNS, y: below + Math.floor(i / YEAR_COLUMNS) })),
  ].map(({ x, y }) => ({ x, y }))
}
