import { describe, expect, it } from 'vitest'
import { ROD_LEN, TEXT_R } from '../src/dims'
import { fit, layout, targets, tidy } from '../src/letters'
import { pack, unpack } from '../src/link'
import { S, Sprinkles } from '../src/physics'

let k = 1
const rand = () => ((k = (k * 16807) % 2147483647) / 2147483647)

describe('writing', () => {
  it('keeps what fits on a cake', () => {
    expect(tidy('  Happy — birthday, “Sam” ❤️!! 🎂 ')).toBe('HAPPY - BIRTHDAY, SAM ♥!!')
    expect(layout('')).toBeNull()
    expect(layout('hi')!.cap).toBeGreaterThan(layout('happy birthday sam')!.cap)
  })
  it('has room for the words people put on cakes', () => {
    for (const w of ['congratulations', 'congratulations grandma', 'happy anniversary mom and dad', 'thank you for everything', 'happy retirement', 'i love you'])
      expect(fit(w)).toBe(tidy(w))
  })
  it('stops at whole words when the cake is full', () => {
    const long = 'i just wanted to say that you are my favorite person in the whole entire world and more'
    const cut = fit(long)
    expect(layout(cut)).not.toBeNull()
    expect(tidy(long).startsWith(cut)).toBe(true)
    expect(cut.length).toBeGreaterThan(25)
    expect(layout(fit('supercalifragilisticexpialidocious'))).not.toBeNull()
  })
  it('keeps every sprinkle of every character inside the lettering circle', () => {
    for (const t of ['say something sweet', 'ABCDEFGH IJKLMN', 'OPQRSTU VWXYZ', '0123456789', "it's ♥ & +1?!"]) {
      const spots = targets(t, rand)
      expect(spots.length).toBeGreaterThan(20)
      for (const s of spots) expect(Math.hypot(s.x, s.z)).toBeLessThan(TEXT_R + ROD_LEN)
    }
  })
  it('draws every stroke: an H has its bar, an E has three', () => {
    const near = (all: { a: number }[]) => all.filter((s) => Math.abs(Math.sin(s.a)) < 0.3).length
    expect(near(targets('say something sweet', rand))).toBeGreaterThan(14)
    expect(near(targets('happy birthday hhh', rand))).toBeGreaterThan(12)
  })
})

describe('crossbars', () => {
  it('an H keeps the middle of its bar at every size', () => {
    for (const t of ['h', 'hh', 'hhh hhh', 'say something sweet', 'happy birthday sam i love you', 'thank you for everything']) {
      const plan = layout(t)!
      const all = targets(t, rand)
      const at = [...plan.lines.join('').replace(/ /g, '')].flatMap((c, i) => (c === 'H' ? [i] : []))
      for (const i of at) expect(all.filter((s) => s.letter === i && Math.abs(Math.sin(s.a)) < 0.4).length, t).toBeGreaterThan(0)
    }
  })
})

describe('sending', () => {
  it('survives the trip', () => {
    const c = { text: 'BON ANNIVERSAIRE ÉLODIE ♥', frosting: 2, voice: [0, 1, 0.4, 0.8, 0.2] }
    const back = unpack('#' + pack(c))!
    expect(back.text).toBe(c.text)
    expect(back.frosting).toBe(2)
    back.voice.forEach((v, i) => expect(v).toBeCloseTo(c.voice[i], 1))
  })
  it('ignores addresses that are not cakes', () => {
    for (const h of ['', '#c-', '#c-AAAA', '#hello', '#c-' + 'A'.repeat(2000), '#c-AQAA_w']) expect(unpack(h)).toBeNull()
  })
})

describe('sprinkles', () => {
  it('land, stay finite, and all reach their letters', () => {
    const s = new Sprinkles(500, rand)
    for (let i = 0; i < 400; i++) { s.spawn((rand() - 0.5), 0.6, (rand() - 0.5), 0, -0.5, 0); if (i % 4 === 0) s.step() }
    for (let i = 0; i < 120; i++) s.step()
    expect(s.p.every(Number.isFinite)).toBe(true)
    const spots = targets('hi mom', rand)
    s.hop(0.9)
    s.assign(spots, () => 0)
    for (let i = 0; i < 260; i++) s.step()
    expect(s.rolling()).toBe(0)
    let home = 0
    for (let i = 0; i < s.n; i++) if (s.state[i] === S.Home) home++
    expect(home).toBe(spots.length)
  })
})
