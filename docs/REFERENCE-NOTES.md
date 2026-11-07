# Reference Notes

This document surveys the reference repositories in `./ref/`, their licenses, and what concepts or code can be reused.

## 1. `ref/autofill-jobs`
- **License**: MIT License (Copyright (c) 2025 Andrew Miller)
- **Key Concepts / Code to Reuse**:
  - Workday DOM selectors and attributes: `data-automation-id`, `data-automation-label`.
  - Multi-step / stage detection via progress bar (`[data-automation-id="progressBar"]`).
  - Handling of nested inputs and dropdowns in Workday.

## 2. `ref/fillin`
- **License**: MIT License (Copyright (c) 2026 Fillin contributors)
- **Key Concepts / Code to Reuse**:
  - Field label resolution heuristics: `aria-labelledby`, `aria-label`, `<label for="...">`, parent `<label>`, nearby placeholders, direct text nodes.
  - Native value setter overrides to bypass React synthetic events (`Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, val)`).
  - ContentEditable rich-text handling with `document.execCommand('insertText')` and text node manipulation.
  - Page observer techniques and debounce timing for dynamic DOM mutations.

## 3. `ref/gforms-muratalperen`
- **License**: MIT License (Copyright (c) 2021-2021 Murat Serhat Alperen)
- **Key Concepts / Code to Reuse**:
  - Google Forms list item structure: `div[role='listitem']` containing `div[role='heading']`.
  - Levenshtein distance and token-coverage similarity matching algorithms.
  - Date format parsing and ISO conversion (`YYYY-MM-DD`, `DMY`, `MDY`).
  - Storage change listener patterns for live updates.

## 4. `ref/autofill-assistant`
- **License**: MIT License (declared in README.md)
- **Key Concepts / Code to Reuse**:
  - ATS identification rules and URL/DOM heuristics for Greenhouse, Lever, Workday, etc.
  - Field mapping heuristic dictionaries across common ATS questions.
  - Debounced mutation monitoring for dynamic form rendering.

## 5. `ref/gforms-imaginedtime`
- **License**: No explicit LICENSE file (Ideas only; no code copied directly)
- **Key Insights**:
  - Google Forms specific attributes (`data-initial-value`, `badinput`) and floating label hide behavior.
  - Critical insight into Google Forms automated filling detection: forms may flag automated input unless synthetic user interaction events (`focus`, `input`, `change`, `blur`, or `insertText`) are dispatched.
