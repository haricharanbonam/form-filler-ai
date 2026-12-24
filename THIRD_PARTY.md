# Third-Party Code Attributions

This project incorporates logic, algorithms, and structural selectors adapted from the following open-source projects:

## 1. Levenshtein Distance & Token Coverage Similarity
- **Upstream source**: `gforms-muratalperen`, `scripts/GoogleForm.js` (source checkout not included)
- **Copyright**: Copyright (c) 2021-2021 Murat Serhat Alperen
- **License**: MIT License
- **Usage**: Adapted in `src/shared/fuzzy.ts` and `src/shared/optionsMatcher.ts` for fuzzy string matching, token coverage matching, and option disambiguation.

## 2. React Native Value Setter Triggering & DOM Label Extraction
- **Upstream source**: `fillin`, `src/content/fieldMetadata.ts` and `src/content/index.ts` (source checkout not included)
- **Copyright**: Copyright (c) 2026 Fillin contributors
- **License**: MIT License
- **Usage**: Adapted in `src/content/scanner.ts` and `src/content/fill.ts` for DOM label resolution and native property descriptor setter dispatch to update React synthetic event state.

## 3. Workday DOM Automation Heuristics
- **Upstream source**: `autofill-jobs`, `src/public/contentScripts/workday.js` (source checkout not included)
- **Copyright**: Copyright (c) 2025 Andrew Miller
- **License**: MIT License
- **Usage**: Adapted in `src/content/adapters/workday.ts` for `data-automation-id` field identification and multi-step progress bar detection.
