# Sugar Talk

Talk, and your voice shakes sprinkles onto a frosted cake. Stop, and they roll into place and spell what you said. Then send the cake to someone.

![A pink cake that says happy birthday Mia in sprinkles](docs/cake.jpg)

## Run it

```bash
npm install
npm run dev      # http://localhost:5431
npm test
npm run build
```

To host it in a folder of a website: `npx vite build --base=/sugar-talk/`

To film it, run `npm run dev`, open `/?record` and press R to start and stop. The recorder is never part of a build.

## How it works

| | |
| --- | --- |
| `src/voice.ts` | Loudness from the microphone and words from the browser's speech to text, at the same time |
| `src/letters.ts` | A single-line alphabet drawn for sprinkles, and the layout that fits words into a circle |
| `src/physics.ts` | Every sprinkle is a stiff rod that falls, lands, piles up and rolls |
| `src/link.ts` | Packs the words, the frosting and the loudness of your voice into the link |
| `src/scene/` | The cake, the piping, the shaker and the soft window light, all made in code |

## Good to know

- Talking works in Chrome, Edge and Safari. Firefox can hear you but can't turn speech into text, so it asks you to type the words after.
- The page itself saves and uploads nothing. The browser's own speech to text may send audio to its maker (Chrome uses Google's servers).
- Anyone with a cake's link can read its message, because the message is in the link.
- It needs HTTPS or localhost for the microphone.
