import '@fontsource-variable/figtree'
import './style.css'
import { Euler, Plane, Quaternion, Raycaster, Vector2, Vector3 } from 'three'
import { fit, layout, targets, tidy } from './letters'
import { pack, unpack, VOICE_HZ, type Cake as Sent } from './link'
import { DYES, LOOKS, fade } from './looks'
import { Sprinkles } from './physics'
import { makeCake } from './scene/cake'
import { makeJar } from './scene/jar'
import { makeRods, rodMaterial } from './scene/rods'
import { makeStage } from './scene/stage'
import { Sound } from './sound'
import { Voice, canListen, canSpell, type Heard } from './voice'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const small = Math.min(innerWidth, innerHeight) < 620
/** Previewed inside claude.ai, where a copied address would not open this page. */
const framed = 'claude' in window

let seed = 7
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// ---------- scene ----------
const canvas = $<HTMLCanvasElement>('cake')
const stage = makeStage(canvas, small)
const { renderer, scene, camera } = stage
const cake = makeCake(rand, small)
const sprinkles = new Sprinkles(small ? 1200 : 1500, rand)
const rodMat = rodMaterial()
const rods = makeRods(sprinkles.n, rand, rodMat, small)
const jar = makeJar(rand, rodMat)
scene.add(cake.group, rods.mesh, jar.group)
cake.dabs.value = stage.dabs.texture

const received = unpack(location.hash)
let look = received && LOOKS[received.frosting] ? received.frosting : 0
cake.dress(LOOKS[look], 1)

// ---------- the story ----------
/** pour: sprinkles fall. wait: the last ones land. roll: they spell. done: a finished cake. */
type Phase = 'pour' | 'wait' | 'roll' | 'done'
let phase: Phase = 'done'
let clock = 0
let since = 0 // seconds in this phase
let level = 0
let loud = 0 // how far the jar has travelled, driven by loudness
let owed = 0 // sprinkles still to drop, fractional
let holdPour = 0 // let the old sprinkles leave first
let spin = 0 // seconds left in the turn
let bump = 0, bumpV = 0
let jarIn = 0
let message = ''
let voiceTrack: number[] = []
let playing: number[] | null = null
let source: 'mic' | 'typed' | 'replay' = 'replay'
const SPIN = 0.95

const voice = new Voice()
const sound = new Sound()
let listening = false
let finishing = false

function go(next: Phase) { phase = next; since = 0 }

function startPour(from: typeof source) {
  source = from
  voiceTrack = []
  owed = 0
  finishing = false
  if (sprinkles.count()) {
    if (calm.matches) sprinkles.clear()
    else { sprinkles.fling(); spin = SPIN; holdPour = 0.5 }
  }
  go('pour')
}

/** The talking is over. Write `text`. */
function spell(text: string) {
  message = fit(text)
  $('said').textContent = message ? `The cake says: ${message}` : ''
  canvas.setAttribute('aria-label', message ? `A frosted cake that says ${message} in sprinkles` : 'A frosted cake')
  const spots = message ? targets(message, rand).length : 0
  // A quiet voice may not have shaken out enough to write with.
  shortfall = Math.max(0, Math.min(sprinkles.n - 60, spots + 260) - sprinkles.count())
  go('wait')
}
let shortfall = 0

function roll() {
  const spots = targets(message, rand)
  const f = LOOKS[look].frosting
  const cost = DYES.map((d) => fade(d, f) * 0.9)
  // Each letter prefers one color, taken in turn from the ones that show up best on this frosting.
  const clearest = DYES.map((_, d) => d).filter((d) => cost[d] < 0.35 && d !== 7)
  const inks = clearest.length > 2 ? clearest : DYES.map((_, d) => d).sort((a, b) => cost[a] - cost[b]).slice(0, 4)
  sprinkles.assign(spots, (i, letter) => cost[rods.dye[i]] + (rods.dye[i] === inks[(letter * 2 + (letter * 2 >= inks.length && inks.length % 2 === 0 ? 1 : 0)) % inks.length] ? 0 : 0.8))
  if (calm.matches) sprinkles.finish()
  go('roll')
}

// ---------- each tick of 1/60 s ----------
const jarAt = new Vector3(), jarTo = new Vector3(), jarQ = new Quaternion(), jarQTo = new Quaternion(), mouth = new Vector3(), down = new Vector3()
const REST_Q = new Quaternion().setFromEuler(new Euler(0, -0.35, 0))
let restSpot = new Vector3(1.75, -0.98, 0.35)

