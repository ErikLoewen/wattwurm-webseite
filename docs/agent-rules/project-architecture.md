# Project Architecture Rules

Use this file for JavaScript feature architecture.

Goal:
- modular code
- small files
- clear feature boundaries
- stable APIs
- no overloaded main.js

---

## 1. Feature-first structure

Each feature lives in its own folder.

Default shape:

src/features/<feature-name>/
- index.js
- <feature-name>.css
- <feature-name>.test.js
- scripts/
  - <moduleName>.js
  - utils/
    - <utilityName>.js
  - masks/
    - <maskName>.js

Only create folders that are needed.

Do not create empty architecture for no reason.
Do not put all feature code into one file.

---

## 2. File responsibility

One file has one clear job.

Good:
- selectionBox.js manages the SelectionBox API.
- dragElement.js manages drag behavior.
- resizeElement.js manages resize behavior.
- colorUtils.js parses and compares colors.
- canvasUtils.js checks canvas sizes and contexts.
- pixelCompositor.js combines pixel data.

Bad:
- editorEverything.js
- helpers.js with unrelated helpers
- main.js with feature logic

---

## 3. File size

Try to keep files below 200 lines.

This is a guide, not a hard law.

If a file is much larger, check if it has more than one job.

Split by responsibility:
- events
- DOM creation
- render
- state
- utils
- masks
- API wiring

Do not split only to make fake structure.
Split when it improves clarity.

---

## 4. main.js

main.js is only the central start point.

It may:
- import feature modules
- find root elements
- initialize features
- connect feature APIs
- export initialized feature APIs

It must not contain:
- feature detail logic
- pointer logic
- drag logic
- resize logic
- render logic
- large helpers
- direct CSS state logic
- canvas pixel logic

Good flow:
1. import features
2. find root
3. init features
4. connect APIs
5. export APIs if needed

---

## 5. Feature index.js

Each feature index.js is thin.

It should:
- import the feature CSS
- import internal modules
- initialize internal modules
- connect internal modules
- return a public API

It should not:
- hold deep logic
- contain long event handlers
- contain render internals
- contain utility code
- become a second main.js

Good shape:

import './feature-name.css';

import { initSomeModule } from './scripts/someModule.js';

export function initFeatureName({ dependency } = {}) {
  const someModule = initSomeModule({ dependency });

  function refresh() {
    someModule.refresh();
  }

  function destroy() {
    someModule.destroy();
  }

  return {
    someModule,
    refresh,
    destroy,
  };
}

---

## 6. Init API

Every init... function returns an object.

Never return undefined from an init function.

Good:
- return {}
- return { refresh }
- return { refresh, destroy }
- return { getElement, subscribe, destroy }

Bad:
- setup only with no return
- hidden state with no API
- public global variables

If a module adds events, it should expose destroy() or cleanup() when useful.

---

## 7. Public API

Only expose what other modules need.

Common methods:
- getElement
- getAll
- getSelectedElement
- setSelectedElement
- refresh
- render
- scheduleRender
- setEditableElements
- subscribe
- destroy

Do not export internals.
Do not expose raw mutable state.
Do not expose everything because it is easy.

---

## 8. Imports

Use explicit .js endings.

Good:
import { initDragElement } from './scripts/dragElement.js';

Bad:
import { initDragElement } from './scripts/dragElement';

Use named imports.
Avoid wildcard imports.
Avoid barrel imports except from feature index.js.

Paths must match exact case.

---

## 9. Dependency injection

Pass dependencies as a named object.

Good:

initDragElement({
  editableElements,
  selectionElement,
  selectionBox,
});

Bad:

initDragElement(editableElements, selectionElement, selectionBox);

Avoid hidden document.querySelector calls inside deep modules.
Query DOM near the feature entry when possible.
Pass needed elements into modules.

---

## 10. State

Module state stays inside the module.

Do not use:
- window.featureState
- exported mutable variables
- global mutable objects
- hidden cross-feature state

Use methods:
- getState
- setState
- subscribe
- destroy

Only add getState if truly needed.

---

## 11. Subscribe

Use subscribe when other modules need updates.

subscribe must return unsubscribe.

Pattern:

function subscribe(listener) {
  listeners.add(listener);

  return function unsubscribe() {
    listeners.delete(listener);
  };
}

Do not make other modules poll state when subscribe is cleaner.

---

## 12. Events

Put event setup in setup... functions.

Examples:
- setupPointerEvents
- setupKeyboardEvents
- setupResizeEvents
- setupDragEvents

Event setup should return cleanup when listeners need removal.

Do not mix:
- pointer logic with rendering
- drag logic with resize logic
- event setup with DOM creation
- event handlers with large business logic

---

## 13. DOM creation

DOM creation belongs in create... functions.

Examples:
- createSelectionBoxElement
- createResizeHandleElement
- createToolbarButton

Do not hide DOM creation inside event handlers.
Do not create DOM in many unrelated places.

---

## 14. Rendering

Rendering belongs in render... or update... functions.

Use:
- render... for drawing visible output
- update... for state/layout changes
- scheduleRender... for delayed render work

Use requestAnimationFrame for heavy visual updates.

---

## 15. Error handling

Validate before work.

Use early returns:
- if (!root) return {};
- if (!target) return;
- if (!rect) return null;

Do not use broad try/catch as structure.
Use try/catch only for real risky APIs.

---

## 16. API changes

Do not make half API changes.

If changing an API:
- update implementation
- update direct callers in the active feature
- update tests
- report the change

If old features use the API, ask before changing shared behavior.

---

## 17. Naming

Feature folders use kebab-case.

Examples:
- editable-elements
- font-controls
- xor-rendering
- selection-box

JS files inside scripts use camelCase.

Examples:
- selectionBox.js
- dragElement.js
- resizeElement.js
- colorUtils.js

CSS file matches feature folder.

Example:
- font-controls.css

Init functions:
- initEditableElementsFeature
- initFontControlsFeature
- initXorRenderingFeature

Boolean functions:
- isTextElement
- hasValidRect

Getters:
- getSelectedElement
- getElement
- getAll

---

## 18. Final rule

Keep architecture clear.
Keep modules small.
Keep public APIs narrow.
Keep feature logic out of main.js.
