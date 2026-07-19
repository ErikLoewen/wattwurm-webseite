# Test and Build Rules

Use this file for tests, lint, build, scripts, and tooling.

Goal:
- strict checks
- small safe steps
- no fake pass reports
- no hidden tooling changes

---

## 1. Test rule

Tests are required for JavaScript feature work.

If tests exist:
- read related tests
- update tests before or with the change
- add tests for new behavior

If no test setup exists:
- create minimal test setup first
- use preferred tools
- do not build a huge test system

---

## 2. Preferred tools

Preferred tools:
- Vitest for tests
- happy-dom for DOM tests
- ESLint for linting
- Vite for dev server and build
- Bun for running scripts when available

Use existing tools first.

If package.json already has scripts, use them.
Do not replace existing tooling without asking.

---

## 3. Bun

Bun may be used for:
- running scripts
- installing packages after permission
- running test commands if configured
- local tooling

Do not assume Bun replaces all project tooling.

Use existing package scripts first.

---

## 4. Vite

Vite may be used for:
- local dev server
- build
- simple static site tooling

Final output should still fit a classic HTML/CSS/JS website.

Do not turn the project into a framework app.

---

## 5. Adding test setup

Ask before installing dependencies.

If user allows setup, prefer:
- vitest
- happy-dom
- eslint
- vite

Minimal setup should include:
- package.json scripts
- test config if needed
- one sample feature test if useful

Do not add complex configs unless needed.

---

## 6. Test order

For feature work:

1. Inspect active feature.
2. Find existing tests.
3. Add or update tests.
4. Implement small change.
5. Run tests.
6. Run lint.
7. Run build.

If a step is missing, report it.

Example:

Checked:
- bun run test
- bun run lint
- bun run build

If missing:

Checked:
- bun run test failed: script missing.
- bun run lint not run: script missing.
- bun run build not run: script missing.

---

## 7. Do not fake checks

Do not say:
- tests passed
- lint passed
- build passed

unless the command was run and passed.

If not run, say not run.

If failed, say failed and show the useful reason.

---

## 8. DOM tests

Use happy-dom for DOM tests unless project already uses jsdom.

Test:
- DOM creation
- data attributes
- class names
- event cleanup
- public API
- state changes
- CSS variable writes when useful

Do not over-test browser internals.

---

## 9. Unit tests

Test small pure functions.

Good targets:
- color parsing
- rect validation
- state updates
- event cleanup helpers
- mask bounds
- pixel compositor helpers

Avoid tests that only copy implementation details.

---

## 10. Large task splitting

Large tasks must be split.

Prefer:
- setup tests first
- one feature slice
- one behavior
- one file group
- one check run

Avoid:
- full feature rewrite in one pass
- many unrelated tests
- changing toolchain and feature at same time

---

## 11. Dependency installs

Ask before installing dependencies.

Allowed after permission:
- gsap for animation and scroll features
- pretext for realtime text layout or measuring
- vitest for tests
- happy-dom for DOM tests
- eslint for linting
- vite for dev/build

Do not add libraries because they are convenient.

---

## 12. Build rule

Run build when available after code changes.

If build fails:
- report command
- report useful error
- do not hide failure
- fix if inside active scope
- ask if fix needs shared or unrelated changes

---

## 13. Lint rule

Run lint when available.

Do not rewrite many files just to satisfy formatting unless they are active files.

If lint finds old unrelated issues, report them separately.

Do not fix unrelated old lint issues unless user asks.

---

## 14. Final report

Use this shape:

Changed:
- ...

Files:
- ...

Checked:
- bun run test
- bun run lint
- bun run build

Need:
- None

If failed:

Checked:
- bun run test failed.

Reason:
- ...

Need:
- ...

---

## 15. Final rule

Test real changes.
Run real commands.
Say real results.
