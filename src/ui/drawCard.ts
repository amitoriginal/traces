import type { FeatureCollection } from 'geojson'
import { fitMap, landCells } from '../map/landGrid'
import type { Animal, CardPlace, DayLook, RecapCard, Sticker } from '../stats/cards'
import { CAMERA, FACES, MOUNTAIN, SHOE, STICKERS, WAY_UP, YEAR_COLUMNS, yearCells, type Art } from './cardArt'

/** As large as a story in the apps where people share them, in pixels. */
export const CARD = { width: 1080, height: 1920 }
const MARGIN = 84
const INNER = CARD.width - 2 * MARGIN
/** The picture of a card lies between its head and its words. */
const TOP = 280
const BOTTOM = 1570

/** The colors of the logo, and a few to go with them. The cards look the same in light and dark mode. */
const C = {
  green: '#064E40', deep: '#04392F', gold: '#F2A93B', mint: '#BFEBDD', cream: '#FFF4DC', night: '#14304A', white: '#FFFFFF', coral: '#F0714F', sky: '#3F7FA6',
  dark: '#05775F', mid: '#079E7F', light: '#3DBF9E', lighter: '#86DCC4', lightest: '#C9F0E4', faint: '#0B5D4C', brown: '#6B4300',
}
const LOOKS: Record<DayLook, string> = { away: C.gold, coming: C.faint, unknown: C.mid, few: C.light, some: C.lighter, many: C.lightest }
const GROUNDS: Record<RecapCard['kind'], { ground: string; ink: string; soft: string }> = {
  years: { ground: C.green, ink: C.white, soft: C.gold },
  year: { ground: C.green, ink: C.white, soft: C.gold },
  trips: { ground: C.gold, ink: C.deep, soft: C.brown },
  walk: { ground: C.mint, ink: C.deep, soft: C.faint },
  climb: { ground: C.night, ink: C.white, soft: '#A9CBE4' },
  skyline: { ground: '#1B2A4E', ink: C.white, soft: '#B9C4E8' },
  photos: { ground: '#F58D6E', ink: C.deep, soft: '#4A1206' },
  best: { ground: C.cream, ink: C.deep, soft: C.brown },
  animal: { ground: C.dark, ink: C.white, soft: C.lightest },
  month: { ground: C.green, ink: C.white, soft: C.gold },
}
const FUR: Record<Animal, Record<string, string>> = {
  goat: { h: C.gold, c: '#E9E2D2', i: '#F3B9A6', e: C.deep, w: C.white, d: C.deep, n: C.coral, b: C.white },
  bird: { g: C.gold, c: C.sky, w: C.white, e: C.deep },
  dog: { c: '#C98A4B', o: '#8A5626', e: C.deep, w: C.cream, d: C.deep, t: C.coral },
  cat: { c: '#5B5F66', i: '#F3B9A6', e: C.gold, n: C.coral, w: '#E3E5E8', d: C.deep },
}

export interface Shape {
  x: number; y: number; width: number; height: number; color: string
  /** One radius for all corners, or one each, from the upper left one around. */
  round: number | number[]
  /** Falls into its place when the card opens. */
  falls?: boolean
}
export interface Label {
  text: string; x: number; y: number; size: number; weight: number; color: string
  /** It gets smaller where it would be wider than this. */
  most: number
  align?: 'center' | 'right'
  /** Belongs to squares that fall, so it shows up after them. */
  late?: boolean
}
/** A card as everything that has to be drawn, from back to front. */
export interface Scene { ground: string; shapes: Shape[]; labels: Label[] }
/** How wide a text gets, in pixels. */
export type Measure = (text: string, size: number, weight: number) => number

const square = (x: number, y: number, size: number, color: string, falls = true, gap = 0.1): Shape => ({
  x: x + (size * gap) / 2, y: y + (size * gap) / 2, width: size * (1 - gap), height: size * (1 - gap), round: gap && size * 0.22, color, falls,
})
const art = (rows: Art, colors: Record<string, string>, x: number, y: number, size: number, gap?: number): Shape[] =>
  rows.flatMap((row, j) => [...row].flatMap((letter, i) => (colors[letter] ? [square(x + i * size, y + j * size, size, colors[letter], true, gap)] : [])))
/** Numbers that look thrown and are the same each time. */
function dice(seed: number) {
  let last = seed
  return () => (last = (last * 16807) % 2147483647) / 2147483647
}

