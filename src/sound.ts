/** Tiny dry ticks, one per few landings, and a soft knock on the plate. */
export class Sound {
  on = true
  private ctx: AudioContext | null = null
  private noise: AudioBuffer | null = null

  /** Browsers only allow sound after a tap, so call this from one. */
  wake() {
    if (!this.ctx) {
      try { this.ctx = new AudioContext() } catch { return }
      const b = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.06, this.ctx.sampleRate)
      const d = b.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / d.length) * 9)
      this.noise = b
    }
    void this.ctx.resume()
  }

  ticks(hits: number, gain = 1) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running' || !hits) return
    const n = Math.min(5, Math.ceil(hits / 5))
    for (let i = 0; i < n; i++) {
      const src = this.ctx.createBufferSource()
      src.buffer = this.noise
      src.playbackRate.value = 0.8 + Math.random() * 1.1
      const f = this.ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = 3200 + Math.random() * 4200
      f.Q.value = 2.5
      const g = this.ctx.createGain()
      g.gain.value = (0.05 + Math.random() * 0.07) * gain
      src.connect(f).connect(g).connect(this.ctx.destination)
      src.start(this.ctx.currentTime + Math.random() * 0.016)
    }
  }

  knock() {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime
    const o = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    o.frequency.setValueAtTime(210, t)
    o.frequency.exponentialRampToValueAtTime(92, t + 0.09)
    g.gain.setValueAtTime(0.22, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
    o.connect(g).connect(this.ctx.destination)
    o.start(t)
    o.stop(t + 0.2)
  }
}
