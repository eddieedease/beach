# Somewhere Warm

A small, peaceful island in your browser. Walk along the beach, explore a bit, and take a dive between the fish. No score, no timer, and you never run out of breath.

![Sunset over the sea, with a jetty and seagulls](docs/sunset.jpg)

![A stone arch on the reef, surrounded by coral](docs/reef.jpg)

## Visit

Download [`index.html`](index.html) and open it in a desktop browser with WebGL. Everything is in that one file, so it also works offline.

## Controls

| Key | What it does |
|---|---|
| Mouse | Look around |
| W A S D or arrow keys | Walk and swim |
| Shift | Go faster |
| Space | Jump, or swim up |
| C | Dive down |
| E | Lie down in the hammock |
| T | Change the light: midday, golden hour, sunset, starlight |
| M | Sound on or off |
| Esc | Pause, and see what you have found |

Just walk into the sea to start swimming, then look down and swim forward to dive. There are 14 small things to discover. Starlight at the waterline is worth a visit.

Touch controls are included for phones and tablets, but have not been properly tested yet.

## Build

You need Node 18 or newer.

```bash
npm install
npm run build
```

This bundles `src/` and three.js into `index.html`.

| File | What is in it |
|---|---|
| `src/core.js` | Island shape, waves, shared shaders and mesh helpers |
| `src/land.js` | Sand, palms, jetty, camp, crabs and gulls |
| `src/sea.js` | Sky, water, underwater light and time of day |
| `src/reef.js` | Coral, fish, turtles, ray and dolphins |
| `src/audio.js` | Surf, gulls and crickets, all synthesised |
| `src/main.js` | Movement, discoveries and the main loop |
| `src/page.html` | Start and pause screen |

The models, textures and sounds are all generated in code. The landscape is drawn with [three.js](https://threejs.org), and the whole thing was made with [Claude Code](https://claude.com/claude-code).
