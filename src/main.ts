import './style.css'
import { Grains } from './grains'
import { Voice, canListen, canSpell, type Heard } from './voice'
import { same, sampleAt, split } from './words'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const box = $<HTMLFormElement>('box'), text = $<HTMLTextAreaElement>('text'), spoken = $('spoken'), act = $<HTMLButtonElement>('act')
const chat = $('chat'), note = $('note')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const grains = new Grains($<HTMLCanvasElement>('grains'), still)
const voice = new Voice()

let mode: 'off' | 'mic' | 'sample' = 'off'
let clock = 0
let ending = false
let shown: HTMLElement[] = []
let level = 0

const HEAP = 112 // room kept under the words for the sprinkles

function face() {
  const what = mode !== 'off' ? 'stop' : text.value.trim() ? 'send' : 'talk'
  act.dataset.do = what
  act.setAttribute('aria-label', { stop: 'Stop', send: 'Send', talk: 'Talk' }[what])
}
/** Grows the box to fit whatever is in it. */
function size() {
  if (mode !== 'off') { box.style.height = Math.max(172, spoken.offsetHeight + HEAP) + 'px'; return }
  text.style.height = '0'
  const need = Math.min(190, Math.max(56, text.scrollHeight))
  text.style.height = ''
  box.style.height = need + 'px'
}
function tell(msg: string, sample = false) {
  note.textContent = msg
  if (!sample) return
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = 'Play a sample'
  b.onclick = () => begin('sample')
  note.append(' ', b)
}

/** Shows what has been heard so far. Only words that are new or changed are made of sprinkles. */
function hear(t: string) {
  const next = split(t), old = shown.map((s) => s.textContent!.trim())
  const keep = same(old, next)
  if (keep === next.length && keep === old.length) return
  // Fix capitals and commas quietly
  for (let i = 0; i < keep; i++) if (old[i] !== next[i]) shown[i].textContent = next[i]
  const swap = old.length > keep // the browser changed its mind about a word already shown
  while (shown.length > keep) shown.pop()!.remove()
  while (spoken.lastChild && spoken.lastChild !== shown[keep - 1]) spoken.lastChild.remove()
  const made = next.slice(keep).map((w) => {
    const s = document.createElement('span')
    s.textContent = w
    if (shown.length) spoken.append(' ')
    spoken.append(s)
    shown.push(s)
    return s
  })
  size()
  made.forEach((s, i) => {
    if (swap && keep + i < old.length) return
    s.style.setProperty('--wait', grains.become(s).toFixed(2) + 's')
    s.classList.add('fresh')
  })
}

async function begin(how: 'mic' | 'sample') {
  if (mode !== 'off') return
  mode = how
  clock = 0
  ending = false
  shown = []
  spoken.textContent = ''
  spoken.hidden = false
  text.value = ''
  tell('')
  box.classList.add('on')
  size()
  face()
  grains.start()
  wake()
  if (how === 'mic') {
    voice.onproblem = trouble
    const ok = await voice.start()
    if (ok !== 'ok') trouble(ok)
  }
}
function trouble(why: Heard) {
  if (mode !== 'mic') return
  voice.cancel()
  close('')
  tell(why === 'blocked' ? 'The microphone is off here.' : 'Speech to text is not working right now.', true)
}
async function finish() {
  if (mode === 'off' || ending) return
  ending = true
  const said = mode === 'mic' ? await voice.stop() : sampleAt(clock).text
  if (mode === ('off' as typeof mode)) return
  hear(said)
  await new Promise((r) => setTimeout(r, still || !said ? 0 : 520))
  close(said)
  if (!said) tell(canSpell ? "Didn't catch that. Try again." : 'This browser can hear you, but it can’t turn speech into text.')
}
function close(said: string) {
  mode = 'off'
  grains.stop()
  box.classList.remove('on')
  spoken.hidden = true
  text.value = said
  size()
  face()
}
function post() {
  const t = text.value.trim()
  if (!t) return
  const li = document.createElement('li')
  li.className = 'me new'
  li.textContent = t
  chat.append(li)
  chat.scrollTop = chat.scrollHeight
  text.value = ''
  tell('')
  size()
  face()
}

act.addEventListener('click', () => {
  if (mode !== 'off') void finish()
  else if (text.value.trim()) post()
  else if (canListen) void begin('mic')
  else tell('This browser has no microphone.', true)
})
text.addEventListener('input', () => { size(); face() })
text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); post() } })
addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode !== 'off') { if (mode === 'mic') voice.cancel(); close('') } })
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'mic') void finish() })
addEventListener('resize', size)

function tick(dt: number) {
  clock += dt
  if (mode === 'mic') {
    voice.update(dt)
    if (!ending) hear(voice.text)
    if (voice.text && voice.quietFor > 2.2) void finish()
  } else if (mode === 'sample' && !ending) {
    const s = sampleAt(clock)
    hear(s.text)
    level += (s.level - level) * 0.3
    if (s.over) void finish()
  }
  grains.level = mode === 'mic' ? voice.level : mode === 'sample' ? level : 0
  grains.step(dt)
}
let running = false, last = 0, bank = 0
function loop(now: number) {
  bank += Math.min(0.1, (now - last) / 1000)
  last = now
  while (bank >= 1 / 60) { tick(1 / 60); bank -= 1 / 60 }
  grains.draw()
  if (mode !== 'off' || !grains.idle) requestAnimationFrame(loop)
  else running = false
}
function wake() {
  if (running || manual) return
  running = true
  last = performance.now()
  requestAnimationFrame(loop)
}
const manual = import.meta.env.DEV && location.search === '?still'
if (manual) (window as unknown as { sugar: unknown }).sugar = { begin, tick, draw: () => grains.draw(), post, mode: () => mode }

face()
// In a preview that may not have a microphone, show the effect once by itself.
if (!manual && ('claude' in window || location.hash === '#sample')) setTimeout(() => { if (!text.value) void begin('sample') }, 900)
