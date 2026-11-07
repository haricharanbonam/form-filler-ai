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