function tick(dt: number) {
  clock += dt
  since += dt
  if (phase === 'pour') {
    if (source === 'mic') {
      voice.update(dt)
      level = voice.level
      if (voice.text && !layout(voice.text)) void stopTalking() // the cake is full
      else if (voice.text && voice.quietFor > 1.9) void stopTalking()
      else if (!voice.text && voice.quietFor > 9) void stopTalking()
    } else if (source === 'replay' && playing) {
      const i = Math.floor((since - holdPour * 0) * VOICE_HZ)
      const target = playing[i] ?? 0
      level += (target - level) * 0.35
      if (i >= playing.length) { playing = null; spell(message) }
    } else {
      level *= 0.9
    }
    if (voiceTrack.length < since * VOICE_HZ) voiceTrack.push(level)
  } else if (phase === 'wait') {
    const rate = Math.min(shortfall, 9)
    level += ((shortfall > 0 ? 0.85 : 0) - level) * 0.3
    if (jarIn > 0.6 || calm.matches) { shortfall -= rate; owed += rate }
    if (shortfall <= 0 && since > 0.55 && owed < 1) {
      if (!message) go('done')
      else if (!knocked) {
        knocked = true
        if (!calm.matches) { sprinkles.hop(0.95); bumpV = -1.5 }
        sound.knock()
        wasAt = since
      } else if (since - wasAt > 0.13) { knocked = false; roll() }
    }
  } else if (phase === 'roll') {
    level *= 0.85
    if (sprinkles.rolling() === 0 || since > 4) { go('done'); settled() }
  }
  holdPour = Math.max(0, holdPour - dt)

  // The jar comes over the cake to pour and goes back down when it is finished.
  const pouring = phase === 'pour' || (phase === 'wait' && shortfall > 0)
  jarIn += ((pouring ? 1 : 0) - jarIn) * Math.min(1, dt * (pouring ? 7 : 4.2))
  loud += dt * (0.5 + level * 3.4)
  const reach = 0.54
  const px = Math.sin(loud * 1.27) * reach, pz = Math.sin(loud * 1.93 + 0.8) * reach * 0.86
  const jx = Math.sin(clock * 41) * 0.022 * level, jy = Math.sin(clock * 53 + 1) * 0.05 * level
  const e = jarIn * jarIn * (3 - 2 * jarIn)
  jarQTo.setFromEuler(new Euler(0.12 + Math.sin(clock * 37) * 0.09 * level, -0.5, 2.62 + Math.sin(clock * 46) * 0.14 * level))
  // Hold the lid, not the base, over the spot, and lead it a little so the sprinkles land there.
  mouth.copy(jar.mouth).applyQuaternion(jarQTo)
  down.set(0, 1, 0).applyQuaternion(jarQTo)
  jarTo.set(px + jx - mouth.x - down.x * 0.3, 0.62 + jy - mouth.y, pz - mouth.z - down.z * 0.3)
  jarAt.lerpVectors(restSpot, jarTo, e)
  jarAt.y += Math.sin(e * Math.PI) * 0.5
  jarQ.slerpQuaternions(REST_Q, jarQTo, e)
  jar.group.position.copy(jarAt)
  jar.group.quaternion.copy(jarQ)
  jar.shake(level, clock)

  if (phase === 'pour' && jarIn > 0.75 && holdPour === 0) {
    const left = 1 - sprinkles.count() / sprinkles.n
    if (level > 0.07) owed += level * 5 * left
  }
  if (owed >= 1) {
    jar.group.updateMatrixWorld()
    for (let guard = 0; owed >= 1 && guard < 14; guard++) {
      owed -= 1
      // Each one leaves through its own hole in the lid.
      const a = rand() * 6.283, r = Math.sqrt(rand()) * 0.11
      mouth.copy(jar.mouth).add(down.set(Math.cos(a) * r, 0, Math.sin(a) * r)).applyMatrix4(jar.group.matrixWorld)
      down.set(0, 1, 0).applyQuaternion(jarQ).multiplyScalar(0.5 + level * 0.9)
      if (calm.matches) { const q = rand() * 6.283, w = Math.sqrt(rand()) * 0.8; mouth.set(Math.cos(q) * w, 0.03, Math.sin(q) * w); down.set(0, 0, 0) }
      if (!sprinkles.spawn(mouth.x, mouth.y, mouth.z, down.x + (rand() - 0.5) * 0.9, down.y, down.z + (rand() - 0.5) * 0.9)) { owed = 0; shortfall = 0 }
    }
  }

  poke(dt)
  sprinkles.step()
  if (sprinkles.hits) { if (!(source === 'mic' && phase === 'pour')) sound.ticks(sprinkles.hits, phase === 'roll' ? 0.5 : 1); sprinkles.hits = 0 }

  // The stand gives a little when it is knocked.
  bumpV += (-bump * 900 - bumpV * 26) * dt
  bump += bumpV * dt
  spin = Math.max(0, spin - dt)
  const s = 1 - spin / SPIN
  cake.group.children[0].rotation.y = spin ? -(s * s * (3 - 2 * s)) * Math.PI * 2 : 0
  cake.dress(LOOKS[look], calm.matches ? 1 : Math.min(1, dt * 7))
}
let knocked = false, wasAt = 0