type Picture<Kind extends RecapCard['kind']> = (card: RecapCard & { kind: Kind }, help: { measure: Measure; world?: FeatureCollection }) => { shapes: Shape[]; labels?: Label[] }

/** The year, written with its own days. */
const drawYear: Picture<'year'> = ({ year, days }) => {
  const cells = yearCells(year, days.length)
  const size = Math.min(INNER / YEAR_COLUMNS, (BOTTOM - TOP) / (Math.max(...cells.map(c => c.y)) + 1))
  return { shapes: cells.map(({ x, y }, i) => square(MARGIN + x * size, TOP + y * size, size, LOOKS[days[i]!])) }
}

/** So much room a year needs above its months for its name, and below and beside them, as shares of a square. */
const ROOM = { above: 0.9, below: 0.55, beside: 0.7 }

/** Every year as a block of its months, six in a row, or four where that makes the squares clearly larger. */
const drawYears: Picture<'years'> = ({ years }) => {
  const ways = years.flatMap((_, i) => [6, 4].map(wide => {
    const [columns, rows] = [i + 1, Math.ceil(years.length / (i + 1))]
    const high = 12 / wide + ROOM.above + ROOM.below
    return { wide, columns, rows, high, size: Math.min(INNER / (columns * (wide + ROOM.beside) - ROOM.beside), (BOTTOM - TOP) / (rows * high - ROOM.below)) }
  }))
  const { wide, columns, rows, high, size } = ways.reduce((best, way) => (way.size > best.size * 1.05 ? way : best))
  // The blocks reach from edge to edge, and lie in the middle between the head and the words.
  const step = columns > 1 ? (INNER - wide * size) / (columns - 1) : 0
  const top = TOP + (BOTTOM - TOP - (rows * high - ROOM.below) * size) / 2 + ROOM.above * size
  const at = (i: number) => ({ x: MARGIN + (i % columns) * step, y: top + Math.floor(i / columns) * high * size })
  return {
    shapes: years.flatMap(({ months }, i) => months.map((look, k) => square(at(i).x + (k % wide) * size, at(i).y + Math.floor(k / wide) * size, size, LOOKS[look]))),
    labels: years.map(({ year }, i) => ({ text: year, x: at(i).x + size * 0.05, y: at(i).y - size * 0.2, size: Math.min(56, size * 0.72), weight: 700, color: C.lightest, most: size * wide, late: true })),
  }
}

interface Box { x: number; y: number; width: number; height: number }
const meet = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
/** So many places have their name on the map, as far as there is room. */
const MOST_NAMES = 8

/** The land around the trips, in squares, with a larger one for each place. */
const drawTrips: Picture<'trips'> = ({ places }, { measure, world }) => {
  const [columns, rows] = [27, 30]
  const size = CARD.width / columns
  const { place, at } = fitMap(places, { width: columns, height: rows, edge: 4.5 })
  const land = world ? landCells(world, at, columns, rows).map(({ x, y }) => square(x * size, TOP + y * size, size, '#D88F20', false)) : []
  const cells = new Map<string, Box & Pick<CardPlace, 'name'>>()
  for (const { name, lat, lon } of places) {
    const spot = place(lat, lon)
    const [x, y] = [Math.floor(spot.x), Math.floor(spot.y)]
    const taken = cells.get(`${x} ${y}`)
    // Two towns on one square: the one with more days comes first, and gives its name, if it has one.
    if (taken) taken.name ??= name
    else cells.set(`${x} ${y}`, { name, x: (x - 0.25) * size, y: TOP + (y - 0.25) * size, width: 1.5 * size, height: 1.5 * size })
  }
  const boxes = [...cells.values()]
  // A name goes to the right of its square, or to the left, above or below, or nowhere if something is in the way everywhere.
  const labels: Label[] = []
  const taken: Box[] = [...boxes]
  for (const { name, x, y, width, height } of boxes) {
    if (!name || labels.length === MOST_NAMES || labels.some(l => l.text === name)) continue
    const wide = measure(name, 46, 800)
    const [middle, line] = [x + (width - wide) / 2, 52]
    const beside = y + (height - line) / 2
    const room = [[x + width + 14, beside], [x - 14 - wide, beside], [middle, y - line - 4], [middle, y + height + 4]].map(([left, top]) => ({ x: left!, y: top!, width: wide, height: line }))
      .find(box => box.x > 24 && box.x + wide < CARD.width - 24 && !taken.some(t => meet(t, box)))
    if (!room) continue
    taken.push(room)
    labels.push({ text: name, x: room.x, y: room.y + 42, size: 46, weight: 800, color: C.deep, most: wide, late: true })
  }
  return { shapes: [...land, ...boxes.map(b => ({ ...square(b.x, b.y, b.width, C.green, true, 0), round: 13 }))], labels }
}

