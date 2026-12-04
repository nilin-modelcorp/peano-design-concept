# Studies in recursion

A local, buildless website design study with two linked pages:
- `index.html`: Peano curve; navy and citron, continuous recursive line.
- `cantor.html`: Cantor set; pale gray and rust, successive removal of middle thirds.

Both include an iteration slider and replay control. Reduced-motion preferences are respected. Typography uses Google Fonts with local system fallbacks. No backend or dependencies.

Preview from this directory: `python3 -m http.server 4174 --bind 127.0.0.1`

The Peano rendering is a finite L-system approximation, with 9^n vertices on a 3^n × 3^n grid. Cantor stages retain 2^n intervals of length 3^-n. These are design studies rather than production site pages.

The portrait study now uses a generalized Hilbert (Gilbert) traversal of the entire rectangle, rather than a stretched or tiled Peano curve. Adapted from https://github.com/jakubcerveny/gilbert under BSD-2-Clause (GILBERT-LICENSE.txt).

The main page is now a bare scrollable strip. Only visible recursion branches are generated from a fixed 32 × 2^40 grid; browser scroll coordinates are rebased for long sessions. An orange ball advances at 46 CSS pixels per second along the traversal, interpolating each unit grid edge. If scrolling or motion carries it outside the viewport, it is repositioned onto a visible part of the path. This visibility adjustment is separate from constant-speed motion.
