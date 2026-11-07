# Decisions Log

- D001: Excluded `ref` folder from root `tsconfig.json` so reference repositories are not checked during project compilation.
- D002: Configured `vitest.config.ts` with jsdom environment, including `tests/**/*.test.ts` and excluding `ref/**`.
- D003: Configured `wxt.config.ts` with `manifestVersion: 3` and gecko settings so `wxt build -b firefox` outputs to `.output/firefox-mv3` for `web-ext lint`.
- D004: Added `check` script to `package.json` matching section 2 of PLAN.md.
- D005: Implemented `cssEscape` fallback for jsdom environment where `CSS.escape` is not standard.
- D006: Enhanced boolean options matching in `optionsMatcher.ts` to inspect multi-word options like "I Agree" / "I Disagree".
- D007: Created `tests/payload.test.ts` canary privacy test to ensure secret profile values never appear in LLM payload.
- D008: Added `"jsx": "react-jsx"` to `tsconfig.json` to enable React component testing.
- D009: Added 'legal first name' and 'legal last name' synonyms to `src/shared/synonyms.ts` for Workday forms.
- D010: Hand-crafted 11 HTML integration fixtures covering Google Forms, Greenhouse, Lever, Workday, split-address, full-address, selects, radios, checkboxes, comboboxes, and multi-step forms.
- D011: Implemented `src/content/fill.ts` supporting dual strategy (execCommand + native setter fallback), undo snapshots, and green/amber visual status styling.
- D012: Implemented `testbed/mock-llm.mjs` lightweight HTTP mock server with built-in canary secret detection.
- D013: Implemented `src/background/llm.ts` with 20-second AbortController timeout, 1-retry backoff, defensive JSON extractor, Zod schema validator, confidence threshold >= 0.5, and unknown key pruning.
- D014: Implemented `src/background/index.ts` isolating API keys to background worker, looking up cache before LLM call, and integrating `wxt/browser`.
- D015: Implemented `src/content/adapters/googleforms.ts` handling `div[role=listitem]` question blocks, custom `div[role=radio|checkbox]` controls, and Google Forms specific DOM attributes (`data-initial-value`, `badinput`).
- D016: Documented Google Forms adapter status as UNVERIFIED in `docs/GOOGLE-FORMS-NOTES.md` along with programmatic fill open questions and fallback cascade details.
- D017: Implemented ATS-specific adapters for Greenhouse (EEO/demographic skip), Lever (file dropzone skip), Ashby, Workable, and Workday (automation IDs).
- D018: Implemented `scanAdaptedFields` providing unified ATS routing with graceful fallback to generic scanner.
