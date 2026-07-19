# HTML and DOM Rules

Use this file when a task touches HTML, DOM nodes, selectors, hooks, or feature-created UI.

Goal:
- protect user-written HTML
- let JavaScript create feature UI
- avoid static HTML edits
- keep DOM work clean

---

## 1. HTML is protected

You may read HTML.

Do not edit HTML unless the user clearly asks.
Do not create static HTML files unless the user clearly asks.
Do not rewrite HTML.
Do not reformat HTML.
Do not move HTML nodes.
Do not add wrappers to HTML.
Do not add static buttons, panels, boxes, overlays, or handles to HTML.

HTML belongs to the user unless permission is given.

---

## 2. JavaScript may create feature DOM

If a JS feature needs its own DOM node, create it with JavaScript.

Allowed:
- selection boxes
- resize handles
- drag handles
- overlays
- masks
- helper UI
- temporary measurement nodes
- animation helper nodes
- tooltips
- debug UI when requested

Use:
- document.createElement()
- element.classList
- element.dataset
- element.textContent
- element.append()
- element.remove()

Avoid:
- innerHTML
- insertAdjacentHTML
- static HTML files
- broad HTML rewrites

---

## 3. DOM creation function

Put DOM creation in create... functions.

Good:
- createSelectionBoxElement()
- createResizeHandleElement()
- createOverlayElement()
- createTextMeasureElement()

Do not create DOM inside random event handlers.

Good shape:

function createSelectionBoxElement() {
  const box = document.createElement('div');
  box.classList.add('selection-box');
  box.dataset.selectionBox = 'true';

  return box;
}

---

## 4. Cleanup

Feature-created DOM should be removable.

If the feature can be destroyed, destroy() must remove created DOM.

Good:
- element.remove()
- cleanup event listeners
- clear timers
- cancel animation frame when needed

---

## 5. Static HTML hook

If static HTML is truly needed, stop.

Say exactly what is needed.

Use this response shape:

Need HTML hook:
- Add data-editable-root to the editor root element.

Reason:
- Feature needs a stable root.

No HTML was changed.

Do not edit HTML without permission.

---

## 6. Selectors

Prefer data attributes for JS hooks.

Use classes for styling.
Use data attributes for behavior or state.

Good:
- data-editable-root
- data-selection-box
- data-selected
- data-xor-selection-ui

Avoid using styling classes as JS hooks when a data attribute is better.

Avoid broad selectors:
- div div span
- body * .button
- nth-child chains

Selectors must be stable.

---

## 7. Root handling

Prefer one root element per feature.

Good:
- feature gets root from init
- modules receive root or specific elements
- deep modules do not query document unless needed

Bad:
- every module calls document.querySelector
- hidden root assumptions
- global selectors for local feature UI

---

## 8. Text

Use textContent for text.

Do not use innerHTML for simple text.

Good:
element.textContent = label;

Bad:
element.innerHTML = label;

---

## 9. Classes

Use classList.

Good:
element.classList.add('selection-box');

Bad:
element.className += ' selection-box';

Use clear class names.

Feature UI should have a clear feature class.

---

## 10. Data attributes

Use dataset for technical state.

Good:
element.dataset.selectionBox = 'true';
element.dataset.xorSelectionUi = 'true';

Use data attributes when:
- JS needs a hook
- JS needs state
- CSS needs state from JS

Do not store large objects in data attributes.

---

## 11. No hidden required HTML

Do not create a feature that silently needs missing static HTML.

Either:
- create the needed DOM with JS
- or stop and ask for the needed hook

Do not fail silently.

---

## 12. Final rule

Read HTML.
Protect HTML.
Create feature DOM with JS.
Ask before static HTML edits.
