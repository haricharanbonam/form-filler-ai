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
- Created all 11 integration fixtures in `tests/fixtures/`:
  - `google-forms-like.html`
  - `greenhouse-like.html`
  - `lever-like.html`
  - `workday-like.html`
  - `split-address.html`
  - `full-address.html`
  - `selects.html`
  - `radios.html`
  - `checkboxes.html`
  - `comboboxes.html`
  - `multi-step.html`
- Created `tests/fixtures.integration.test.ts` verifying all fixtures, mapping, filling, and undo.
- Created `tests/react-controlled.test.tsx` verifying that `NativeSetterStrategy` updates React-controlled state.
- `npm run check` is green.
- Next: Phase 3 (LLM layer).