// ---------- camera ----------
let yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0, rise = 0
const aim = new Vector3()
let dist = 6, lift = 0

function frame() {
  const w = innerWidth, h = innerHeight
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  // Room for the cake and the controls, whichever way the screen is turned.
  const t = Math.tan((camera.fov * Math.PI) / 360)
  const tall = h - 104
  dist = Math.max((1.3 / (t * Math.min(1, tall / h))) * 1.0, (w > h ? 1.47 : 1.24) / (t * camera.aspect))
  lift = w > h ? 44 : 30
  camera.setViewOffset(w, h, 0, lift, w, h)
  camera.updateProjectionMatrix()
  restSpot = w / h > 1.25 ? new Vector3(1.72, -0.98, 0.42) : new Vector3(1.02, -0.98, -1.75)
}

function placeCamera(dt: number) {
  const top = phase === 'roll' || phase === 'done' ? 1 : 0
  rise += (top - rise) * Math.min(1, dt * 2.2)
  yaw += (yawTo - yaw) * Math.min(1, dt * 7)
  pitch += (pitchTo - pitch) * Math.min(1, dt * 7)
  const el = (54 + rise * 11) * (Math.PI / 180) + pitch
  const d = dist * (1.05 - rise * 0.06)
  aim.set(0, -0.2 + rise * 0.05, 0)
  camera.position.set(Math.sin(yaw) * Math.cos(el) * d, aim.y + Math.sin(el) * d, Math.cos(yaw) * Math.cos(el) * d)
  camera.lookAt(aim)
}

// ---------- touching the cake ----------
const ray = new Raycaster(), flat = new Plane(new Vector3(0, 1, 0), -0.02), finger = new Vector3(), was = new Vector3(), ndc = new Vector2()
let touching = false, orbiting = false, moved = false
const onCake = (e: PointerEvent) => {
  ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
  ray.setFromCamera(ndc, camera)
  return !!ray.ray.intersectPlane(flat, finger) && Math.hypot(finger.x, finger.z) < 0.84
}
let lastX = 0, lastY = 0
canvas.addEventListener('pointerdown', (e) => {
  sound.wake()
  canvas.setPointerCapture(e.pointerId)
  touching = onCake(e) && phase === 'done'
  orbiting = !touching
  was.copy(finger)
  moved = false
  lastX = e.clientX; lastY = e.clientY
})
canvas.addEventListener('pointermove', (e) => {
  if (touching) { onCake(e); moved = true }
  else if (orbiting) {
    yawTo = Math.max(-0.9, Math.min(0.9, yawTo - (e.clientX - lastX) * 0.005))
    pitchTo = Math.max(-0.42, Math.min(0.36, pitchTo + (e.clientY - lastY) * 0.004))
  }
  lastX = e.clientX; lastY = e.clientY
})
const letGo = () => { touching = orbiting = false; yawTo = pitchTo = 0 }
canvas.addEventListener('pointerup', letGo)
canvas.addEventListener('pointercancel', letGo)

function poke(dt: number) {
  if (!touching || !moved) return
  const vx = Math.max(-3, Math.min(3, (finger.x - was.x) / dt)), vz = Math.max(-3, Math.min(3, (finger.z - was.z) / dt))
  if (Math.hypot(vx, vz) > 0.05) {
    const steps = Math.min(8, Math.ceil(was.distanceTo(finger) / 0.05))
    for (let i = 1; i <= steps; i++) sprinkles.poke(was.x + ((finger.x - was.x) * i) / steps, was.z + ((finger.z - was.z) * i) / steps, vx * 0.5, vz * 0.5, 0.085)
  }
  was.copy(finger)
}

