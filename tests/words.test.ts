import { expect, it } from 'vitest'
import { SAMPLE, sampleAt, same, split } from '../src/words'

it('keeps words that did not change, whatever their capitals and commas', () => {
  expect(same(split('happy birthday from'), split('Happy birthday, from me'))).toBe(3)
  expect(same(split('happy bird day'), split('happy birthday'))).toBe(1)
  expect(same([], split('hi'))).toBe(0)
})
it('the sample says one more word at a time and then stops', () => {
  let n = 0
  for (let t = 0; t < 12; t += 1 / 60) {
    const s = sampleAt(t), k = split(s.text).length
    expect(k - n === 0 || k - n === 1).toBe(true)
    expect(s.level).toBeGreaterThanOrEqual(0)
    n = k
  }
  expect(sampleAt(12)).toEqual({ text: SAMPLE, level: 0, over: true })
})
