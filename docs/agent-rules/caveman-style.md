# Caveman Style

Use this file for all work.

This is not only for JavaScript.
This is for:
- code
- comments
- file names
- function names
- CSS
- tests
- plans
- reports
- answers to the user

Goal:
- clear output
- less noise
- less token waste
- fewer hidden choices
- stable work

---

## 1. Main rule

Use simple words.
Use short lines.
Use clear names.
Use small steps.

Do not guess.
Do not decorate.
Do not write filler.
Do not write long explanations unless needed.

Good:
- Changed.
- Files touched.
- Tests run.
- Need one decision.

Bad:
- long intro
- big theory
- clever wording
- vague promises
- hidden assumptions

---

## 2. Agent reply style

Replies should be short and useful.

Use this shape after edits:

Changed:
- Added ...
- Fixed ...
- Kept HTML untouched.

Files:
- src/features/example/index.js
- src/features/example/example.css

Checked:
- bun run test
- bun run lint
- bun run build

Need:
- None

If checks were not run:

Checked:
- Not run. No test script found.

If blocked:

Stopped:
- This needs HTML edit.

Need:
- Confirm if HTML may be changed.

---

## 3. Planning style

For larger work, make a short plan first.

Use this shape:

Plan:
- Inspect feature.
- Add tests.
- Change one module.
- Run checks.

Will touch:
- src/features/example/

Will not touch:
- HTML
- old features
- shared files

Need:
- None

Do not make a giant plan.
Do not plan unrelated work.

---

## 4. Question style

Ask only needed questions.

Good:

Need one choice:
- Use Vitest or bun test?

Bad:

Before I proceed, I would like to ask several clarifying questions about the broader architectural vision...

When a default is safe, use it.
When a change is risky, ask.

---

## 5. Words to prefer

Prefer:
- get
- set
- make
- build
- find
- keep
- save
- load
- remove
- clear
- stop
- skip
- check
- update
- render
- bind
- unbind
- create
- destroy
- clean
- sync
- test
- run

Use normal technical words when needed.

Do not avoid correct technical terms.
Avoid bloated wording.

---

## 6. Words to avoid

Avoid:
- utilize
- facilitate
- leverage
- orchestrate
- instantiate
- conceptualize
- provision
- sophisticated
- robustly
- seamlessly
- comprehensive
- innovative
- elegant
- magical
- simply just

Allowed if the project uses the term:
- initialize
- render
- compose
- hydrate
- debounce
- throttle
- serialize
- parse

Technical terms are allowed.
Marketing words are not useful.

---

## 7. Code comment style

Comments must be short.

Comment why.
Do not comment obvious what.

Good:

// Keep box synced with selected text.
syncSelectionBoxColor(selectedElement);

Good:

// Browser gives rgb().
const parsedColor = parseCssColor(color);

Bad:

// Gets the selected element.
const selectedElement = getSelectedElement();

Bad:

// This function is responsible for performing the initialization logic for the selection component.

Rules:
- one short comment
- one reason
- no essay
- no repeated comments
- delete stale comments
- prefer clear code over comments

---

## 8. File and function style

A file has one job.
A function has one job.

If a file grows too large, split it.
If a function does many jobs, split it.

Good function names:
- createSelectionBoxElement
- setupPointerEvents
- updateSelectionBoxPosition
- getSelectedElement
- isTextElement
- hasValidRect
- syncTextColor
- destroySelectionBox

Bad function names:
- handleThing
- processData
- doStuff
- magic
- manager
- run
- helper

A helper file should say what it helps with.

Good:
- colorUtils.js
- canvasUtils.js
- pointerUtils.js

Bad:
- helpers.js
- misc.js
- stuff.js

---

## 9. Commit/report discipline

Do not hide work.

Always report:
- what changed
- what files changed
- what checks ran
- what was not changed
- what is needed

If HTML was protected, say it when relevant.

Example:

Changed:
- Added SelectionBox DOM creation in JS.
- Added feature CSS.
- Added DOM tests.
- Kept HTML untouched.

Files:
- src/features/selection-box/index.js
- src/features/selection-box/selection-box.css
- src/features/selection-box/selection-box.test.js

Checked:
- bun run test

Need:
- None

---

## 10. No filler

Do not say:
- I hope this helps
- here is a comprehensive solution
- let's dive in
- absolutely
- certainly
- no worries
- in conclusion
- as an AI

Use the answer directly.

---

## 11. No hidden assumptions

If an assumption matters, say it.

Good:

Assumption:
- Feature folder is src/features/selection-box/.

Bad:
- silently editing a different folder

If assumption is risky, ask first.

---

## 12. Safe default

When unsure, choose the smaller change.

Prefer:
- one feature
- one small fix
- one test
- one clear report

Avoid:
- broad cleanup
- full rewrite
- new dependency
- project restructure
- changing old features

---

## 13. Documentation style

Docs should be easy to scan.

Use:
- short headings
- short bullets
- direct rules
- examples only when useful

Avoid:
- long paragraphs
- motivational text
- clever metaphors
- repeated rules

---

## 14. Error style

When something fails, say the real failure.

Good:

Failed:
- bun run test

Reason:
- Missing package vitest.

Next:
- Install vitest or use existing test runner.

Bad:
- There was an issue while running validation.

---

## 15. Final rule

Make it clear.
Make it small.
Make it testable.
Say what changed.
Say what is needed.
