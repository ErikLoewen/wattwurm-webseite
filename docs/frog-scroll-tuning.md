# Frog scroll tuning

## Quick start

To visually adjust the frog, normally edit only:

`src/features/frog-scroll/config/frogScrollTuning.js`

Keep phase values in ascending order. Run the frog tests after changes.

## Pose corrections

Each pose has `real` and `sketch` corrections:

- `flipX`: mirrors only that image layer horizontally.
- `flipY`: mirrors only that image layer vertically.
- `xPercent`: moves the layer horizontally by a percentage of its box.
- `yPercent`: moves the layer vertically by a percentage of its box.
- `scale`: corrects the layer asset size.
- `rotateDeg`: rotates only the layer.

Mirror the jumping frog:

```js
jumping.real.flipX = true
jumping.sketch.flipX = true
```

Make falling larger:

```js
falling.real.scale = 1.18
falling.sketch.scale = 1.19
```

Move the sketch falling pose downward:

```js
falling.sketch.yPercent = 3.5
```

The real and sketch corrections should keep their silhouettes aligned during the crossfade.

## Route positions

Route `x` values are fractions of scene width. Start and apex `y` values are fractions of hero height. Descent and landing `yInLandingSection` values are fractions of the second section height.

```js
landing.x = 0.08
landing.yInLandingSection = 0.84
apex.y = 0.68
```

These move the landing left, move it lower, and move the apex upward.

## Phase timing

Phase boundaries are normalized scroll progress from `0` to `1`:

- `standingEnd`: standing hold ends.
- `anticipationEnd`: crouch ends and takeoff begins.
- `jumpEnd`: rising ends at the apex.
- `realFallEnd`: early real-style fall ends.
- `styleBlendEnd`: real-to-sketch blend ends.
- `sketchFallEnd`: falling ends and landing starts.
- `landingEnd`: landing squash ends.
- `finalEnd`: final hold ends and must remain `1`.

Boundaries must stay strictly ascending. Moving one changes the duration of both adjacent phases.

## Z-index

`zIndexByPhase` controls the frog layer from normalized progress. Reverse scrolling restores the matching value automatically.

Important page layers are approximately: hero background `1`, gradient `2`, XOR canvas `4`, person `5`, caption `6`, frog default `7`, editable elements `10`, and selection UI far above normal content.

- `3` puts the frog behind the XOR canvas.
- `7` puts it above the caption and below editable text.
- `12` puts it above normal editable hero text.

An ancestor stacking context can change the final ordering. Debug and selection overlays remain above normal content.

## Motion tuning

- `scaleX` and `scaleY` squash or stretch the full actor.
- `routeScale` makes the full frog appear closer or farther away.
- `rotationDeg` rotates the full actor along the route.

Layer `scale` corrects mismatched image assets. Route scale changes the full frog’s perceived depth. Squash scale temporarily deforms the full actor.

## Responsive profiles

- `desktop`: viewport width is at least 768px.
- `narrow`: viewport width is below 768px.
- `shortLandscape`: aspect ratio is above 1.5 and height is below 600px; this overrides width selection.

Each profile owns actor size plus start, apex, descent, and landing positions. `edgeClearancePx` keeps the measured actor inside scene edges.

## ScrollTrigger

`scrollTrigger.start`, `end`, and `scrub` control the scroll binding. Start and end must be non-empty strings. Scrub is a boolean or a non-negative number.

## Safe workflow

1. Change one value.
2. Run `npm run dev` manually.
3. Reload or use the feature refresh path.
4. Test forward scrolling.
5. Test reverse scrolling.
6. Test at least one narrow viewport.
7. Run the frog tests before committing.

## Troubleshooting

- Wrong facing direction: change the pose layer’s `flipX` or `flipY`, not route values.
- Frog jumps in the wrong direction: adjust route `x` points; flipping a layer does not change travel.
- Pose too large during crossfade: compare real and sketch layer `scale` values.
- Silhouettes do not align: tune `xPercent`, `yPercent`, `scale`, and optionally `rotateDeg` for that pair.
- Hidden behind the person: raise the phase z-index above the person layer.
- Above editable text: keep the phase z-index below the editable layer.
- Landing outside the section: reduce landing fractions or increase `edgeClearancePx`.
- Horizontal overflow: reduce actor size or route `x`; keep edge clearance enabled.
