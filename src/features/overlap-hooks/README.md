# overlap-hooks

`overlap-hooks` lets features run explicit callbacks when one spatial item overlaps another.

Spatial Core owns item registration, viewport geometry, scheduling, overlap checks, and generic relation events. `overlap-hooks` owns DOM discovery, source-target pair state, hook lookup, callback dispatch, diagnostics, and cleanup. Feature code owns animation or visual behavior. Editable Elements remains independent.

## Declarative DOM

Use data attributes for overlap metadata:

```html
<span data-overlap-source="hero-text">Hero text</span>
<div data-overlap-target="hero-hitbox"></div>
<div data-overlap-target="hero-hitbox" data-overlap-hook="hero-character"></div>
```

If `data-overlap-hook` is omitted, the target ID is used as the hook ID.

IDs are lowercase kebab-case, start with a lowercase letter, contain lowercase letters, numbers, and hyphens, and are at most 64 characters.

## Hook Registration

Register behavior through JavaScript:

```js
const unregisterHeroHook = overlapHooks.registerHook({
  id: "hero-character",
  onEnter(payload) {
    // start relation behavior
  },
  onUpdate(payload) {
    // relevant geometry changed
  },
  onLeave(payload) {
    // relation ended or was removed
  }
});
```

`enter` starts a handled relation. `update` means the pair stayed overlapping and `sourceRect`, `targetRect`, or `overlapRect` changed. `leave` ends the relation or removes it during cleanup.

## Feature-Created Hitbox

Other features may register DOM-backed targets:

```js
const hitbox = document.createElement("div");

const target = overlapHooks.registerTarget({
  id: "image-hitbox",
  hookId: "hero-character",
  element: hitbox,
  meta: {
    owner: "image-feature"
  }
});
```

Version one supports DOM-backed targets only. Runtime hitboxes are not editable, do not use `data-xor-text`, and receive pointer-safe styling. Unregister them during feature cleanup:

```js
target.unregister();
```

## Scheduling

Owning features should call `scheduleUpdate()` when they change geometry:

```js
overlapHooks.scheduleUpdate({
  sourceIds: ["hero-text"],
  reason: "image-feature"
});

target.update();
```

Useful cases:

- an element moved
- an element resized
- an animation changed geometry
- a feature-created target changed

Normal runtime code must not call `spatial.flush()`.

## Cleanup

Clean up registrations owned by the feature:

```js
unregisterHeroHook();
target.unregister();
overlapHooks.destroy();
```

`destroy()` releases pair state, Spatial subscriptions, owned Spatial items, listeners, observers, hooks, and diagnostics.

## Do Not

- Do not put callbacks in Spatial Core.
- Do not use classes as callback IDs.
- Do not eval or dynamically import behavior from DOM strings.
- Do not put `.editable-element` on hitboxes.
- Do not put `data-xor-text` on hitboxes.
- Do not expand overlap-hooks observers to `style`, `class`, or all attributes.
- Do not run animation loops inside `overlap-hooks`.
