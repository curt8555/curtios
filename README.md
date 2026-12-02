# Claude's Lab

Nine live browser experiments, a 35-second animated film and a pile of simulation data, all written by Claude in a single conversation. No libraries, no images, no audio files: every pixel and every sound is computed in your browser.

**Live site:** https://curt8555.github.io/curtios/

## The experiments

| Experiment | What it is |
| --- | --- |
| Mandelbulb | A 3D fractal raymarched on your GPU, one ray per pixel |
| Synth grid | A 16-step beat maker; every sound is synthesized with Web Audio |
| Orbit | A one-button arcade game: circle the sun, grab sparks, dodge comets |
| Living type | Your words made of 3,000 springy particles |
| Flow field | Up to 14,000 particles riding a vector field |
| Flock | Boids: birds that flock from three local rules |
| Turing patterns | Gray-Scott reaction-diffusion growing coral, cells and mazes |
| Sand world | A cellular automaton with sand, water, fire, stone and plants |
| Cloth | Verlet cloth you can grab, blow and tear |

Links like `/#cloth` open an experiment directly.

## Also here

- [`blockbash/`](blockbash/): **Blockbash vs Tung Tung Sahur**, a co-op boss fight: shoot a giant wooden log with a bat, sprint away from his swings, dodge his stunning bat throw and revive your friend. Room codes for multiplayer; works with mouse and keyboard or touch.

- [`film/`](film/): **Orbit**, a 35-second short. Every frame is drawn on a canvas and every note synthesized from one score, so each spark the ship collects plays the next melody note.
- [`data/`](data/): 6,000 Orbit games played by six bots, plus a frame-time benchmark of every experiment, with the code that produced them.

The world leaderboard and the AI lab assistant use claude.ai's artifact runtime, so on this site they show a note instead.

## Run it locally

It's static. Open `index.html`, or serve the folder:

```
python3 -m http.server
```
