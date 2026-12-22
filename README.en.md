# Baand

[فارسی](README.md)

[![Baand in English: the plane from Rome has no gate, and the free gates are green on the map, the panel and the gate plan](docs/screenshots/home-en.webp)](docs/screenshots/home-en.webp)

A live control room for Morvarid (مروارید, "pearl"), a fictional island airport. 22 gates, two runways and 266 aircraft a day. Drag a
flight to another gate, send fog over the north runway, and replay the whole day.

`Baand` (باند) is Persian for runway. The airport, the airlines and the flights are invented.

## Run it

Needs Node.js 20.9 or newer.

```bash
git clone https://github.com/hamidshaikhy/baand-airport.git
cd baand-airport
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` then `npm start` | Production server |
| `npm run export` | Static site in `out/`, ready for any host |
| `npm run export -- /apps/baand` | The same, for a sub path such as Macfolio's `/apps/baand` |
| `npm test` | Simulation tests (needs Node.js 22.6 or newer) |
| `npm run typecheck` | TypeScript check |

No API keys, no server and no network calls while it runs.

## How it works

- **The day is a function.** `simulate(day, log, now)` plays all flights from 05:30 to midnight in a few
  milliseconds. The log holds everything a person did, with the minute it was done. Replay, undo and "what if"
  questions are the same function with a different log, so nothing is recorded frame by frame.
- **Conflicts come from the simulation.** Runway spacing, pushback, one-way taxi lanes, the departure queue and
  the holding bay all take time. When fog closes a runway, delays spread from there by themselves.
- **Suggestions are tried out.** Every option in the side panel is one more run of the simulation, compared with
  the plan you have now.
- **Every aircraft is only passing through.** It comes from one city, stops here, goes on to another and flies home at
  the end. The interface calls it by the city it comes from.
- **Good spots are green everywhere.** Select an aircraft that has to wait and the free gates light up in the side panel,
  on the map and in the gate plan. All three can be used to move it.
- **Movement is a function too.** `pose(outcome, track, minute)` returns the place, heading, height and nose angle
  of an aircraft at any minute, forwards or backwards.
- **Pictures are rendered, movement is drawn.** The airport is five renders of one 3D scene (dawn, day, evening,
  dusk, night) that cross-fade. Aircraft, bridges and trucks are sprite sheets from the same scene, drawn on a
  plain canvas with the airline colour added in the browser.

## Where things are

```
src/lib/airport.ts         the airport in numbers, shared with the 3D scene
src/lib/sim/schedule.ts    airlines, cities and the flight day
src/lib/sim/engine.ts      the simulation
src/lib/sim/advise.ts      other gates and the suggested plan
src/lib/sim/motion.ts      where every aircraft is at any minute
src/lib/sim/sim.test.ts    one aircraft per gate, runway spacing, nobody touches, the past never changes
src/lib/map/               camera, sprites, light, fog and ground vehicles
src/lib/store.ts           clock, log and selection
src/lib/i18n.ts            all text in English and Persian
src/components/            interface
src/components/Guide.tsx   first-visit card, help and the practice round
public/media/              renders
docs/screenshots/          pictures of the Persian README
tools/render/              the Blender scene that made every image
```

To change the traffic edit `src/lib/sim/schedule.ts`. To change the rules edit the constants at the top of
`src/lib/sim/engine.ts`.

## Keyboard

Space plays or pauses, arrows pick a flight and move it to the next free gate, `F` sends fog, `P` suggests a plan,
`Ctrl Z` takes back the last move, `L` returns to live. The full list is behind the question mark in the header,
together with a practice round that walks through one foggy afternoon.

## The renders

`tools/render` needs Python 3.13 with `bpy`, `opencv-python-headless`, `cairocffi` and `numpy`:

```bash
cd tools/render
python geo.py && python ground.py        # numbers and painted ground
python scene.py gold night day dusk dawn # the airport, once per hour of light
python scene.py night hard && python blend.py  # soft floodlights for dusk and night
python sprites.py planes                 # aircraft, shadows, colour masks
python sprites.py bits                   # bridges and trucks
python convert.py                        # WebP files in public/media
```

## Browser storage

The chosen language is kept under `baand-lang`, and `baand-seen` remembers that the first-visit card was shown. Nothing else is kept:
opening the page again starts the day at 16:40.

## Made by

[Hamid Shaikhy](https://hamidshaikhy.vercel.app/) · [GitHub](https://github.com/hamidshaikhy) · [LinkedIn](https://www.linkedin.com/in/hamid-shaikhy/)
