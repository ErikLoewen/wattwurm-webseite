# Feature Boundary Rules

Use this file before changing files.

Goal:
- avoid unrelated edits
- protect old features
- keep diffs small
- avoid hidden shared changes

---

## 1. Active feature

The active feature is the feature named in the user task.

Only edit the active feature.

If the user says:
- fix SelectionBox

Then active feature is:
- selection-box
- or the existing feature folder that owns SelectionBox

Do not edit:
- drag feature
- resize feature
- font controls
- rendering
- old features
unless the user named them or the active feature truly owns them.

---

## 2. Old features

Old features are protected.

An old feature is any feature not named in the current task.

Do not:
- improve old features
- refactor old features
- rename old feature files
- change old feature CSS
- update old feature tests
- clean old feature code

Even if old code looks bad, leave it alone.

---

## 3. Shared files

Shared files are protected.

A shared file is used by more than one feature.

Examples:
- src/shared/*
- src/utils/*
- shared config files
- shared constants
- shared event bus
- shared render helpers
- shared color helpers

Ask before changing shared files.

Use this shape:

This needs a shared file change:
- File: src/shared/colorUtils.js
- Reason: active feature needs shared color parsing.

Should I change it?

---

## 4. Public API

Public APIs are protected.

Do not rename without permission:
- exported functions
- exported objects
- feature API methods
- CSS classes used by other features
- data attributes used by other features
- file names imported elsewhere
- feature folder names

Internal local variable names may be improved.

---

## 5. No nearby cleanup

Do not clean nearby code just because it is nearby.

No drive-by refactors.

Allowed:
- small cleanup needed for the task
- split a function if the task touches that function and it is too large
- update direct callers in the active feature

Not allowed:
- format unrelated files
- rename unrelated functions
- move unrelated modules
- change old behavior

---

## 6. No broad changes

Do not change:
- project structure
- build tooling
- dependencies
- formatting config
- lint config
- global CSS
- HTML
- old features
unless user clearly asks.

Ask first.

---

## 7. API change rule

Do not make half API changes.

If API changes inside active feature:
- update implementation
- update direct callers
- update tests
- report it

If old features use the API:
- stop
- explain
- ask

---

## 8. CSS boundary

Feature CSS belongs to the active feature.

Do not edit:
- global reset
- global theme
- old feature CSS
- unrelated layout CSS

Unless user asks.

---

## 9. Test boundary

Tests should match the active feature.

Do not rewrite old tests unless:
- they test the active feature
- they fail because of the intended change
- the user asks

---

## 10. Inspect first

Before changes:
1. Find active feature folder.
2. Find related CSS.
3. Find related tests.
4. Find public API.
5. Check if shared files are needed.
6. If shared files are needed, ask.

---

## 11. Stop conditions

Stop and ask before:
- editing old features
- editing shared files
- renaming public APIs
- changing HTML
- changing global CSS
- installing dependencies
- deleting files
- replacing architecture

---

## 12. Final rule

Touch less.
Touch only the active feature.
Ask before shared changes.