// ---------- controls ----------
const talk = $<HTMLButtonElement>('talk'), talkLabel = $('talk-label'), send = $<HTMLButtonElement>('send'), typeBtn = $('type')
const idle = $('idle'), typing = $<HTMLFormElement>('typing'), words = $<HTMLInputElement>('words'), note = $('note')
let fromFriend = !!received
let first = true
let noteTimer = 0
const say = (t: string, keep = false) => {
  note.textContent = t
  clearTimeout(noteTimer)
  if (t && !keep) noteTimer = window.setTimeout(() => { note.textContent = '' }, 5000)
}

function showTyping(on: boolean, start = '') {
  typing.hidden = !on
  idle.hidden = on
  if (on) { words.value = start; words.focus(); words.select() } else (canListen ? talk : typeBtn).focus({ preventScroll: true })
}

function settled() {
  talkLabel.textContent = fromFriend ? 'Make one back' : first ? 'Talk to the cake' : 'Talk again'
  send.hidden = first || fromFriend
  typeBtn.textContent = first || fromFriend ? 'Type it instead' : 'Change the words'
  if (!first && !fromFriend) {
    if (!framed) history.replaceState(null, '', '#' + pack({ text: message, frosting: look, voice: voiceTrack }))
  }
}

async function startTalking() {
  sound.wake()
  first = fromFriend = false
  listening = true
  send.hidden = true
  typeBtn.hidden = true
  talkLabel.textContent = "I'm done"
  say(canSpell ? 'Listening' : 'Listening. This browser can hear you but not spell, so you will type the words after.', true)
  startPour('mic')
  voice.onproblem = trouble
  const ok = await voice.start()
  if (ok !== 'ok') trouble(ok)
}

function trouble(why: Heard) {
  if (!listening) return
  voice.cancel()
  endListening()
  level = 0
  say(why === 'offline' ? 'Speech to text is not working right now. You can type it.' : 'The microphone is off for this page. You can type it.', true)
  showTyping(true)
}

function endListening() {
  listening = false
  talk.style.removeProperty('--level')
  typeBtn.hidden = false
  talkLabel.textContent = 'Talk again'
  say('')
}

async function stopTalking() {
  if (!listening || finishing) return
  finishing = true
  talkLabel.textContent = 'One second'
  const text = await voice.stop()
  const track = voiceTrack
  finishing = false
  endListening()
  voiceTrack = track
  if (!tidy(text)) {
    say(canSpell ? "Didn't catch any words. Try again, or type it." : 'What did you say?', true)
    showTyping(true)
    return
  }
  if (fit(text) !== tidy(text)) say('That filled the cake, so it stopped there.')
  spell(text)
}

talk.addEventListener('click', () => {
  if (listening) void stopTalking()
  else if (!canListen) showTyping(true)
  else void startTalking()
})
typeBtn.addEventListener('click', () => { sound.wake(); showTyping(true, first || fromFriend ? '' : message.replace(/♥/g, '❤').toLocaleLowerCase()) })
$('back').addEventListener('click', () => {
  say('')
  showTyping(false)
  if (phase === 'pour') { if (message) spell(message); else go('done') }
})
/** Typing shakes the jar too, one shake for each key. */
words.addEventListener('input', () => {
  sound.wake()
  if (phase !== 'pour' && phase !== 'wait') startPour('typed')
  source = 'typed'
  level = 0.95
  if (words.value && tidy(words.value) !== fit(words.value)) say('The cake is full.')
})
typing.addEventListener('submit', (e) => {
  e.preventDefault()
  if (!tidy(words.value)) { say('Type a word or two first.'); return }
  first = fromFriend = false
  if (phase !== 'pour') startPour('typed')
  const text = words.value
  words.blur()
  showTyping(false)
  say('')
  send.hidden = true
  spell(text)
})

send.addEventListener('click', async () => {
  const url = location.href.split('#')[0] + '#' + pack({ text: message, frosting: look, voice: voiceTrack })
  if (framed) { say('Sending works once the cake is on its own page.'); return }
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'A cake for you', url }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  try { await navigator.clipboard.writeText(url); say('Link copied. Whoever opens it gets this cake.') }
  catch { say('Copy the address of this page to send it.') }
})

