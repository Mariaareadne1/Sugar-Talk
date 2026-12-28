# Sugar Talk

A voice input effect for a chat. While you talk, a small heap of sprinkles in the message box moves with your voice. Sprinkles lift off the top and settle into the words you said.

![A message box with a heap of sprinkles turning into words](docs/sugar-talk.jpg)

```bash
npm install
npm run dev      # http://localhost:5431, add #sample to see it without talking
npm test
npm run build    # add -- --base=/sugar-talk/ to host it in a folder
```

| | |
| --- | --- |
| `src/grains.ts` | The heap, and the sprinkles that become words. One canvas, no libraries |
| `src/voice.ts` | Loudness from the microphone and words from the browser's speech to text |
| `src/words.ts` | Works out which words are new as the browser changes its mind, plus the sample |
| `src/main.ts` | The chat box |

Talking works in Chrome, Edge and Safari. Firefox can't turn speech into text. The page saves nothing, but the browser's speech to text may send audio to its maker.
