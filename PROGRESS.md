# Progress Log

## Initial Setup
- Initialized `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Verified `wxt prepare`, `tsconfig.json`, `vitest.config.ts`, and `npm run check`.

## Phase 1 (Core) - Completed
- Researched all reference repos in `./ref/` and documented in `docs/REFERENCE-NOTES.md` and `THIRD_PARTY.md`.
- Implemented `src/shared/types.ts`: field types, descriptors, mappings, payload types.
- Implemented `src/shared/profile.ts`: Zod schema, default profile keys, computed full_name/full_address.
- Implemented `src/shared/fuzzy.ts`: Levenshtein distance, token coverage similarity.
- Implemented `src/shared/synonyms.ts`: autocomplete mapping, exact synonyms, Indian terms, deterministic resolver.
- Implemented `src/shared/template.ts`: placeholder extractor, validator, and renderer.
- Implemented `src/shared/optionsMatcher.ts`: exact, boolean, synonym groups, fuzzy option matcher.
- Implemented `src/shared/payload.ts`: privacy-first LLM payload builder.
- Implemented `src/shared/cache.ts`: local storage hash-based mapping cache with 7-day TTL.
- Implemented `src/shared/options.ts`: settings schema, defaults, storage keys.
- Implemented `src/content/scanner.ts`: DOM field scanner with label heuristics and Hard Rule 2 skips.
- Added comprehensive unit tests and privacy canary test.
- `npm run check` green.

## Phase 2 (Fill Engine and Fixtures) - Completed
- Implemented `src/content/fill.ts`: `ExecCommandStrategy`, `NativeSetterStrategy`, date formatting (`ISO`, `DMY`, `MDY`), status markers (`ff-filled`, `ff-amber`), undo mechanism.
- Created all 11 integration fixtures in `tests/fixtures/`.
- Created `tests/fixtures.integration.test.ts` verifying all fixtures, mapping, filling, and undo.
- Created `tests/react-controlled.test.tsx` verifying that `NativeSetterStrategy` updates React-controlled state.
- `npm run check` is green.

## Phase 3 (LLM Layer) - Completed
- Implemented `testbed/mock-llm.mjs` and `testbed/mock-llm.d.mts` mock OpenAI-compatible server with secret inspection.
- Implemented `src/background/llm.ts`: OpenAI-compatible `/chat/completions` caller, retry on 5xx/network error, fallback for `response_format`, defensive JSON extraction, Zod validation, confidence >= 0.5 filtering.
- Implemented `src/background/index.ts`: background service worker handling `RESOLVE_FIELDS`, `TEST_LLM_CONNECTION`, `CLEAR_CACHE`, with local storage cache and API key isolation.
- Connected `entrypoints/background.ts`.
- Created `tests/llm.test.ts` and `tests/background.test.ts`.
- `npm run check` is green.

## Phase 4 (Google Forms Adapter and Notes) - Completed
- Implemented `src/content/adapters/googleforms.ts`: scanner and filler for Google Forms `div[role=listitem]`, `div[role=heading]`, `div[role=radio|checkbox]`, `div[role=listbox]`, and internal attributes (`data-initial-value`, `badinput`).
- Created `docs/GOOGLE-FORMS-NOTES.md` documenting UNVERIFIED status, programmatic fill open question, and fallback cascade.
- Created `tests/googleforms.test.ts` unit tests.
- `npm run check` is green.

## Phase 5 (ATS Adapters) - Completed
- Implemented `src/content/adapters/greenhouse.ts` with EEO/demographic question protection.
- Implemented `src/content/adapters/lever.ts` skipping file upload zones.
- Implemented `src/content/adapters/ashby.ts` and `src/content/adapters/workable.ts`.
- Implemented `src/content/adapters/workday.ts` with `data-automation-id` label enhancements and multi-step progress bar helpers.
- Implemented `src/content/adapters/index.ts` unified adapter router.
- Created `tests/adapters.test.ts` unit tests.
- `npm run check` is green.

## Phase 6 (UI: Options, Popup, Content Orchestrator) - Completed
- Implemented `src/content/ui.ts` toast & interactive Undo UI.
- Implemented `src/content/observer.ts` debounced MutationObserver.
- Implemented `entrypoints/content.ts` full content script orchestrator.
- Created responsive Options page in `entrypoints/options/` with profile editor, LLM config, test connection, cache clear, and debug toggle.
- Created Popup in `entrypoints/popup/` with global/site toggles, Fill Now, and debug scan export.
- `npm run check` is green.

## Phase 7 (Firefox Build & Mobile-Friendly Verification) - Completed
- Verified `wxt build -b firefox` outputs to `.output/firefox-mv3`.
- Verified `web-ext lint -s .output/firefox-mv3` passes with 0 errors.
- Verified mobile-responsive CSS layout in options page for Firefox for Android.
- `npm run check` is green.

## Phase 8 (Documentation & Completion) - Completed
- Created `README.md` with full project overview and setup instructions.
- Created `docs/MANUAL-TESTS.md` with live browser checklists, `execCommand` path verification, and Google Forms verification notes.
- Updated `THIRD_PARTY.md` with all attributions.
- Created `HANDOFF.md` detailing how to load unpacked, what works, what is flaky, and architectural limits.
- Verified all Section 14 criteria: `npm run check` passes, 13 test suites (60 passed tests), chrome and firefox MV3 bundles in `.output/`, empty `DONE` file created.