const drawWalk: Picture<'walk'> = ({ km, steps: walked }) => {
  const [number, unit] = km.split(' ') as [string, string]
  const [size, top] = [(INNER + 30) / SHOE[0]!.length, 660]
  const steps = Array.from({ length: 16 }, (_, i) => square(MARGIN + 10 + i * 58 + (i % 2) * 10, top + SHOE.length * size + 50 + (i % 2) * 46, 34, i > 12 ? C.gold : C.light))
  return {
    shapes: [...art(SHOE, { k: C.deep, a: C.mid, g: C.gold, w: C.white }, MARGIN - 20, top, size), ...steps],
    labels: [
      { text: number, x: MARGIN - 8, y: 470, size: 250, weight: 900, color: C.deep, most: INNER },
      { text: `${unit} on foot`, x: MARGIN, y: 550, size: 56, weight: 700, color: C.faint, most: INNER },
      ...(walked ? [{ text: walked, x: MARGIN, y: 616, size: 46, weight: 600, color: C.faint, most: INNER }] : []),
    ],
  }
}

/** A mountain by night. The squares that fall are the way to its top. */
const drawClimb: Picture<'climb'> = () => {
  const size = CARD.width / MOUNTAIN.length
  const roll = dice(7)
  const at = (x: number, y: number, color: string, falls: boolean) => square(x * size, BOTTOM - (y + 1) * size, size, color, falls)
  const stars = Array.from({ length: 26 }, () => square(roll() * CARD.width, TOP - 20 + roll() * 420, 9 + roll() * 9, C.white, false, 0))
  const rock = MOUNTAIN.flatMap((high, x) => Array.from({ length: high }, (_, y) => {
    const isSnow = y >= 16 - (x % 3 === 1 ? 1 : 0) && high - y <= 6
    const stone = x > 12 ? ['#2C5878', '#336689'] : [C.sky, '#4A8DB5']
    return at(x, y, isSnow ? C.white : stone[(x + y) % 2]!, false)
  }))
  const peak = BOTTOM - WAY_UP.length * size
  const flag = [0, 1, 2, 3, 4, 5].map(i => square(12.7 * size + (i % 3) * 30, peak - 3 * size + Math.floor(i / 3) * 30, 30, C.coral))
  return { shapes: [...stars, ...rock, { x: 12.45 * size, y: peak - 3 * size, width: 6, height: 3 * size, round: 0, color: C.white }, ...WAY_UP.map((x, y) => at(x, y, C.gold, true)), ...flag] }
}

/** Room above the highest tower for its number, and below all of them for the names of the days. */
const [ABOVE, BELOW] = [110, 70]
/** So much room the name of a day needs. In a long trip, only some of them have one. */
const NAME_WIDE = 62

