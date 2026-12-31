import { describe, expect, it } from 'vitest'
import { dotUnder } from '../src/map/dots'

const dot = (x: number, place: string, y = 0) => ({ x, y, place })
const at = (x: number, y = 0) => ({ x, y })

describe('the photo that a finger means', () => {
  it('is the nearest one, and none is further away than a finger is wide', () => {
    const dots = [dot(0, 'park'), dot(60, 'lake')]
    expect(dotUnder(dots, at(22))).toEqual({ index: 0, gap: 14, others: [] })
    expect(dotUnder(dots, at(39))).toMatchObject({ index: 1 })
    expect(dotUnder(dots, at(30))).toBeUndefined()
    expect(dotUnder(dots, at(60, 23))).toBeUndefined()
    expect(dotUnder([], at(0))).toBeUndefined()
  })

  it('has no gap to a finger that is on it', () => {
    expect(dotUnder([dot(0, 'park')], at(8))).toMatchObject({ gap: 0 })
    expect(dotUnder([dot(0, 'park')], at(0, 10))).toMatchObject({ gap: 2 })
  })

  it('could be one of several places where their photos lie on each other', () => {
    const dots = [dot(0, 'park'), dot(4, 'park'), dot(15, 'lake'), dot(16, 'pier'), dot(-9, 'mill', 9)]
    expect(dotUnder(dots, at(-1))).toEqual({ index: 0, gap: 0, others: [2, 4] })
    // Photos of the same place can lie on each other as they like.
    expect(dotUnder(dots.slice(0, 2), at(0))).toMatchObject({ others: [] })
  })
})
