# Peano design concepts

<img width="1471" height="759" alt="image" src="https://github.com/user-attachments/assets/fa6b25f6-44ac-4c19-b72b-ada12577d0da" />

<img width="1458" height="741" alt="image" src="https://github.com/user-attachments/assets/275c152f-6cdb-44eb-8ce6-c2388dedfbdd" />



Two buildless, full-window mathematical design studies:

- **Peano** (`/peano-adaptive/`): a tall rectangular Gilbert curve with viewport-relative subdivision density. Switch between alpha blending and continuous geometry interpolation.
- **Cantor 2D** (`/cantor-adaptive/`): vertically stacked 2D Cantor sets with 2–7 blocks per axis (default 3) and a 4:1 block-to-gap ratio. Two blocks reproduce the 4/9–1/9–4/9 split. Axes combine with AND, and fractional depth fades with alpha. Middle/edge density profiles have linear ramps and a constant middle section from 1/4 to 3/4 of the viewport, with rectangular contours for the 2D modes. Requires WebGL.

Both include eight density patterns, background and foreground colors, opacity, and scroll-position controls. The root page opens Peano.

## Local preview

From this directory:

```sh
python3 -m http.server 4174 --bind 127.0.0.1
```

Open http://127.0.0.1:4174/.

## Checks

```sh
node --test peano-adaptive/geometry.test.mjs
```

Rendering is event-driven, with no idle animation loop. Peano uses bounded cached geometry and viewport culling; Cantor 2D uses a single WebGL draw call with at most five subdivisions per fragment.

The generalized Hilbert (Gilbert) traversal is adapted from https://github.com/jakubcerveny/gilbert under BSD-2-Clause; see `GILBERT-LICENSE.txt`.

Cantor depth ranges from 1 to 5, excluding the fully filled level. Ramp sizing defaults to Each axis; Shorter side uses min(window width, window height). Paired edge ramps span one quarter of that reference length, leaving a flat middle. Top/Bottom ramps span the full reference length and clamp beyond it.

Peano also offers Each axis / Shorter side ramp sizing in both Alpha and Continuous modes. The existing `/peano-adaptive/` URL remains valid.

Stacked Cantor squares include a join gap equal to the first-level internal gap: window width / (5 × blocks − 1). Tile pitch includes this gap, preserving square cells and uniform spacing across joins.

Peano middle/edge profiles also use quarter-length linear ramps and a flat middle (1/4–3/4 with Each axis). Shorter side measures each ramp against one quarter of the shorter window dimension.

Cantor Depth copies (1–8, default 5) stacks perspective-scaled planes tiled across both axes. Distant planes are smaller, dimmer, and scroll proportionally more slowly, visible through foreground gaps. Every plane uses the same viewport-relative subdivision depth. One copy restores the flat view. Rendering remains one event-driven draw call; opaque foreground pixels skip deeper layers.

Cantor perspective converges at the horizontal center, 12% down the viewport. Its default density is finer toward the top to reinforce that depth direction.

Both patterns offer a Middle fade slider (0–100%, default 0%) toward the background in the middle using the same quarter-ramp/flat-middle profile, honoring ramp sizing. Height modes use the vertical profile, width modes the horizontal one, and 2D modes the rectangular center profile. The fade always targets the middle, including edge-fineness modes.

Peano defaults to Curve length fade positioning, restoring the old scroll-driven traversal fade. It uses stable arc progress on the finest uniform reference curve, shared across subdivision levels, so changing geometry does not reset the fade. Window positioning retains the spatial middle fade. Strength defaults to zero in both.

Peano Curve length mode colors traversal progress with an editable 1–4 color palette (default two colors), interpolated in palette order and driven only by scrolling. Window mode retains the separate Middle fade control. Both Alpha and Continuous rendering support the palette.

Peano Window fade is independent of line coloring: it stays available with Curve length colors or Solid color, and applies after rendering in both interpolation modes. Its default remains 0%.

