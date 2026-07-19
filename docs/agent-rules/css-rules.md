# CSS Rules

Use this file for CSS work.

Goal:
- feature CSS stays feature-bound
- no global leaks
- JS dynamic values use CSS variables
- no random !important

---

## 1. Feature CSS

Each JavaScript feature has its own CSS file.

Default:

src/features/<feature-name>/<feature-name>.css

Feature index.js imports the CSS.

Good:
import './selection-box.css';

CSS changes for a feature go into that feature CSS file.

---

## 2. CSS boundary

Do not edit global CSS unless user clearly asks.

Do not edit:
- reset CSS
- global theme CSS
- unrelated feature CSS
- old feature CSS
- HTML structure to fix CSS

Only edit CSS that belongs to the active feature.

---

## 3. Scope

Use scoped feature classes.

Good:
.selection-box { ... }
.editable-elements-root .selection-box { ... }
.xor-rendering-layer { ... }

Avoid:
div div span { ... }
body * .box { ... }
:nth-child chains
unscoped button rules
unscoped input rules

Feature CSS should not leak into the whole page.

---

## 4. CSS variables

Use CSS variables for values changed by JavaScript.

Good JS:
selectionBox.style.setProperty('--selection-box-border-color', color);

Good CSS:
.selection-box {
  border-color: var(--selection-box-border-color);
}

Use CSS variables for:
- runtime colors
- dynamic sizes
- animation duration
- feature state values
- theme-like values

Do not write many direct inline styles when a CSS variable is cleaner.

---

## 5. Inline styles

Inline styles are allowed for runtime values.

Good:
- transform from pointer move
- dynamic width and height
- dynamic CSS variables
- canvas size sync
- live positioning

Bad:
- static colors
- static layout
- full visual design
- many repeated style assignments

Prefer CSS classes for stable styles.

---

## 6. !important

Avoid !important.

Use it only when technically needed.

Before !important, try:
1. better selector
2. better load order
3. feature class scope
4. CSS variable
5. state class or data attribute

When !important is needed, add a short comment.

Allowed:

/* Needed to hide native border behind XOR UI. */
.selection-box[data-xor-selection-ui='true'] {
  border-color: transparent !important;
}

Not allowed:
- using !important as first fix
- using !important to avoid fixing structure
- many !important rules in a feature

---

## 7. Data attributes in CSS

Data attributes may style technical states.

Good:
.selection-box[data-selected='true'] { ... }
.selection-box[data-xor-selection-ui='true'] { ... }

Use data attributes for:
- selected
- active
- dragging
- resizing
- hidden
- feature mode

Do not overuse data attributes for normal styling.

---

## 8. Class names

Use clear feature names.

Good:
- selection-box
- selection-box__handle
- selection-box__hitbox
- xor-rendering-layer
- font-controls-panel

Bad:
- box
- item
- thing
- activeThing
- style1

---

## 9. Animation CSS

For animation features:
- keep static animation styles in CSS
- let JS control state and timing when needed
- use CSS variables for dynamic timing
- avoid layout-heavy animation when transform works

Prefer:
- transform
- opacity

Avoid frequent animation of:
- width
- height
- top
- left
when transform can do the job.

---

## 10. Final rule

CSS stays with the feature.
Use variables for JS values.
Avoid global leaks.
Avoid !important.