const looks = $('looks')
LOOKS.forEach((l, i) => {
  const b = document.createElement('button')
  b.type = 'button'
  b.setAttribute('role', 'radio')
  b.setAttribute('aria-label', l.name)
  b.title = l.name
  b.innerHTML = '<i></i>'
  b.style.setProperty('--c', '#' + l.frosting.getHexString())
  b.addEventListener('click', () => pick(i, true))
  b.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    pick((look + d + LOOKS.length) % LOOKS.length, true)
    ;(looks.children[look] as HTMLElement).focus()
  })
  looks.append(b)
})
function pick(i: number, byHand: boolean) {
  const changed = i !== look
  look = i
  ;[...looks.children].forEach((b, k) => { b.setAttribute('aria-checked', String(k === i)); (b as HTMLElement).tabIndex = k === i ? 0 : -1 })
  document.documentElement.style.setProperty('--ink', LOOKS[i].ink)
  document.documentElement.style.setProperty('--table', '#' + LOOKS[i].table.getHexString())
  document.querySelector('meta[name=theme-color]')!.setAttribute('content', '#' + LOOKS[i].table.getHexString())
  // Different frosting needs different sprinkles for the words to show.
  if (byHand && changed && phase === 'done' && message) { knocked = false; shortfall = 0; go('wait') }
}
pick(look, false)

$('sound').addEventListener('click', () => {
  sound.on = !sound.on
  sound.wake()
  $('sound').setAttribute('aria-pressed', String(sound.on))
})

// ---------- run ----------
function play(c: Sent) {
  message = fit(c.text)
  startPour('replay')
  playing = c.voice.length > 3 ? c.voice : [0.7, 0.9, 0.6, 0.9, 1, 0.7, 0.9, 0.8, 1, 0.6]
}
play(received ?? { text: 'say something sweet', frosting: 0, voice: [0.6, 1, 0.9, 0.3, 0.8, 1, 1, 0.5, 0.9, 1, 0.8, 0.4] })
if (received) say('Someone made you a cake', true)
if (!canListen) { talk.hidden = true; typeBtn.textContent = 'Type something' }

function draw(dt: number) {
  placeCamera(dt)
  cake.group.position.y = bump
  rods.mesh.position.y = bump
  rods.sync(sprinkles)
  rods.mesh.updateMatrixWorld(true)
  stage.drawDabs(rods.mesh)
  renderer.render(scene, camera)
  if (listening) talk.style.setProperty('--level', voice.level.toFixed(3))
}

let last = 0, bank = 0, slow = 0, quality = 1
function loop(now: number) {
  requestAnimationFrame(loop)
  const dt = Math.min(0.05, (now - last) / 1000 || 0)
  last = now
  bank += dt
  let n = 0
  while (bank >= 1 / 60 && n++ < 3) { tick(1 / 60); bank -= 1 / 60 }
  if (n > 3) bank = 0
  draw(dt)
  // Trade sharpness for smoothness on slower machines.
  slow = dt > 0.024 ? slow + 1 : Math.max(0, slow - 0.5)
  if (slow > 45 && quality > 0.6) { quality -= 0.2; slow = 0; stage.setQuality(quality); frame() }
}
stage.setQuality(1)
frame()
addEventListener('resize', frame)
addEventListener('hashchange', () => {
  const c = unpack(location.hash)
  if (c && c.text !== message) { fromFriend = true; first = false; pick(LOOKS[c.frosting] ? c.frosting : 0, false); play(c) }
})
document.addEventListener('visibilitychange', () => { if (document.hidden && listening) void stopTalking() })

if (import.meta.env.DEV) {
  const q = new URLSearchParams(location.search)
  const w = window as unknown as Record<string, unknown>
  w.sugar = {
    step(n: number) { for (let i = 0; i < n; i++) { tick(1 / 60); placeCamera(1 / 60) } draw(0) },
    write(text: string, secs = 2) { first = false; message = fit(text); startPour('replay'); playing = Array.from({ length: secs * VOICE_HZ }, (_, i) => 0.55 + 0.45 * Math.abs(Math.sin(i * 1.7))) },
    look: (i: number) => pick(i, true), phase: () => phase, sprinkles,
    view(y: number, p: number) { yaw = yawTo = y; pitch = pitchTo = p; draw(0) },
  }
  if (!q.has('still')) requestAnimationFrame(loop)
  if (q.has('record')) void import('./record').then((m) => m.recorder(canvas))
} else requestAnimationFrame(loop)