Cantor saved appearance defaults: 2D edges, Each axis, 3 blocks, 3 depth copies, background #000231, pattern #5d0ef5, 50% pattern opacity, and 90% middle fade. Colors were sampled from the supplied screenshot.

Saved Peano defaults: 2D middle, Shorter side, Continuous, Curve length with one color (#6711b6), background #030e31, 100% line opacity, and 76% window fade. Colors sampled from the supplied screenshot. Cantor also defaults to Shorter side.

Peano line Thickness (default 1.00) is measured in finest-cell widths: 1.00 makes the curve exactly fill the densest region, using square caps and miter joins. Line opacity applies once to the finished layer, so thick overlapping strokes do not stack. Background fade (default 0%) tints the background toward the line color (or the curve-length palette by screen height) with the same middle profile as Window fade; the two fades share a 100% budget, and raising one lowers the other. Solid fill in dense interior replaces the curve with a solid fill where density reaches its maximum, snapped to the finest cell grid. Top + bottom, Left + right, and 2D edges reach maximum only along the window edge, so they have no interior to fill.

Peano Frame width (2–50%, default 25%) sets the ramp length as a fraction of the reference length (each axis, or the shorter side). Paired middle/edge profiles use one frame width per side; Top and Bottom ramps span four frame widths, so the default keeps the full-reference ramp. Background fade, Window fade, and the dense interior follow it. Pattern density (0.25–2×, default 1×) scales how many cells fit across the window by changing the curve domain width (1024 units at 1×; the generalized Gilbert curve handles any width). Thickness stays relative to the finest cell, so a lower density gives a coarser pattern with wider lines. Higher densities draw more geometry and scroll more slowly.

Saved Peano defaults (supersede the earlier list): 2D middle, Shorter side, 19% frame width, 1.52× pattern density, Continuous, Curve length with one color (#e8e8e8), background #a3a3a3, 100% line opacity, 0.95 thickness, 15% window fade, 0% background fade, and Solid fill in dense interior on.

Peano geometry builds detail only where it can be seen. Each subdivision level stops at the finest level any nearby point can use for any scroll position in the cache block, so cells under the solid fill stay whole and offscreen cells collapse. The continuous morph solves for its subdivision level with secant steps, falling back to damped fixed-point steps. Tests check that visible geometry matches the full build.

Peano Alpha mode flattens before blending. Each subdivision level is stroked opaque into its own layer, so overlapping thick strokes never stack, then masked by a smooth per-pixel weight max(0, 1 − |3·density − level|). Adjacent weights sum to one, so adding the masked layers cross-fades levels and keeps shared lines fully opaque. Level paths are cached in curve units with the geometry and re-stroked through a scroll transform. Curve-length colors are chosen per band, 128 bands per screen height, matching the palette resolution.

Peano Sparse size (1–32×, default 8×) sets how much larger sparse-end cells are than dense ones: 2^spread, continuous in spread. Geometry has six levels (cells 8–256 units); a point's level is FINEST − spread·(1 − density), and the morph and Alpha blend interpolate fractional levels. The default reproduces the earlier three-level pattern.

Both studies show a placeholder lorem ipsum article (`lipsum.js`, deterministic) that scrolls at normal speed and sets the page height. The pattern scrolls at Pattern speed (0–1×, default 0.01× on Peano, 0.02× on Cantor) relative to the page; Peano stops at the end of its tall rectangle, and Cantor tiles endlessly. The text switches between dark and light for contrast with the background color. Top / Middle / Bottom jump to page positions.

The text column sits inside the side frames and fades across the top and bottom frames, from transparent at the window edge to opaque at the frame's inner edge. Each page publishes its frame size as `--frame-x` / `--frame-y` (Peano from Frame width and ramp sizing; Cantor from its quarter-length ramps). `lipsum.js` keeps a viewport-sized fade mask fixed to the window as the article scrolls.

Saved Peano defaults (supersede earlier lists): Height middle, Shorter side, 20% frame width, 2.00× pattern density, 3.0× sparse size, 0.01× pattern speed, Continuous, Curve length with one color (#ffffff), background #ebe5ff, 100% line opacity, 0.95 thickness, 0% window fade, 100% background fade, and Solid fill in dense interior on.

Shared color presets (`presets.js`) name colors by role, because the roles swap between pages: the Peano curve traces Cantor's open (non-filled) space, and the Peano background plays Cantor's filled blocks. Light: open #ffffff, filled #d9d9d9, 100% opacity, text #15181d (the Peano look). Dark: open #000114, filled #5b594a, 50% opacity, text #eef1f6 (the Cantor look). So Dark gives Peano a #5b594a background with a #000114 curve, and Light gives Cantor a white background with #d9d9d9 blocks. Presets set each page's own controls and fire their input events; Peano also resets its palette to one color. Text color has its own control in place of the automatic contrast switch. A picked preset is remembered in localStorage and carries across both pages; otherwise Peano opens Light and Cantor opens Dark. A preset button stays highlighted only while the controls still match it.

Cantor now defaults to Height middle.

Both studies use Schibsted Grotesk (Google Fonts) for the article and the controls. The Dark preset's open color is #000114, #000231 at 0.4× HSL lightness; Cantor's default background matches it.

The Light preset's filled color, and Peano's default background, is #d9d9d9.

Cantor's Middle fade defaults to 100%.

Peano Curve length coloring: color 1 covers the dense part and its boundary. Across the top and bottom frame strips it fades outward, by screen position, into the color pairs, reaching them fully at the window edge. The selector has Color 1 plus up to three pairs, (2, 3), (4, 5) and (6, 7), set by Color pairs (0–3). Along the curve, by traversal progress (the area covered, so colors stay attached to the curve at every subdivision level), each pair fades from its first color to its second, then switches quickly (the last 10% of its stretch) to the next pair: 2→3 | 4→5 | 6→7 | 2→3 …. One cycle through all pairs spans about W²/9 of area. As the page scrolls, the cycle shifts smoothly along the curve; Color drift sets how many cycles it moves per screen height scrolled (default 0.5, range 0–3). With zero pairs the curve is color 1 everywhere. Presets reset to zero pairs. Side strips (width modes) stay color 1, and modes without a dense interior split the height at the middle. Solid fill and Background fade belong to the dense part and use color 1 only, so a white color 1 on a white background leaves the background white. Sparse size defaults to 3.0×.

Peano Curve shape: Square (the Gilbert curve) or Gosper, the flowsnake on a triangular lattice (`gosper.mjs`). Each Gosper segment is replaced by 7 segments √7 times shorter; replacement keeps a segment's endpoints, so each segment refines on its own toward the level its position asks for, and the curve stays connected at any mix of levels. Between whole levels, a segment's children morph from even spacing along it to their true positions (Continuous); Alpha cross-fades whole Gosper levels. One root island, centered on the tall rectangle, covers it; islands off screen or entirely under the solid fill are skipped. The finest step is 8 curve units, like the square cell, and lines use round joins. Each Gosper level turns about 19.1°, so only one level can be axis-aligned: the level at the sparse edge (from Sparse size), the largest lines, runs along 0°, 60° and 120°, with one direction horizontal.

Peano interpolation has a third option, Single level: the whole curve is drawn at one uniform level, ignoring the density modes, with no morphing or alpha blending. Its size is the sparse-edge cell, set by Sparse size (rounded to a whole level: powers of two for Square, √7 steps for Gosper, where this level is also the horizontally aligned one). Coloring, the solid fill and the fades still follow the frame.

Color time drift moves the curve-length colors along the curve over time, on top of the scroll drift: cycles per minute, 0–10 (0 turns it off). Its offset accumulates, so changing the speed never jumps the colors; while it is on and there are color pairs, the pattern redraws about 20 times a second.

Saved Peano defaults (supersede earlier lists): Height middle, Shorter side, 13% frame width, 1.50× pattern density, 1.0× sparse size, 0.01× pattern speed, Gosper, Single level, Curve length with one pair (color 1 #ffffff; pair 1: #000000, #ffffff), 0.05 color drift, 0.50/min color time drift, background #000000, text #15181d, 100% line opacity, 0.50 thickness, 0% window fade, 100% background fade, and Solid fill in dense interior on.

Presets change colors only: background, the curve or pattern color (Peano's color 1), and text. Color pairs, opacity and every other setting stay as they are. Light: open #ffffff, filled #d9d9d9, text #15181d. Dark: open #000114, filled #5b594a, text #eef1f6. A preset button is highlighted while those three colors match it.

Peano defaults now use two color pairs (pair 1: #000000, #ffffff; pair 2: #ffffff, #000000) and 4.00/min color time drift (slider range 0–10).

Text fade: the lorem ipsum column stays hidden over the outer 80% of the top and bottom frame strips and fades in over the inner 20%, reaching full opacity at the dense part (both pages).

Peano default pairs: pair 1 #9c9c9c, #ffffff; pair 2 #ffffff, #9c9c9c.

Branding (`branding.js`) is the first section of the article on both pages, above the placeholder text: two motifs, each a square figure beside its text. Peano: an order-3 Peano curve (27×27, the classic 3×3 serpentine construction), "Cover more ground — The Peano curve covers an n-dimensional space in finite time." Cantor: a 2D Cantor set (Cantor dust, four levels), "Lightweight performance — The Cantor set has uncountably many points, but its volume is 0." Figures are generated SVG drawn in the text color, so they follow the color presets; they stack on narrow screens. The page switcher reads Peano | Cantor.

The page switcher and settings panels are tooling, so they use quiet neutral grays (panel #1d1e21, selected #3a3c41, sliders #8e9198) instead of accent colors.

In height modes (Bottom, Top, Height middle, Top + bottom) the text column's side margin is independent of the pattern's frame: the pattern varies only vertically, so the text keeps its own width (up to 38rem, with 24px padding). Width and 2D modes still inset the text by the side frame. Both pages.

Cantor layer colors: each depth copy (layer) has its own color, Layer 1 (front, `#line-color`) through Layer 8, shown up to the Depth copies count. The shader blends layer colors by each layer's coverage weight, so equal colors look exactly like the old single pattern color (the default: all #5b594a). Presets set every layer to the preset's pattern color.

Peano default pairs: pair 1 #bca0a0, #ffffff; pair 2 #ffffff, #98a2b9.

- Branding Peano figure: a canvas animation of a 54×54 Peano loop (four order-3 curves, so twice the old density). The line is 0.9 of a cell wide (≈90% fill) in light gray. About 16 s per lap. Each fade step clears what it covers before it is drawn, so overlapping segment ends never stack into dark specks. The trail stays solid for 60% of a lap, then fades out, so each new lap fills in over the fading old one. It animates only while on screen. With reduced motion it shows the full curve, still.

- Branding Cantor figure: ported from the website (modelcorp/website PR 37, `CantorFigure.tsx`). It's a six-level 2D Cantor set, each square keeping [0, 2/5] and [3/5, 1] of each side. Levels fade in coarsest first, one every 375 ms. Each holds, then fades out (coarser levels fainter and slower), so the set seems to resolve; the cycles overlap. It's drawn on a canvas in the text color.
- The Light preset now gives Peano a white background instead of #d9d9d9, as the website does, so no gray shows between the curve's lines. Cantor's light blocks stay #d9d9d9.
- The branding figures have no border box; the Peano animation has no tip dot.
- Peano branding snakes overlap: a new one starts every 0.6 lap.
- The Cantor branding motif is flipped: text left, figure right (stacked figure-first on phones).
- Fixed dark-mode flicker in the Peano background: curve color batches are now stroked in a fixed (key) order. They used to go in first-seen order, which changed as the colors drifted, so overlapping round line ends kept swapping colors.
- Peano branding snakes draw in the text color: full opacity at the head, easing down to 50% within 5% of the time between snakes, held, then fading to 0 before the next snake arrives.
- Peano page: a Cantor window. The Cantor background (cantor.js, window mode via data-window) shows through a full-width band around the Cantor branding motif, 48px past it above and below, moving with the page as it scrolls. It uses Dark preset colors under light text and Light under dark text, no middle fade, and follows the page's density and ramp buttons.
- From the website (modelcorp/website PR 38): the Dark preset draws Peano on navy #000114 (its open color), not olive, so no olive band shows between the lines in the frames. Curve colors use 512 phase steps per cycle (was 96), and the fade toward color 1 across the frame is one smooth gradient over the lines (source-atop), not 16 bands. Together these remove the remaining stepping and flicker as the colors drift.
- Branding laid out as on the website's home page: Cantor first, filling the window between the frames (text left, 360px figure right), then Peano with its figure (160–220px) left of a large headline. The section is wider than the text column (up to 1100px). To keep the text fade mask over it, the article now spans the window and its other children keep the old column width. Below 768px both stack, figure first.
- The Peano square is colored as on the website: the text color at up to 50% opacity under dark text (light theme) and 100% under light text, held, then fading to 0 in 160 small steps. There is no bright head.

- Cantor background drifts right: every layer moves DRIFT_SPEED (0.01 plane widths/s) in its own plane, so on screen the front layer moves fastest and those behind slower (parallax). The earlier fineness wave and its Wave peak slider are gone.
- The Peano page's Cantor window shows 4 layers (WINDOW_LAYERS), subdivided by depth rather than screen position: the front layer is 1 level deep, then 2, 3 and 4. There the pattern is 2× smaller (WINDOW_ZOOM), and all layers share one color and are opaque (nearer layers hide those behind), with contrast against the background multiplied by 0.7 (WINDOW_FALLOFF) per layer of depth.
- The window's pattern has the branding square's shape: each level splits a square into 2×2 blocks 2/5 its size with one 1/5 cut per axis (instead of 3×3 with two cuts), so the layers have 4, 16, 64 and 256 panes.
- In the window, fineness again varies with height, as in the Cantor background, but over the section itself: depth 1 at the band's top and bottom edges, rising to 2.5 (1 + WINDOW_FINENESS) in its middle, the same for all layers. It stays coarse, so the cuts read as vertical lines fading in toward the middle. This replaces the per-layer depths 1–4.
- The window's fineness ramp sets only the x depth. Y is cut a fixed 1 level deep (WINDOW_Y_DEPTH), the same at every height and in every layer, so blocks stay tall and the x cuts read as vertical lines.
- The window's x depth also depends on the layer: one level finer per layer back, on top of the height ramp (now 1 + WINDOW_FINENESS = 2 levels in the middle for the front layer, up to 5 for the back one). Y stays at the fixed 1 level.
- The window now has no subdivision in y at all (WINDOW_Y_DEPTH 0, and no tile edges in y): every block fills the full height, so the pattern is purely vertical stripes.
- The window's depth and color order is flipped: the rearmost layer is the coarsest in x and has full contrast; each layer forward is one level finer and 0.7× the contrast, so the front layer is the finest and faintest.
- The Cantor window is back in front of the Peano frame (no fade into the strips), fainter (WINDOW_OPACITY 0.3 instead of 0.5), and it reaches from the top of the page to just below the section, at least one window height: before scrolling it fills the whole window, and scrolling carries its bottom edge up with the page.
- When the Cantor section is shorter than the window, cantor.js gives it a bottom margin so the Peano motif starts below the stripes' bottom edge (about 48px clear), instead of sitting on them.
- Back to the unflipped order (front layer coarsest and full contrast, each layer back one level finer and 0.7× the contrast; rank = copies-1-layer flips it). The x fineness ramp now spans the whole stripe band rather than the Cantor section: one level finer at its middle than at its top and bottom (before scrolling, the window's top and bottom).
- The x fineness ramp is now 2 levels finer at the band's middle than at its top and bottom (WINDOW_FINENESS 2).
- The x fineness ramp is now linear going down instead of peaking in the middle: depth 1 at the band's top, 3 levels finer (WINDOW_FINENESS 3) at its bottom.
- The window's bottom is now 5 levels finer than its top (WINDOW_FINENESS 5); the mask loop goes up to 8 levels so the back layers aren't capped at 6.
- Stripe opacity now depends on the theme (WINDOW_COLORS): 0.4 in light mode (was 0.3), 0.24 in dark mode.
- Ported from website PR 38 (commits dfcb8c36, 0a04024a, 2a952032):
  - The Peano page frames the Peano motif, not the window: with `data-frame` on its canvas (a selector), adaptive.js draws the curve only in frame strips along that section's top and bottom edges (13% of the shorter window side, at most half the section), moving with the page. Outside the frames is plain background, and the text no longer fades at the window's edges. The top frame starts 48px below the section's top, and the curve fades in over 24px at the frames' outer edges. The window-framing controls (density modes, fades, interior fill) only apply without `data-frame`.
  - The Cantor stripes end at the Cantor section's bottom (WINDOW_PAD 0) and fade out over the bottom 40% of the window height (WINDOW_FADE), so they meet the Peano frame through plain background.
  - The Peano motif is a full screen tall, its content centered between its frames.
- Ported from website 0c73db7a: around the Peano section the frame strips are 24% of the shorter window side (FRAME_RAMP, was 13%), fade toward the text on an eased curve ((1 − t)^2.2, a long soft tail) instead of linearly, and the curve cycles between the pairs' tinted colors without white. The section's padding is 15vmin + 96px / 48px.
- The Cantor stripes take the Gosper colors: each layer uses one of the Peano page's tinted pair colors in turn (white left out), at the same faint opacity, so neighboring layers differ in hue. The tints stand out more than the gray did, so stripe opacity drops to 0.22 in light mode and 0.16 in dark.
- The front stripe layer is gray again (the theme's ink, #d9d9d9 / #5b594a); only the layers behind take the Gosper tints.
- The stripe layers now use shades of blue-purple instead of gray and the Gosper tints: one per layer (WINDOW_COLORS inks), brighter in dark mode, at the same 0.22 / 0.16 opacity.
- Light-mode stripes are bluer (#7f9ae0, #8c95dc, #6c8fda, #8aa4e8), and the stripes are stronger toward the band's top (topBoost): twice as strong at the top in light mode, 1.6× in dark, easing to 1× at the bottom.
- The stripes' fade now starts a third of the way down: they fade out over the band's bottom two thirds of the window height (WINDOW_FADE 0.67, was 0.4), so they are already fading behind most of the text.
- Instead, the stripes now fade across the whole band, starting right at the top of the page and reaching nothing at its bottom (WINDOW_FADE is gone).
- Ported from website 7f056f37: the Peano section's frames have crisp outer edges (no 24px fade-in), and their curve moves at a third of the page's scroll speed (parallax) instead of with the page.

- Settings panels hidden on both pages (the controls stay in the HTML with their default values, so the renderers read them as before). Light or dark now follows the system setting instead of the panel's preset buttons.
- A Light/Dark toggle stays on screen (top right, both pages). A theme picked there carries over between pages; until one is picked, the page follows the system setting.
- Peano slide: the figure's line is a full cell wide (was 90%), so neighboring lines leave no gaps. New copy: "Leave no gaps."
- The Cantor tab is gone from the nav; the Cantor page is still at /cantor-adaptive/.
- Frame curve tints are twice as saturated (#cd8f8f, #849acd; were #bca0a0, #98a2b9).
- The nav (the lone Peano tab) is gone from both pages.
- Cantor figure animation (branding.js): the Cantor ladder (rows, each keeping the outer 2/5 of the row above) starts with a few rows, compresses in y while the row gaps close, slides up out of the box until only vertical lines (level 5) remain, then splits in y level by level into the 2D Cantor set, holds, fades and loops (~11s, no pause at the start, the y split over 4s, starting while the slide is still settling). Every movement eases in and out (smootherstep) and the phases overlap, so nothing moves linearly in time. Reduced motion shows the final 2D set.
- Cantor figure ends with a 3D flip: the 2D set, as a slab as thick as the ladder's first bar, tips back about its top back edge in perspective (eye at the bar's middle height, 2.6 box-widths away) until seen edge-on as a bar at the top; faces lit from the viewer, drawn far to near. Loop ~13s.
- The flip's depth grows with it, from 0 to the bar thickness, so it is invisible as the flip starts.
- The flip's faces fade along the depth: side faces go from their shade at the front edge to 20% of it at the back; back faces stay at 20%.
- Over the flip's second half, that along-the-stick fade crosses over to a fade by how deep each whole stick lies (near the hinge full, far edge 20%).
- Last, the flipped bar settles: far sticks grow to full bar height and spread into the gaps (each to its column plus half of each neighboring gap; the nearest row keeps its columns), so the bar fills. Loop ~14s.
- Cantor loop is now seamless (~13s, no fade): it starts with the ladder rows spread far apart (only the top bar shows), they rush in, and the flipped bar settles back into exactly that first frame (depth fade lifting as it settles).
- Add `?cantor-t=<seconds>` to a page URL to freeze the Cantor figure at that moment.
- Rows fade into view from the bottom as they come in (the fade lifts by ~3.8s), and the 3D flip and settle are faster (flip 1.7s, settle 1.6s; loop ~11.6s).
- Row spacing shrinks geometrically, so the first rows come in fast.
- Rows coming in, the ladder sliding up and the flip gather speed more gently (smootherstep of u^1.6); the flip starts 0.2s earlier to make room.
- No dwell on the single bar: the second row starts at the box's bottom edge, the rows come in with the regular ease from t=0, and the loop has no hold.
- The bottom fade no longer lifts separately: it shrinks toward the bottom edge as the rows come in, gone when they are in.
- The ladder starts sliding up at 1.4s (was 2.2s), while the rows are still coming in.
- Cantor loops overlap: after the first, each starts 0.9s before the last bar has settled, so new rows come in while it settles (period ~10.4s). `?cantor-t=` now takes global time (past 10.4s shows the overlap).
- The ladder starts sliding up at 0.8s, well before the rows have all come in.
- No jump where the 3D part starts or where loops hand over: both parts draw through the same off-screen layer, 3D corners snap to whole pixels at those moments, and the settling bar lands on the next loop's (already moving) first bar. Checked pixel-identical across both switches.
- The y split starts at 3.4s (was 4.2s), while the ladder is still sliding up.
- The flip angle eases in more gently (smootherstep of u^2.8 over 2.3s from 8.0s) and peaks faster (~138°/s, was ~111°/s).
- In light mode the Cantor figure is solid black (was the text color at 60%).
- During the flip the slab also spins a quarter turn in its own plane, with the flip's easing. Fixed the y split ending with a half-open 6th level, so the 2D set is the same in x and y (and looks the same turned a quarter).
- While sliding up, the rows above the vertical lines thin to nothing (from 0.3s, sooner than the slide) and the slide only goes half as far, so the ladder seems to compress away.
- The Cantor canvas reaches 25% past each side of its box (margin box unchanged; .lipsum clips sideways overflow), so the 3D flip is no longer cut off; the flat part stays clipped to the box.
- The first y cut rolls in from the bottom edge up to the middle (3.4–5.2s), slowing as it comes (eased out) while it widens to 1/5.
- The flip now spins 135° (was 90°): the set lies on the diagonal, so seen edge-on its sticks spread evenly across the bar instead of leaving big holes. Sticks settle into cells between neighbouring stick centres, stretched to the full width, and their side shading lifts as they settle so the bar ends the text color.
- Loops overlap more (NEXT_EARLY 1.6s, period 9.7s), so the next loop's rows show from the bottom just as the flip lands. The settling bar's target is clipped to the box like the ladder it hands over to.
- The 3D-to-bar ending is now a plain alpha cross-fade (9.9–11.3s): the edge-on slab fades out as the solid bar fades in, instead of the sticks morphing and spreading into the bar. The settle geometry, cells and shading lift are gone.
- Orange accent (rgb 242,120,40): the first row is orange, shading to the text color by the bottom of row 3; the gradient is pinned to the rows, so it compresses with them and disappears as they thin. The 3D slab's sides are orange too, so it lands and fades into an orange bar, the next loop's first row.
- During the flip the 2D set also shrinks to 1/√2 and the view eases from perspective to orthographic, so edge-on the 135°-turned slab is exactly the box's width and the bar's height.
- The slab-to-bar fade is much faster (10.1–10.5s, around the landing at 10.3s); the next loop still starts at 9.7s (PERIOD fixed). The Cantor squares (front faces) are drawn after all sides, so neighbours' orange sides no longer cover them while it turns.
- The slab-to-bar fade sweeps up from the bar's bottom edge (a soft ramp, WIPE_SOFT = 0.6 of the bar's height), the slab masked by the complement so the two still add up to opaque.
- Accent gradient now goes orange → violet → text color, mixed in OKLab (no muddy RGB midpoint). Per theme: dark uses a softer orange rgb(238,150,96) and light violet rgb(178,160,232); light uses rgb(226,110,40) and violet rgb(128,92,206).
- Cantor colors are less saturated: SATURATION = 0.7 scales the orange's and violet's OKLab chroma, keeping lightness and hue (dark: orange 220,159,123, violet 176,165,215; light: 205,125,83 and 124,103,181).
- The Cantor animation plays 30% faster (SPEED = 1.3): a loop now takes about 7.5s instead of 9.7s. The timeline constants and ?cantor-t stay in animation seconds.
- The violet in the Cantor gradient leans blue (hue turned 18°, toward periwinkle) to sit with the navy background and cool text: dark via 157,167,238 (161,169,219 after SATURATION), light via 96,103,216 (101,110,188).
- The background stripes (cantor.js window band) shift from their blue-purple inks to the Cantor figure's muted orange going down the band (WINDOW_COLORS warm: #dc9f7b dark, #cd7d53 light), from 5% down to fully by 55%, while still fading out as before.
- Stronger orange in the background stripes: warm is #eb9560 dark / #dc7a45 light, and the stripes are up to 1.6x as strong where they are orange. The Cantor figure's colors are fainter still: SATURATION 0.5 (was 0.7).
- Cantor figure colors fainter again (SATURATION 0.35). The slab's sides start the text color and turn to the accent only late in the flip (SIDE_WARM 9.3–10.3s), so the orange arrives as it lands.
- The Cantor figure has one fewer subdivision level: X_LEVELS = Y_LEVELS = 4 (was 5), so the ladder has 4 rows above the vertical lines and the 2D set ends at 16×16 pieces.
- The Cantor figure is one color again (the text color; black in light mode): CANTOR_COLOR = false turns off the accent row, gradient, and colored slab sides. The accent code stays, switched off. The background stripes keep their orange.
- Background stripes' orange back to the fainter level: warm #dc9f7b dark / #cd7d53 light, no extra strength where orange.
- Performance: the Peano frame curve (adaptive.js) walks and draws only the on-screen parts of its frame strips, and nothing (no redraw timer either) while neither strip is on screen; per redraw ~8–10 ms before, now ~0.1 ms at the top of the page and ~3–5 ms with the strips in view. The background stripes (cantor.js window mode) render at 1/8 vertical resolution (WINDOW_ROWS), full resolution across, stretched by the browser: GPU time per frame ~7 ms → ~1.7 ms, same look. Their clip-path is set only when it changes.
- Cantor figure: plays from the flip (FLIP[0]): the page opens on the flat 2D set, which tips up into the bar, then the ladder comes in. 2x faster (SPEED 1.3 → 2.6). The slab depth already grows from 0 with the flip (THICK·flip).
- Cantor figure: the flip spins counterclockwise (SPIN −135°).
