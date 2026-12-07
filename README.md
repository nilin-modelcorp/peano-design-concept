# Peano design concepts

A local, buildless website design study with two linked pages:
- `index.html`: Peano curve; navy and citron, continuous recursive line.
- `cantor.html`: Cantor set; pale gray and rust, successive removal of middle thirds.

Both include an iteration slider and replay control. Reduced-motion preferences are respected. Typography uses Google Fonts with local system fallbacks. No backend or dependencies.

Preview from this directory: `python3 -m http.server 4174 --bind 127.0.0.1`

The Peano rendering is a finite L-system approximation, with 9^n vertices on a 3^n × 3^n grid. Cantor stages retain 2^n intervals of length 3^-n. These are design studies rather than production site pages.

The portrait study now uses a generalized Hilbert (Gilbert) traversal of the entire rectangle, rather than a stretched or tiled Peano curve. Adapted from https://github.com/jakubcerveny/gilbert under BSD-2-Clause (GILBERT-LICENSE.txt).

The main page is now a bare scrollable strip. Only visible recursion branches are generated from a fixed 32 × 2^40 grid; browser scroll coordinates are rebased for long sessions. An orange ball follows the traversal as you scroll; its path distance is proportional to scroll distance.

Scroll-driven ball: path distance is an absolute function of rebased scroll position (32 CSS path pixels per scroll pixel). No clock, idle animation, or offscreen reanchoring. Reverse scrolling retraces the same path. The camera follows at viewport edges when needed to retain visibility.

Five scroll-linked balls are distributed from near the top to near the bottom. The strip is half its previous width, regenerated on a 16-column grid with equal x/y spacing. All balls share the same scroll-to-path ratio (16 path pixels per scroll pixel).

Width (80–480 px) and fineness (8/16/32/64 columns) sliders control repeated strips filling the viewport. Each strip keeps equal x/y spacing and five scroll-linked balls. Geometry is rendered once per update into a reusable tile, then copied across the width. Fade and cutoff remain measured along path length.

Routes: `/peano/` hosts the scrollable curve (still the generalized Hilbert construction); `/cantor/` shows the middle-third Cantor set along x with stages 0–N stacked vertically. Cantor controls adjust maximum subdivision level and row spacing. `/` redirects to `/peano/`.

`/peano-adaptive/` is a separate full-width, 16:1 tall rectangular adaptive traversal. Eight density fields choose recursive leaf size: bottom, top, height middle, top+bottom, width middle, left+right, 2D middle, and 2D edges. It uses the Gilbert recursion with variable stopping depth and orthogonal connections through shared leaf boundaries. The cell sizes change in discrete subdivision steps, not by stretching the geometry. Top/Middle/Bottom controls navigate the finite rectangle. All eight modes were checked for full area coverage, leaf adjacency, and orthogonal path segments.

Adaptive density fields are viewport-relative: vertical density uses `(worldY - viewportTop) / viewportHeight`. Scrolling recomputes local subdivisions, keeping the chosen fine/coarse distribution fixed in screen space; offscreen geometry stays coarse but connected.

Subdivision interpolation uses opacity: for a local fractional level r, neighboring levels floor(r) and ceil(r) have complementary linear weights. Four connected recursive traversals are blended additively, with 64 alpha buckets for rendering. This crossfades coarse and fine paths rather than morphing a single path; density remains viewport-relative and 2D contours remain rectangular.

The Alpha / Continuous toggle selects opacity blending or one geometrically interpolated path. Continuous mode matches subdivision levels by traversal progress, samples their combined vertex parameters, and blends the corresponding coordinates by local fractional level. Integer levels preserve their path corners; transitional levels can have slanted segments. No time-based animation is used. All eight modes and continuity across an integer level were checked.

Continuous morph cleanup: density is solved against the displayed morphed position instead of the hidden finest path, preventing fine-scale density wobble on coarse edges. Visible path chunks are simplified to a maximum 0.65 CSS-pixel deviation to remove residual subpixel bends while retaining larger turns.

Performance pass: a single bounded overscan cache shares subdivision layers and typed-array morph correspondences between both renderers. Continuous rendering culls offscreen samples and avoids allocating arrays inside its iterative solver. Alpha paths are allocated only for used opacity buckets. Rendering remains event-driven (no idle animation loop), coalesces scroll/resize events with requestAnimationFrame, and pauses scheduled work while hidden. No new dependencies.

Local Node geometry-only benchmark, 20 measured moving-view samples after 4 warmups, center mode: desktop median 18.8 → 3.2 ms; narrow viewport median 41.6 → 6.8 ms. These exclude canvas paint and are not browser FPS guarantees. Before/after geometry comparisons across 8 modes × 3 scroll positions (including cache boundaries) differed by at most 0.000031 grid units. Regression checks: `node --test peano-adaptive/geometry.test.mjs` from the repository root.

`/cantor-adaptive/` adds vertically repeated full-width square Cantor dust. Each axis retains [0,4/9] and [5/9,1], removing the middle 1/9; the 2D product retains four corner squares. Window-relative density selects a fractional depth from 0 to 5. Alpha mode blends successive levels; Continuous mode grows the newest gap from zero to 1/9. Includes eight density fields, color pickers, and pattern opacity. A small WebGL fragment shader evaluates the set directly, with one draw call per scroll/control/resize update, at most five subdivisions per fragment, capped device pixel ratio, and no idle render loop. Requires WebGL.

Cantor axis combination: AND retains points surviving both independent 1D constructions (Cantor dust); OR retains points surviving either axis, restoring detail within the cross-shaped dark bands. Axis masks are combined after recursion, so a removed x interval does not prematurely stop y subdivision. Mix is initially selected at 50% OR; its slider blends the AND and OR masks.
