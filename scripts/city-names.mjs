// Makes src/data/cityNames.txt, the list that names places known only from photos.
//
// 1. Download cities15000.zip from https://download.geonames.org/export/dump/ and unpack it.
// 2. Run: node scripts/city-names.mjs path/to/cities15000.txt
//
// The cities are by GeoNames (https://www.geonames.org), under CC BY 4.0, which asks for a credit. It is in the first
// line of the list and in the README.
import { readFileSync, writeFileSync } from 'node:fs'

/** Towns and cities. Left out are parts of cities, and places that were abandoned or destroyed. */
const KINDS = /^PPL(?:A[2-5]?|C|G|L|S)?$/
/** Long vowels, dots and signs that only help to say a name, as in "Ōta". These countries really write some of them. */
const AIDS = /[\u0304\u0323\u0331\u2018\u02bb]/
const WRITE_THEM = ['LV', 'LT', 'NZ', 'VN']
/** Here "Town" is an addition of the list. In "Cape Town" or "Camden Town" it belongs to the name. */
const WITHOUT_TOWN = ['IN', 'LK', 'MM']

/** The name as it is usually written. */
function usualName(name, plain, others, country) {
  const short = name.replace(/ Town$/, '')
  if (short !== name && WITHOUT_TOWN.includes(country) && others.split(',').includes(short)) return short
  return AIDS.test(name.normalize('NFD')) && !WRITE_THEM.includes(country) ? plain.replaceAll('`', '') : name
}

const rows = readFileSync(process.argv[2], 'utf8').split('\n').map(line => line.split('\t'))
const squares = new Map()
let count = 0
for (const [, name, plain, others, lat, lon, , kind, country, , , , , , people] of rows) {
  if (!name || !KINDS.test(kind) || !Number(people) || /https?:|[|;]/.test(name)) continue
  const square = `${Math.floor(lat)},${Math.floor(lon)}`
  // Hundredths of a degree are about a kilometer, close enough for "near".
  const part = value => String(Math.min(99, Math.round((value - Math.floor(value)) * 100)))
  const thousands = Math.max(1, Math.round(people / 1000))
  squares.set(square, [...(squares.get(square) ?? []), { thousands, text: [usualName(name, plain, others, country).trim(), part(Number(lat)), part(Number(lon)), thousands].join('|') }])
  count++
}
const lines = [...squares].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
  .map(([square, cities]) => [square, ...cities.sort((a, b) => b.thousands - a.thousands).map(c => c.text)].join(';'))
const day = new Date().toISOString().slice(0, 10)
const credit = `# ${count} cities by GeoNames (https://www.geonames.org), CC BY 4.0, shortened on ${day}. One line for each square degree: its corner, then name|hundredths north|hundredths east|thousands of people.`
writeFileSync(new URL('../src/data/cityNames.txt', import.meta.url), `${[credit, ...lines].join('\n')}\n`)
console.log(count, 'cities in', lines.length, 'squares')
