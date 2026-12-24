# FormFill

FormFill is a Chrome/Firefox extension that fills supported web forms from a profile stored locally in your browser. It only scans and fills the current page when you click **Fill Now** in the extension popup; it never runs across pages automatically or submits forms. An optional LLM (OpenAI-compatible `/chat/completions` endpoint, including Gemini) helps match fields when deterministic matching is insufficient.

The user always reviews the filled information and clicks **Next** or **Submit** themselves. FormFill never submits forms or clicks navigation buttons.

---

## 🔒 Privacy & Safety

1. **Privacy-first, user-triggered processing:** Form fields are scanned only after you click **Fill Now** or **Copy Page Scan (Debug)** in the popup. Only field descriptors (labels, placeholders, name/id, autocomplete, field type, options, nearest heading, hostname) and profile key names with short descriptions are sent to the LLM after a fill request. Actual profile values, user-typed text, passwords, and page content are never included. Verified through canary tests (`tests/payload.test.ts`).
2. **User-controlled filling:** Existing user inputs are never overwritten. Passwords, file inputs, hidden, disabled, readonly, CAPTCHA, and consent/terms/authorization fields are excluded.
3. **No automatic submissions:** FormFill only fills fields. It never clicks Next, Submit, or other navigation controls.
4. **API key isolation:** The LLM API key is stored in `browser.storage.local` and accessed exclusively by the background service worker.
5. **No telemetry:** No analytics, tracking, or remote code. External network requests are limited to the user-configured LLM endpoint.

---

## 🎯 Supported Targets

- **Google Forms:** Questions in `div[role=listitem]`, headings, custom ARIA radios/checkboxes, and dropdowns.
- **Job Application Platforms (ATS):**
  - **Greenhouse:** React-controlled inputs, custom questions, location lookup, and EEO protections.
  - **Lever:** Standard inputs, custom URLs, and file-upload dropzone handling.
  - **Ashby & Workable:** Modern custom form controls and comboboxes.
  - **Workday:** `data-automation-id` field identification and multi-step progress support.
- **Generic Web Forms:** Standard HTML5 forms, fieldsets, and open shadow DOMs.

---

## ⚙️ How It Works

After you click **Fill Now**, FormFill uses a two-stage field-matching process:

1. **Deterministic matching:** Matches form fields against profile keys using autocomplete attributes, synonyms, custom metadata, and fuzzy label matching.
2. **LLM-assisted matching:** Unresolved fields are sent to the configured LLM with sanitized field descriptors and available profile key descriptions. The LLM identifies the most relevant profile key without receiving its actual value.

Once a mapping is resolved, the extension retrieves the corresponding value from the local profile and fills the field in the browser.

Resolved mappings are cached locally to avoid repeatedly querying the LLM for the same fields.

---

## 📸 Screenshots

### Extension Configuration & Profile Editor

![FormFill Options and Profile Configuration](https://github.com/haricharanbonam/form-filler-ai/blob/main/assets/config.png?raw=true)

### Autofilled Form Example

![FormFill Autofilled Application Form Example](https://github.com/haricharanbonam/form-filler-ai/blob/main/assets/sample.png?raw=true)

---

## 🏗️ Architecture & Stack

- **Framework:** [WXT](https://wxt.dev) + TypeScript (Manifest V3)
- **Testing:** [Vitest](https://vitest.dev) + jsdom + React testing
- **Validation:** [Zod](https://zod.dev)
- **Linting:** [web-ext](https://github.com/mozilla/web-ext)

### Project Structure

```text
src/
├── shared/           # Types, profile schema, synonyms, cache, templates, payload
├── content/          # Scanner, fill engine, toast UI, site adapters
│   └── adapters/     # Google Forms, Greenhouse, Lever, Ashby, Workable, Workday
└── background/       # Background service worker and LLM client

entrypoints/
├── background.ts     # Service worker entrypoint
├── content.ts        # Content script orchestrator
├── options/          # Profile editor, LLM setup, cache management
└── popup/            # Global toggle, per-site toggle, manual fill

tests/                # Unit and integration test suites
├── fixtures/         # HTML fixtures for supported platforms

docs/                 # Architecture notes and manual testing guide
```

---

## 📂 Profile Structure

FormFill uses a local JSON profile to store information that can be reused across applications.

It supports:

- Personal and contact information
- Education and work experience
- Technical skills and certifications
- Projects and achievements
- Nested objects and arrays
- Custom profile fields and synonyms
- Metadata for field descriptions and formatting

Example:

```json
{
  "full_name": "Hari Charan",
  "email": "hari994569k@gmail.com",
  "phone": "+91 xxxxxxx",
  "education": [
    {
      "degree": "B.Tech Computer Science",
      "institution": "SRKR Engineering College",
      "graduation_year": 2027
    }
  ],
  "skills": {
    "languages": ["JavaScript", "Java", "Python"],
    "frameworks": ["React", "Node.js", "Express"]
  }
}
```

The profile remains in browser storage. Only profile key names and descriptions are used for LLM-based field matching.

---

## 🚀 Getting Started

### Development & Checks

```bash
# Run the full verification suite
npm run check

# Run unit and integration tests
npm test

# Build for Chrome (MV3)
npm run build

# Build for Firefox (MV3)
npm run build:firefox
```

### Loading the Unpacked Extension

#### Google Chrome / Chromium / Brave / Edge

1. Navigate to `chrome://extensions/`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the `.output/chrome-mv3` directory.

#### Mozilla Firefox

1. Navigate to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select `.output/firefox-mv3/manifest.json`.

---

## 🧪 Testing

Run the test suite:

```bash
npm test
```

The tests cover profile validation, deterministic matching, LLM payload sanitization, caching, field scanning, and filling behavior.

Canary tests help verify that sensitive profile values do not accidentally enter LLM requests.

---

## 💡 Design Philosophy

FormFill separates understanding what a form asks for from accessing the information needed to answer it.

The LLM helps identify the appropriate profile field. The actual value is resolved locally and filled directly in the browser.

**The goal is simple: make repetitive form filling easier while keeping the user in control.**