/** A city by night with a tower for each day, as high as its steps. A day without steps is an empty piece of land. */
const drawSkyline: Picture<'skyline'> = ({ days, most }, { measure }) => {
  // With few days, the towers are broad and made of larger squares.
  const wide = Math.max(1, Math.min(4, Math.round(9 / days.length)))
  const step = wide + (wide > 1 ? 1 : 0.4)
  const size = Math.min(INNER / (days.length * step - (step - wide)), 90)
  const left = (CARD.width - (days.length * step - (step - wide)) * size) / 2
  const floor = BOTTOM - BELOW
  const highest = days.reduce((max, d) => Math.max(max, d.steps ?? 0), 0)
  const rows = Math.floor((floor - TOP - ABOVE) / size)
  const top = days.findIndex(d => d.steps === highest)
  const middle = (i: number) => left + (i * step + wide / 2) * size
  const roll = dice(11)
  const sky = Array.from({ length: 34 }, () => square(roll() * CARD.width, TOP - 20 + roll() * 800, 8 + roll() * 9, C.white, false, 0))
  const towers = days.flatMap(({ steps = 0 }, i) => {
    // Someone who took any steps at all has at least a hut, and only the highest tower reaches the top.
    const high = steps === highest ? rows : steps && Math.max(1, Math.min(rows - 1, Math.round((steps / highest) * rows)))
    const [wall, dark, window] = i === top ? [C.gold, '#DE9527', C.cream] : [C.sky, '#356C8E', '#FFD98A']
    return Array.from({ length: high * wide }, (_, k) => {
      const [x, y] = [k % wide, Math.floor(k / wide)]
      return square(left + (i * step + x) * size, floor - (y + 1) * size, size, roll() < 0.24 ? window : (x + y) % 2 ? dark : wall)
    })
  })
  const number = { text: `${most} steps`, size: 56, weight: 800 }
  const half = measure(number.text, number.size, number.weight) / 2
  const at = { x: Math.max(MARGIN + half, Math.min(CARD.width - MARGIN - half, middle(top))), y: TOP + ABOVE - 28 }
  // A star among the letters of the number looks like a mistake.
  const stars = sky.filter(({ x, y, width, height }) => x + width < at.x - half - 12 || x > at.x + half + 12 || y + height < at.y - number.size || y > at.y + 16)
  const every = Math.ceil(NAME_WIDE / (step * size))
  return {
    shapes: [...stars, ...towers, { x: 0, y: floor, width: CARD.width, height: 6, round: 0, color: '#B9C4E8' }],
    labels: [
      { ...number, ...at, color: C.gold, most: INNER, align: 'center', late: true },
      ...days.flatMap(({ name }, i): Label[] => (i % every ? [] : [{ text: name, x: middle(i), y: floor + 52, size: 38, weight: 600, color: '#B9C4E8', most: step * size * every - 8, align: 'center' }])),
    ],
  }
}

/** A camera, and a row of what it took. */
const drawPhotos: Picture<'photos'> = ({ photos }) => {
  const [number, unit] = photos.split(' ') as [string, string]
  const [size, top] = [(INNER + 30) / CAMERA[0]!.length, 640]
  const [wide, below] = [150, top + CAMERA.length * size + 60]
  const views = [[C.lighter, C.dark], [C.gold, C.coral], [C.mint, C.sky], [C.night, C.gold], [C.cream, C.mid]] as const
  const prints = views.flatMap(([sky, ground], i): Shape[] => {
    const [x, y] = [MARGIN + (i * (INNER - wide)) / (views.length - 1), below + (i % 2) * 26]
    const inner = { x: x + 12, width: wide - 24, falls: true }
    return [
      { x, y, width: wide, height: wide + 26, round: 10, color: C.white, falls: true },
      { ...inner, y: y + 12, height: wide - 24, round: 4, color: sky },
      { ...inner, y: y + 12 + (wide - 24) * 0.6, height: (wide - 24) * 0.4, round: [0, 0, 4, 4], color: ground },
    ]
  })
  return {
    shapes: [...art(CAMERA, { k: C.deep, a: C.mid, g: C.gold, w: C.white, b: C.night, h: '#A9CBE4' }, MARGIN - 15, top, size), ...prints],
    labels: [
      { text: number, x: MARGIN - 8, y: 470, size: 250, weight: 900, color: C.deep, most: INNER },
      { text: unit, x: MARGIN, y: 550, size: 56, weight: 700, color: C.deep, most: INNER },
    ],
  }
}

/** A page of a calendar in a shower of confetti. */
const drawBest: Picture<'best'> = ({ month, date, where }, { measure }) => {
  const roll = dice(7)
  const colors = [C.gold, C.green, C.light, C.coral, C.mid]
  const confetti = Array.from({ length: 110 }, (_, i) => square(roll() * CARD.width, TOP - 20 + roll() * (BOTTOM - TOP - 40), 20 + roll() * 26, colors[i % 5]!))
  const [x, y, width, height, round] = [150, 440, 780, 800, 110]
  const middle = { x: CARD.width / 2, align: 'center' as const, most: width - 90 }
  return {
    shapes: [
      ...confetti,
      { x, y: y + 30, width, height, round, color: C.deep },
      { x, y, width, height, round, color: C.white },
      { x, y, width, height: 200, round: [round, round, 0, 0], color: C.coral },
    ],
    labels: [
      { ...middle, text: month.toUpperCase(), y: 572, size: 90, weight: 800, color: C.deep },
      { ...middle, text: date, y: 1050, size: 440, weight: 900, color: C.deep },
      ...wrapped({ ...middle, text: where, y: 1175, size: 56, weight: 700, color: C.faint }, [44, 40, 36, 32], 1196, measure),
    ],
  }
}

