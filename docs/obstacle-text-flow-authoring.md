# Obstacle Text Flow Authoring

## Feature Boundary

`obstacle-text-flow` lets canonical text opt in to obstacle-aware layout. The source DOM remains the source of truth. The feature owns discovery, Spatial registration, pair tracking, diagnostics, debug geometry, and generated visual output.

Spatial Core does not know about Pretext or text-flow behavior. Editable Elements, overlap hooks, font controls, XOR rendering, and debug overlay behavior are consumed through their existing public APIs.

## Public API

`initObstacleTextFlow({ root, spatial, window, document, pretextAdapter })` returns:

- `refresh({ reason })`: rediscover declarations, reread canonical content and typography, update Spatial participation, and resync layout state.
- `scheduleUpdate({ reason })`: schedule existing Spatial items for a Spatial refresh.
- `getDiagnostics()`: return read-only diagnostics for declarations, preparation, Spatial pairs, and container state.
- `getDebugSnapshot()`: return read-only debug data for the existing debug overlay.
- `renderDebug({ enabled, hostElement, showLabels })`: render or clear optional feature-owned debug geometry.
- `destroy()`: unregister Spatial items, remove generated output, disconnect observers and listeners, clear pending work, and restore source visibility.

`destroy()` is idempotent. Calling scheduling APIs after destroy is inert.

## Declarative Markup Contract

Text-flow containers use a stable ID:

```html
<section data-obstacle-text-flow-root="article-copy">
  <p data-obstacle-text-flow-source="article-copy-source">
    Canonical article text stays here. This DOM remains the source of truth.
  </p>
</section>
```

Obstacles use a stable ID:

```html
<figure data-obstacle-text-flow-obstacle="hero-image"></figure>
```

Optional grouping limits which containers and obstacles can affect each other. If either side has no group, it can match any group.

```html
<section data-obstacle-text-flow-root="article-copy" data-obstacle-text-flow-group="hero">
  <p data-obstacle-text-flow-source="article-copy-source">Grouped text.</p>
</section>

<figure data-obstacle-text-flow-obstacle="hero-image" data-obstacle-text-flow-group="hero"></figure>
```

Safety distance expands the obstacle rectangle before routing. Invalid or negative values fail safely to `0` and appear in diagnostics.

```html
<section data-obstacle-text-flow-root="article-copy" data-obstacle-text-flow-safety="12">
  <p data-obstacle-text-flow-source="article-copy-source">Text with padding.</p>
</section>

<figure data-obstacle-text-flow-obstacle="hero-image" data-obstacle-text-flow-safety="8"></figure>
```

Disabled declarations are ignored:

```html
<section data-obstacle-text-flow-root="draft-copy" data-obstacle-text-flow-disabled="true">
  <p data-obstacle-text-flow-source="draft-copy-source">Ignored while disabled.</p>
</section>

<aside data-obstacle-text-flow-obstacle="paused-callout" data-obstacle-text-flow-disabled="true"></aside>
```

Normal editable obstacle:

```html
<div
  class="editable-element"
  data-editable-kind="shape"
  data-obstacle-text-flow-obstacle="movable-card">
</div>
```

Locked editable obstacle:

```html
<div
  class="editable-element"
  data-editable-kind="shape"
  data-editable-interaction="locked"
  data-obstacle-text-flow-obstacle="locked-card">
</div>
```

Non-editable spatial obstacle:

```html
<aside data-obstacle-text-flow-obstacle="static-callout"></aside>
```

Generated text-flow output is feature-owned DOM marked with `data-obstacle-text-flow-generated`. Authors should not copy generated nodes back into source markup.

## Supported Markup

Version one supports plain text nodes and explicit `<br>` elements inside the canonical source. Empty text is valid and fails safely.

The typography snapshot tracks `font`, `font-family`, `font-size`, `font-weight`, `font-style`, `letter-spacing`, `line-height`, `white-space`, `word-break`, `direction`, and `lang`-related changes through computed style and relevant attributes.

## Unsupported Markup

Nested inline elements, links, emphasis, strong text, inline code, mixed font weights inside one source, and arbitrary child elements are reported as unsupported canonical markup. They are not reproduced faithfully by version one generated output.

Generated visual output is `aria-hidden`; it does not preserve semantic link ownership, native link interaction, inline element ownership, or native text selection. The canonical source remains the semantic and accessibility source.

## Coordinate Model

Spatial owns authoritative viewport rectangles. Text-flow converts active obstacle rectangles from viewport space into container-local rectangles before diagnostics and routing state are updated.

Do not mix viewport, document, and container-local coordinates in text-flow extension code. Debug geometry is rendered in the existing debug overlay and does not affect layout measurements.

## Invalidation Behavior

Source text, supported source markup, declaration changes, preparation-relevant typography, and font readiness schedule a batched refresh.

Position-only changes, scroll, viewport resize, container resize, obstacle resize, safety-distance changes, and obstacle enablement changes use existing Spatial scheduling where possible and do not reprepare text unless canonical content or preparation-relevant typography changes.

Generated mutations are ignored to avoid observer feedback loops.

## Lifecycle Behavior

On destroy the feature unregisters all text-flow Spatial items, unsubscribes from Spatial events, disconnects mutation and resize observers, removes viewport listeners, cancels pending scheduled refreshes, clears debug geometry, removes generated visual output, and restores source visibility.

Duplicate initialization on the same root fails safely and reports diagnostics instead of creating duplicate listeners or DOM.

## Accessibility Behavior

The canonical source remains in DOM order and keeps the semantic content for screen readers, copy, and keyboard navigation. Generated visual output is marked `aria-hidden`, pointer-safe, and non-editable.

When generated output is removed, source visibility and semantics are restored.

## Debug Diagnostics

The existing debug overlay can show text-flow diagnostics without creating a separate debug loop. Diagnostics include container IDs, source IDs, container rectangles, local sizes, typography signatures, preparation revisions, active obstacles, safety distances, local obstacle rectangles, blocked intervals, selected free slots, generated output counts, routing counts, invalidation reasons, render reasons, and warnings.

Optional debug geometry is feature-owned, pointer-safe, non-editable, excluded from Spatial participation, and cleared when the existing debug mode is disabled or destroyed.

## Extension Guidance

Keep new behavior inside `src/features/obstacle-text-flow`. Prefer pure modules for geometry, content extraction, preparation, routing, rendering, and diagnostics. Use existing Spatial scheduling for geometry invalidation and existing debug overlay extension points for diagnostics.

Do not add Pretext-specific behavior to Spatial Core. Do not make DOM attribute values executable. Do not use generated output as canonical input.

## Known Limitations

Version one is plain-text-first and `<br>`-aware. Rich inline rendering, preserving native links in generated visual output, and fully faithful mixed-inline typography are intentionally unsupported.

RTL and bidirectional text are tracked through typography and direction invalidation, but rich bidirectional inline markup is outside version one support.

Text selection and copy should rely on the canonical source layer, not generated visual output.
