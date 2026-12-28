/** Listens for two things at once: how loud you are (for the shaking) and what you say (for the spelling). */
type Result = { isFinal: boolean; 0: { transcript: string } }
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean
  start(): void; stop(): void; abort(): void
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
type Ctor = new () => Recognition
const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor }
const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition

export const canSpell = !!Speech
export const canListen = canSpell || !!navigator.mediaDevices?.getUserMedia

// On iPhone and iPad only one thing can hold the microphone, and the words matter more.
const oneMic = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export type Heard = 'ok' | 'blocked' | 'offline'

export class Voice {
  level = 0
  text = ''
  quietFor = 0
  private rec: Recognition | null = null
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private node: AnalyserNode | null = null
  private readonly buf = new Float32Array(1024)
  private floor = 0.008
  private pulse = 0
  private ended = false
  private live = false
  private problem: Heard = 'ok'
  onproblem: (why: Heard) => void = () => {}

  async start(): Promise<Heard> {
    this.level = this.quietFor = this.pulse = 0
    this.text = ''
    this.floor = 0.008
    this.ended = false
    this.live = true
    this.problem = 'ok'
    if (Speech) {
      const rec = (this.rec = new Speech())
      rec.lang = navigator.language || 'en-US'
      rec.continuous = true
      rec.interimResults = true
      rec.onresult = (e) => {
        const text = Array.from(e.results, (r) => r[0].transcript.trim()).join(' ').trim()
        if (text === this.text) return
        this.text = text
        this.quietFor = 0
        this.pulse = 1
      }
      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') this.fail('blocked')
        else if (e.error === 'network' || e.error === 'language-not-supported') this.fail('offline')
      }
      rec.onend = () => { this.ended = true }
      try { rec.start() } catch { this.ended = true }
    }
    if (!Speech || !oneMic) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
        if (!this.live) { stream.getTracks().forEach((t) => t.stop()); return this.problem }
        this.stream = stream
        this.ctx = new AudioContext()
        this.node = this.ctx.createAnalyser()
        this.node.fftSize = 1024
        this.ctx.createMediaStreamSource(stream).connect(this.node)
      } catch {
        // Words can still arrive without a loudness meter, so only give up if neither works.
        if (!Speech) this.fail('blocked')
      }
    }
    return this.problem
  }

  private fail(why: Heard) {
    if (!this.live || this.problem !== 'ok') return
    this.problem = why
    this.onproblem(why)
  }

  /** Call once a frame while listening. */
  update(dt: number) {
    let now = 0
    if (this.node) {
      this.node.getFloatTimeDomainData(this.buf)
      let sum = 0
      for (const s of this.buf) sum += s * s
      const rms = Math.sqrt(sum / this.buf.length)
      // Learn the hum of the room: drop to it quickly, rise to it slowly.
      this.floor += (rms - this.floor) * (rms < this.floor ? 0.2 : 0.002)
      now = Math.min(1, Math.max(0, (rms - this.floor * 1.8 - 0.004) / 0.085)) ** 0.6
    } else {
      this.pulse *= Math.exp(-dt * 3.2)
      now = this.pulse
    }
    this.level += (now - this.level) * Math.min(1, dt * (now > this.level ? 28 : 10))
    this.quietFor = this.level > 0.12 ? 0 : this.quietFor + dt
  }

  /** Stops, and waits a moment for the last words to arrive. */
  async stop(): Promise<string> {
    this.live = false
    this.release()
    const rec = this.rec
    if (rec && !this.ended) {
      await new Promise<void>((done) => {
        const t = setTimeout(done, 1200)
        rec.onend = () => { clearTimeout(t); done() }
        try { rec.stop() } catch { done() }
      })
    }
    this.drop()
    return this.text
  }

  cancel() {
    this.live = false
    this.release()
    this.drop()
  }

  private drop() {
    if (!this.rec) return
    this.rec.onresult = this.rec.onerror = this.rec.onend = null
    try { this.rec.abort() } catch { /* already over */ }
    this.rec = null
  }

  private release() {
    this.stream?.getTracks().forEach((t) => t.stop())
    void this.ctx?.close()
    this.stream = this.ctx = this.node = null
    this.level = 0
  }
}