const drawAnimal: Picture<'animal'> = ({ animal, others: not }) => {
  const face = FACES[animal]
  // All of them are as wide as the goat, or as high.
  const size = Math.min(1040 / face.length, 884 / face[0]!.length)
  const others = (Object.keys(FACES) as Animal[]).filter(name => name !== animal)
  return {
    shapes: [
      ...art(face, FUR[animal], (CARD.width - face[0]!.length * size) / 2, TOP - 10 + (1040 - face.length * size) / 2, size),
      ...others.flatMap((name, i) => {
        const small = name === 'goat' ? 7 : 10
        return art(FACES[name], FUR[name], MARGIN + 330 + i * 200, 1540 - FACES[name].length * small, small, 0)
      }),
    ],
    labels: [{ text: not, x: MARGIN, y: 1490, size: 38, weight: 600, color: C.lightest, most: 300 }],
  }
}

/** The page of a month, with stickers on its special days. */
const drawMonth: Picture<'month'> = ({ title, startsOn, days, marks }) => {
  const [size, top] = [INNER / 7, 545]
  const labels: Label[] = [{ text: title, x: MARGIN - 6, y: 440, size: 170, weight: 900, color: C.white, most: INNER }]
  const colors = { k: C.deep, a: C.mid, w: C.white, b: C.sky }
  const stuck: Shape[] = []
  const squares = days.map(({ look, stickers }, i) => {
    const cell = startsOn + i
    const [x, y] = [MARGIN + (cell % 7) * size, top + Math.floor(cell / 7) * size]
    // More than one of them has to share the day: the first two next to each other, and a third below them.
    const small = stickers.length > 1 ? 6 : 11
    stickers.forEach((sticker, k) => {
      const rows = STICKERS[sticker]
      const [middle, bottom] = stickers.length === 1 ? [0.5, 0.75] : [k === 2 ? 0.5 : 0.28 + k * 0.45, stickers.length === 2 ? 0.66 : k === 2 ? 0.88 : 0.45]
      stuck.push(...art(rows, colors, Math.round(x + middle * size - (rows[0]!.length * small) / 2), Math.round(y + bottom * size - rows.length * small), small, 0))
    })
    if (!stickers.length) labels.push({ text: `${i + 1}`, x: x + size / 2, y: y + size / 2 + 15, size: 42, weight: 700, color: look === 'coming' ? C.lighter : C.deep, align: 'center', most: size, late: true })
    return square(x, y, size, LOOKS[look], true, 0.09)
  })
  const below = top + Math.ceil((startsOn + days.length) / 7) * size + 74
  marks.forEach(({ says }, i) => labels.push({ text: says, x: MARGIN + 78, y: below + i * 62, size: 40, weight: 600, color: C.white, most: INNER - 78, late: true }))
  const key: Record<Sticker, Record<string, string>> = { tent: { k: C.white, w: C.green }, shoe: { k: C.white, a: C.gold, w: C.white }, camera: { k: C.white, w: C.green, b: C.white } }
  return { shapes: [...squares, ...stuck, ...marks.flatMap(({ sticker }, i) => art(STICKERS[sticker], key[sticker], MARGIN, below - 36 + i * 62, 6, 0))], labels }
}

const PICTURES: { [Kind in RecapCard['kind']]: Picture<Kind> } = { year: drawYear, years: drawYears, trips: drawTrips, walk: drawWalk, climb: drawClimb, skyline: drawSkyline, photos: drawPhotos, best: drawBest, animal: drawAnimal, month: drawMonth }

/** Breaks a text into two lines at most, after a sentence where that works. What is still too long gets smaller when it is drawn. */
function inLines(text: string, fits: (line: string) => boolean) {
  if (fits(text)) return [text]
  const words = text.split(' ')
  const lines = (last: number) => [words.slice(0, last + 1).join(' '), words.slice(last + 1).join(' ')] as const
  const sentence = words.findLastIndex((word, i) => word.endsWith('.') && lines(i)[1] && lines(i).every(fits))
  const last = sentence < 0 ? words.findLastIndex((_, i) => fits(lines(i)[0])) : sentence
  return last < 0 ? [text] : [...lines(last)]
}

