# Rendering, XOR, and Selection Rules

Use this file when working on:
- rendering
- canvas
- XOR compositing
- masks
- text rendering
- SelectionBox
- resize handles
- visual editor overlays

Goal:
- split rendering code
- keep editing fast
- keep SelectionBox logic clear
- keep XOR logic separate from DOM state

---

## 1. Rendering split

Do not put all rendering logic in one file.

Split by job:
- renderer orchestration
- canvas setup
- text masks
- selection UI masks
- color parsing
- pixel compositing
- geometry helpers
- safety checks

Good files:
- xorCanvas.js
- xorTextRenderer.js
- xorRenderingRefresh.js
- textMask.js
- selectionUiMask.js
- colorUtils.js
- canvasUtils.js
- pixelCompositor.js

Bad:
- xorEverything.js
- renderer.js with all details
- canvasUtils.js with unrelated feature logic

---

## 2. Renderer job

Renderer modules orchestrate.

They may:
- receive dependencies
- schedule render
- call mask builders
- call compositor
- update canvas output

They should not:
- own drag behavior
- own resize behavior
- own selection state
- create all DOM UI
- parse all colors inline
- do all pixel math inline

---

## 3. Masks

Mask creation belongs in scripts/masks/.

Text mask:
- builds text shape
- uses text bounds
- respects font and style
- stays separate from compositor

Selection UI mask:
- treats SelectionBox and handles as one UI object when needed
- does not search every DOM handle if the UI is logically one unit

---

## 4. Pixel compositing

Pixel compositing belongs in scripts/utils/pixelCompositor.js.

It should:
- receive pixel data
- compare colors
- produce output pixels
- avoid DOM reads
- avoid event logic

For XOR:
- same color can become transparent
- different colors can be mixed

Keep this logic testable.

---

## 5. Color parsing

Color parsing belongs in scripts/utils/colorUtils.js.

Text color comes from computedStyle.color.

SelectionBox color for text selection should match text color.

For non-text elements:
- use CSS fallback
- use feature CSS variable when useful

Remember:
- browsers often return rgb()
- alpha can matter
- invalid colors must fail safely

---

## 6. Canvas safety

Canvas checks belong in scripts/utils/canvasUtils.js.

Check:
- canvas exists
- context exists
- width is valid
- height is valid
- pixel ratio is sane
- rect is valid

Invalid states should return null or stop early.

Do not scatter canvas safety checks everywhere.

---

## 7. Performance

Rendering must stay smooth.

Use:
- requestAnimationFrame
- scheduleRender()
- relevant bounding boxes
- limited pixel work
- cached measurements when safe

Avoid:
- full canvas processing when a small area is enough
- repeated getBoundingClientRect calls in tight loops
- DOM reads after DOM writes in the same loop
- MutationObserver as first option
- rendering on every pointer event without scheduling

Drag and resize must not stutter because of full renders.

---

## 8. SelectionBox ownership

selectionBox.js manages:
- DOM SelectionBox
- hitboxes
- handles
- selected element state if it owns selection
- visible DOM selection state
- SelectionBox public API

XOR rendering may render visible XOR output.
But SelectionBox DOM logic stays in SelectionBox feature.

---

## 9. SelectionBox as UI unit

SelectionBox and handles belong together visually.

When rendering the selection UI:
- treat the box and handles as one UI unit when needed
- do not rebuild the UI from scattered DOM parts if there is a cleaner API
- expose a method that returns needed geometry or UI mask data

Good API ideas:
- getSelectionUiRect()
- getSelectionUiParts()
- getSelectionUiMaskData()

Do not expose internal DOM just because renderer needs data.

---

## 10. Handles

Resize handles may be invisible DOM hitboxes.

If visible:
- draw them as simple empty rectangles
- keep them visually tied to SelectionBox
- do not add complex visuals unless user asks

Hitboxes may be larger than visible handles for usability.

---

## 11. Text selection color

For text elements:
- get computedStyle.color
- use that color for SelectionBox border
- keep XOR text aligned with DOM text
- keep visible SelectionBox color synced with text color

For non-text elements:
- use CSS fallback
- use default selection color
- do not force text-specific logic

---

## 12. Mutation timing

Pointerdown should not do unnecessary visible position changes.

Drag and resize mutations should happen on pointermove when possible.

Use scheduleRender() for expensive updates.

---

## 13. Pretext

Pretext is allowed when realtime text layout, measurement, or text animation needs it.

Use it only when Vanilla JS and browser APIs are not enough or become messy.

Ask before installing.

Keep Pretext usage inside the text feature or rendering feature that needs it.

---

## 14. GSAP

GSAP is allowed for scroll and animation features.

Use it only for animation work where it helps.

Do not add GSAP to normal DOM state work.

Ask before installing.

Keep GSAP logic inside the feature that owns the animation.

---

## 15. Tests

Test pure rendering helpers.

Good test targets:
- color parsing
- rect checks
- mask bounds
- compositor behavior
- selected text color sync
- SelectionBox API shape
- event cleanup

Do not test huge visual output if a smaller unit test is enough.

---

## 16. Final rule

Keep DOM state, render state, masks, and pixel math separate.
Keep SelectionBox API clear.
Keep rendering fast.
