# formfill

A personal Chrome/Firefox web extension that automatically detects and fills web form fields using a local JSON profile. An LLM (OpenAI-compatible `/chat/completions` endpoint, including Gemini) is queried only when field labels cannot be resolved deterministically.

The user always reviews and clicks **Next** or **Submit** themselves. The extension never submits forms or clicks navigation buttons.

---

## 🔒 Hard Privacy & Product Rules
1. **Privacy First**: The LLM payload contains *only* field descriptors (label text, aria-label, placeholder, name/id, autocomplete, kind, options, nearest heading, hostname) plus profile **key names** and short descriptions. **NEVER** profile values, user-typed text, password fields, or page content. Verified via canary unit tests (`tests/payload.test.ts`).
2. **Safety**: **NEVER** auto-submits, clicks Next, or navigates pages. **NEVER** touches: password, file, hidden, disabled, readonly, captcha, or consent/terms/authorization checkboxes. Existing user inputs are never overwritten.
3. **Key Isolation**: The LLM API key is stored securely in `browser.storage.local` and accessed exclusively within the background service worker. Content scripts never see it.
4. **Zero Telemetry**: No analytics, no tracking, no remote code, and no external network calls other than the user-configured LLM endpoint.

---

## 🎯 Supported Targets
- **Google Forms**: Questions in `div[role=listitem]`, headings, custom ARIA radios/checkboxes, dropdowns.
- **Job Application Platforms (ATS)**:
  - **Greenhouse**: React-controlled inputs, custom questions, location lookup, EEO protections.
  - **Lever**: Standard inputs, custom URLs, file upload dropzone bypass.
  - **Ashby & Workable**: Modern custom form controls and comboboxes.
  - **Workday**: `data-automation-id` field identification and multi-step progress bar support.
- **Generic Web Forms**: Standard HTML5 forms, fieldsets, and open shadow DOMs.

---

## 🏗️ Architecture & Stack
- **Framework**: [WXT](https://wxt.dev) + TypeScript (Manifest V3)
- **Testing**: [Vitest](https://vitest.dev) + jsdom + React testing
- **Validation**: [Zod](https://zod.dev)
- **Linter**: [web-ext](https://github.com/mozilla/web-ext)

```
src/
├── shared/           # Types, profile schema, synonyms, cache, template, payload
├── content/          # Scanner, fill engine, mutation observer, toast UI, site adapters
│   └── adapters/     # Google Forms, Greenhouse, Lever, Ashby, Workable, Workday
└── background/       # Background service worker & OpenAI-compatible LLM client
entrypoints/
├── background.ts     # Service worker entrypoint
├── content.ts        # Content script orchestrator
├── options/          # Options page (profile editor, LLM setup, cache clear)
└── popup/            # Popup UI (global toggle, per-site toggle, manual fill)
tests/                # Unit & integration test suites
├── fixtures/         # Hand-crafted HTML fixtures mimicking supported platforms
docs/                 # Architecture notes, reference notes, manual test guide
```

---

## 🚀 Getting Started

### Development & Checks
```bash
# Run full verification check (types, tests, chrome build, firefox build, web-ext lint)
npm run check

# Run unit and integration tests
npm test

# Build for Chrome (MV3)
npm run build

# Build for Firefox (MV3)
npm run build:firefox
```

### Loading the Unpacked Extension

#### Google Chrome / Chromium / Brave / Edge:
1. Navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top right)
3. Click **Load unpacked**
4. Select the `.output/chrome-mv3` directory

#### Mozilla Firefox:
1. Navigate to `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on...**
3. Select `.output/firefox-mv3/manifest.json`