/** A line that may get smaller by a third. A longer one takes two lines that end at `bottom`, in the first of the `sizes` in which both have room. */
function wrapped(line: Label, sizes: number[], bottom: number, measure: Measure): Label[] {
  const fits = (size: number) => (part: string) => measure(part, size, line.weight) <= line.most
  if (measure(line.text, line.size, line.weight) <= line.most * 1.5) return [line]
  const size = sizes.find(size => inLines(line.text, fits(size)).every(fits(size))) ?? sizes.at(-1)!
  return inLines(line.text, fits(size)).map((text, i, { length }) => ({ ...line, text, y: bottom - (length - 1 - i) * size * 1.1, size }))
}

/** The large line. A long one, such as the names of three cities, takes two smaller lines instead of a tiny one. */
function drawBig(text: string, color: string, measure: Measure): Label[] {
  return wrapped({ text, x: MARGIN - 4, y: 1690, size: 92, weight: 900, color, most: INNER }, [68, 60, 52, 46], 1690, measure)
}

/** Works out a card once. After that, it can be drawn again and again while its squares fall. */
export function sceneOf(card: RecapCard, isSample: boolean, measure: Measure, world?: FeatureCollection): Scene {
  const { ground, ink, soft } = GROUNDS[card.kind]
  const { shapes, labels = [] } = (PICTURES[card.kind] as Picture<RecapCard['kind']>)(card, { measure, world })
  const lines = inLines(card.small, line => measure(line, 46, 600) <= INNER)
  const corner = { x: CARD.width - MARGIN, weight: 600, color: ground === C.green ? C.lightest : soft, align: 'right' as const, most: 560 }
  const all: Label[] = [
    { text: 'Traces', x: MARGIN + 116, y: 184, size: 50, weight: 700, color: ink, most: 200 },
    ...wrapped({ ...corner, text: card.tag, y: 184, size: 44 }, [36, 32, 28], 188, measure),
    ...(card.span ? [{ ...corner, text: card.span, y: 230, size: 34 }] : []),
    ...labels,
    ...drawBig(card.big, ink, measure),
    ...lines.map((text, i): Label => ({ text, x: MARGIN, y: 1768 + i * 58, size: 46, weight: 600, color: soft, most: INNER })),
    ...(isSample ? [{ text: 'An example with made-up days', x: MARGIN, y: 1886, size: 30, weight: 500, color: ink, most: INNER }] : []),
  ]
  // Every text gets its size here, so nothing has to be measured while the squares fall.
  return { ground, shapes, labels: all.map(l => ({ ...l, size: l.size * Math.min(1, l.most / measure(l.text, l.size, l.weight)) })) }
}

/** The share of the time in which the squares set off one after the other. The last one needs the rest of it to land. */
const SET_OFF = 0.72
const HEIGHT_OF_FALL = 1500
const between = (value: number) => Math.max(0, Math.min(1, value))

const fontOf = (size: number, weight: number) => `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`

export function measureWith(c: CanvasRenderingContext2D): Measure {
  return (text, size, weight) => {
    c.font = fontOf(size, weight)
    return c.measureText(text).width
  }
}

/** Draws a card. `at` runs from 0, before its squares fall, to 1, when all of them are in place. */
export function drawScene(c: CanvasRenderingContext2D, { ground, shapes, labels }: Scene, logo?: CanvasImageSource, at = 1) {
  c.fillStyle = ground
  c.fillRect(0, 0, CARD.width, CARD.height)
  const falling = shapes.filter(s => s.falls).length
  let set = 0
  for (const { x, y, width, height, round, color, falls } of shapes) {
    const landed = falls ? between((at - (set++ / falling) * SET_OFF) / (1 - SET_OFF)) : 1
    if (!landed) continue
    c.fillStyle = color
    const top = y - HEIGHT_OF_FALL * (1 - landed) ** 3
    if (!round) c.fillRect(x, top, width, height)
    else {
      c.beginPath()
      c.roundRect(x, top, width, height, round)
      c.fill()
    }
  }
  if (logo) c.drawImage(logo, MARGIN, 120, 92, 92)
  for (const { text, x, y, size, weight, color, align = 'left', late } of labels) {
    c.globalAlpha = late ? between((at - 0.8) / 0.2) : 1
    c.font = fontOf(size, weight)
    c.textAlign = align
    c.fillStyle = color
    c.fillText(text, x, y)
  }
  c.globalAlpha = 1
}
