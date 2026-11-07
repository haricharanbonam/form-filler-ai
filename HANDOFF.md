# Formfill Handoff & Technical Guide

This document summarizes the current status, how to load the unpacked extension, what works reliably, known flaky areas, and hard architectural boundaries.

---

## 1. How to Load Unpacked

### Google Chrome / Brave / Edge (Chromium MV3):
1. Build the production extension:
   ```bash
   npm run build
   ```
2. Open Chrome and navigate to `chrome://extensions/`.
3. In the top right corner, switch on **Developer mode**.
4. In the top left, click **Load unpacked**.
5. Select the folder:
   `<project_folder>/.output/chrome-mv3`
6. The "formfill" extension icon will appear in your extensions toolbar. Click the puzzle icon to pin it.

### Mozilla Firefox (Firefox MV3):
1. Build the Firefox bundle:
   ```bash
   npm run build:firefox
   ```
2. Open Firefox and navigate to `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on...**.
4. Browse into `<project_folder>/.output/firefox-mv3/` and select `manifest.json`.

---

## 2. What Works Reliably
- **Privacy Architecture**:
  - Canary tests (`tests/payload.test.ts`) guarantee personal profile values never leak into the LLM payload.
  - API keys are completely isolated to the background service worker; content scripts cannot access them.
- **Deterministic Field Matching**:
  - Over 40 standard profile fields, HTML autocomplete attributes, and localized Indian career terms (pincode, CTC, notice period) resolve with zero LLM API calls.
- **React-Controlled Inputs**:
  - Verified with `tests/react-controlled.test.tsx` using `react` and `react-dom` in jsdom: the native value setter successfully triggers React `onChange` listeners and state updates.
- **Site Adapters**:
  - Greenhouse, Lever, Ashby, and Workable form structures are identified, while file dropzones and EEO demographic fields are protected.
- **Caching**:
  - Resolved LLM mappings and negative results are cached in `browser.storage.local` with a 7-day TTL.
- **Undo Mechanism**:
  - Every fill pass records previous values; clicking "Undo" on the toast notification restores original field state.
- **Cross-Platform Compilation**:
  - `npm run check` executes TypeScript typechecking, Vitest tests, Chrome MV3 build, Firefox MV3 build, and Mozilla `web-ext lint` with zero errors.

---

## 3. What May Be Flaky or Needs Real-Browser Attention
- **Google Forms Live Validation**:
  - Google Forms implements custom anti-bot heuristics. While our adapter provides a cascade of `execCommand('insertText')`, native setter, input events, and `data-initial-value` attributes, Google Forms may occasionally require a manual focus or space keypress on required fields before enabling the Submit button.
  - See `docs/GOOGLE-FORMS-NOTES.md` for complete details.
- **Complex Custom Comboboxes**:
  - Deeply nested custom dropdowns that only populate options upon typing a search term depend on network latency. Formfill types the query and waits up to 2 seconds, but exceptionally slow network responses may mark the field amber.
- **Highly Obfuscated Workday Sub-frames**:
  - Workday instances that wrap parts of the application in cross-origin iframes cannot be read due to browser same-origin policies. Top-level and same-origin frames are supported.

---

## 4. Known Limits & Intentional Design Decisions
1. **No Automatic Submission**: Formfill *never* clicks Next or Submit buttons. The user must always review the filled information and submit manually.
2. **Never Overwrites Existing Input**: If a field already has text typed into it or a radio selected, Formfill leaves it untouched.
3. **Legal / EEO / Consent**: Fields asking for terms agreement, consent, or demographic EEO self-identification are intentionally skipped unless explicitly defined in the profile.
4. **No Server / Local Only**: All data is stored locally on the user's machine in extension storage.
