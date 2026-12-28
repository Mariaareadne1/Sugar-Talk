/** Local only: `npm run dev`, then open /?record. Press R to start and stop. Left out of every build. */
export function recorder(canvas: HTMLCanvasElement) {
  let rec: MediaRecorder | null = null
  addEventListener('keydown', (e) => {
    if (e.key !== 'r' || (e.target as HTMLElement).tagName === 'INPUT') return
    if (rec) { rec.stop(); rec = null; return }
    const parts: Blob[] = []
    const type = ['video/mp4;codecs=avc1.640033', 'video/webm;codecs=vp9'].find((t) => MediaRecorder.isTypeSupported(t))
    rec = new MediaRecorder(canvas.captureStream(60), { mimeType: type, videoBitsPerSecond: 24_000_000 })
    rec.ondataavailable = (d) => parts.push(d.data)
    rec.onstop = () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob(parts, { type }))
      a.download = `sugar-talk.${type?.includes('mp4') ? 'mp4' : 'webm'}`
      a.click()
    }
    rec.start()
  })
}
