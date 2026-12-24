# Case study: an animated mascot that costs almost nothing

The widget runs all day on the desktop, and its first requirement was to stay light. The owner
had moved away from Rainmeter because it kept freezing. The mascot is the widget's personality,
so it has to look alive. This document records how those two goals clashed, how the conflict
was measured, and the design rules that came out of it. Follow these rules when you add a mood,
an effect or a new kind of animation.

## The symptom

The acceptance gate (`benchmark/idle-gate.ps1`) leaves the release build running for one hour
and then samples the last 60 seconds. The first real run, with São Paulo configured and the
cloudy mascot on screen, gave:

| Metric | Result | Target |
|---|---|---|
| RAM, private working set of the whole tree | 56.6 MB | under 100 MB |
| CPU, last 60 s | about 0.74 of one core | near 0% |

RAM passed. CPU did not: a widget that nobody is looking at was using three quarters of a core.

## Investigation

**1. Which process?** `benchmark/visible-cpu.ps1` breaks the CPU down by process type. The Rust
shell used 0.1% of one core. The WebView2 GPU process used 52% and the renderer used 25%. The
cost was in drawing, not in our code's logic.

**2. A false lead: the occluded window.** A second run on the debug build gave 0.5%. A
screenshot showed why: the widget sits at the bottom of the window stack, other windows covered
it, and WebView2 stops painting a window that is fully covered. From then on every measurement
forces the widget to be visible: the script shows the desktop for the whole sample, which puts
the widget on top through the Win+D watcher. Without that control, the numbers depend on where
the owner's other windows happen to be.

**3. A/B test with the widget visible, 30 s:**

| Variant | CPU, % of one core |
|---|---|
| As shipped (looping CSS body bob and shadow) | 54.8 |
| Looping animations disabled, everything else unchanged | 7.6 |

## Root cause

The mascot had four `animation: ... infinite` rules: the body bob and the floor shadow on every
mood, and the rays and glow on the sun. They animate `transform` and `opacity` on elements inside
an SVG. Chromium cannot hand those to the GPU compositor, so it repaints the SVG on every frame.
In a transparent, frameless window, each repaint also means composing and presenting the whole
window. The result is 60 frames per second, all day, for a 4 px bob.

The same review found three effects that were "random" but almost never stopped:

- raindrops spawned every 90-380 ms;
- five night stars, each on its own 0.4-2.6 s timer with a 0.6 s fade;
- the sun's float, glow and rays, each on its own timer, often overlapping.

Random timing does not help when the timers overlap so much that something is always moving.

## Design rules (binding for future changes)

1. **No looping animations.** No `infinite` in CSS and no `iterations: Infinity` in the Web
   Animations API. A test in `src/mascot/mascot.test.ts` reads `mascot.css` and fails on
   `infinite`. This was already the owner's original brief: "random logic, never a loop".
2. **One motion budget for ambient moves.** Float, sun glow, sun rays and night stars are entries
   in a single `ambient` list. One random slot every 8-18 s plays one of them. A mood with more
   effects therefore moves no more often than the plain cloud. To add an ambient effect, push it
   onto that list and never give it its own timer. A test caps the number of moves at one per 8 s
   for the sun and the night.
3. **Character beats keep their own timers.** Blinks, glances and the per-mood reactions (giggle,
   "hmm", tear, yawn or doze) are what make the mascot feel alive, so they stay independent. They
   are short (0.08-0.4 s). Glances moved from every 1.2-4.5 s to every 2.5-7 s, because each one
   repaints for 0.38 s.
4. **Weather effects come in bursts.** Rain falls in 2-5 s showers with 4-12 s dry pauses, and
   all stars twinkle together as a single ambient move. A test checks for a dry pause of at
   least 4 s.
5. **Measure visible, per mood.** Any change to the mascot gets a `benchmark/visible-cpu.ps1` run
   for each mood it touches, compared with the table below. A number from a covered widget is
   not a measurement.

## Results

Widget visible, 60 s per mood, debug build (the WebView2 cost is the same as in release), %
of one core:

| Mood | Looping CSS | Random one-shot moves | Motion budget (current) |
|---|---|---|---|
| nublado | 54.8 | 17.9 | 10.3 |
| sol | not measured | 19.2 | 11.6 |
| noite | not measured | 26.6 | 12.6 |
| chuva | not measured | 30.7 | 17.8 |

The current worst case (rain, visible the whole time) is about 18% of one core. When other windows cover the widget, the cost is close to zero.

The 1 h gate on the final release build: 54.6 MB private RAM and 0.74% of the machine over the
last 60 s, down from 4.63%.

## Related decisions

- **RAM target raised from about 80 MB to under 100 MB.** About 86-90 MB of the tree is the WebView2
  runtime itself: browser, GPU, renderer and utility processes. The Rust shell uses about 4 MB. Any
  WebView-based widget pays that floor, so the target now measures what the project controls. See
  `benchmark/RESULTS.md` for the per-process numbers.
- **Like-for-like benchmark.** The Python comparison app (`benchmark/app.py`) loads the same
  `dist/index.html` with the same city, so both apps draw the same widget.
- **Menu and themes add no idle repaint.** The widget menu has one 0.12 s fade-in when it opens, and
  themes are plain CSS variables. Neither animates afterwards.

## How to reproduce

```
npm run dev                                   # Vite dev server for the debug build
powershell -File benchmark/visible-cpu.ps1 -Exe src-tauri/target/debug/weather-forecast.exe
powershell -File benchmark/idle-gate.ps1 -Exe src-tauri/target/release/weather-forecast.exe -Minutes 60
```

To measure one mood, temporarily set `lastMood` in `src/ui/widget.ts` (`paint()`) to that mood,
then revert it.
