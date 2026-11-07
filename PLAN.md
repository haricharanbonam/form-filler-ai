# formfill: build plan (single project, Windows, local)

You are building a personal Chrome/Firefox extension called "formfill" for ONE user. When form fields appear on a page, it fills them from a local JSON profile. An LLM is used only to understand unfamiliar field labels ("Name" / "Full name" / "Candidate name" / "Applicant name", address split into parts vs one "Full address" box) and map them to profile KEYS.

The user reviews and clicks Next / Submit themselves. The extension never does.

Priority targets: (1) Google Forms, (2) job application pages: Greenhouse, Lever, Ashby, Workable, generic career pages, Workday last.
There is NO server. The LLM call is a `fetch` from the extension's background worker to an OpenAI-compatible `/chat/completions` endpoint (base URL, model, API key set on the options page). Gemini must work through its OpenAI-compatible endpoint: base URL `https://generativelanguage.googleapis.com/v1beta/openai/`.

## 0. Boundaries (read first, never break)
- Work ONLY inside this project folder. Do not read, list, search or write anything outside it: not the user's home folder, Documents, Downloads, browser profiles, SSH keys, other repos, environment secrets.
- Reference repos are already cloned (read-only) in `./ref/`. Read their source for ideas and reusable logic. Never edit them, never import from them at runtime. Copy code only from permissively licensed ones (MIT / Apache-2.0 / BSD; check each LICENSE file), and list every copy in `THIRD_PARTY.md` with its source and license. GPL / MPL / no license: ideas only. Never copy hardcoded API keys.
- Do not open browsers, do not run or load the extension, do not install anything globally, no admin rights, no system package installs. Dependencies are already installed; if one more npm package is truly needed, `npm install` it locally and log why in DECISIONS.md.
- Do not use the internet unless a missing fact blocks you. Everything you need is in `./ref/` and in this file.
- No git push, no publishing, no store submissions. Local `git commit` at the end of each phase is fine.
- Use only FAKE data in code and tests (`testbed/profile.fake.json`). Never invent or store real personal data.
- Do not ask the user questions. Decide, write one line in DECISIONS.md, continue.
- Windows: use cross-platform npm scripts and Node (no bash-only scripts, no hardcoded `/` or `\` paths).

## 1. Hard rules for the product (add a test for each)
1. PRIVACY: the LLM payload may contain only field descriptors (label text, aria-label, placeholder, name/id/autocomplete attributes, input kind, option lists, nearest heading, hostname) plus the profile KEY NAMES with short descriptions. NEVER profile values, values already typed on the page, password fields, or arbitrary page text. Build the payload in exactly one function, `buildLlmPayload()`, and unit-test it with canary profile values that must never appear in the serialized payload.
2. NEVER click or dispatch submit / next / previous / any button. NEVER fill: password, file, hidden, disabled, readonly, captcha, consent/terms/authorization checkboxes, or any field that already has a value. Leave legal / EEO / disability / consent questions blank unless the profile has an explicit key for them.
3. The API key lives in `storage.local` and is used only in the background worker. Content scripts must never see it.
4. No telemetry, no analytics, no remote code, no network calls except the configured LLM endpoint.

## 2. Stack and layout
WXT + TypeScript (Manifest V3), Vitest + jsdom for tests, Zod for validation, `web-ext lint` for the Firefox build. Options page and popup: tiny, vanilla TS.

```
src/shared/   types.ts  profile.ts  synonyms.ts  options.ts  template.ts  payload.ts  cache.ts
src/content/  scanner.ts  fill.ts  observer.ts  ui.ts  adapters/{googleforms,greenhouse,lever,generic}.ts
src/background/  llm.ts  index.ts
entrypoints/  background.ts  content.ts  options/  popup/
tests/        unit + fixtures/*.html (hand-written, one per pattern)
testbed/      profile.fake.json  mock-llm.mjs
docs/         GOOGLE-FORMS-NOTES.md  MANUAL-TESTS.md
```
Scripts: `check` = `tsc --noEmit && vitest run && wxt build && wxt build -b firefox && web-ext lint -s .output/firefox-mv3`. `check` must pass before every commit.

## 3. Data flow
```
page DOM -> content script scanner -> FieldDescriptor[]
  |- deterministic resolver (autocomplete attr, synonyms, fuzzy) -> resolved
  `- unresolved -> background worker
        |- cache lookup (hostname + field signature)
        `- miss -> buildLlmPayload() -> fetch LLM -> zod-validate -> mappings
  <- mappings (profile KEYS or templates, never values)
content script renders values locally from the profile -> fills -> marks filled, offers Undo
```

## 4. Types (src/shared/types.ts)
```ts
type FieldKind = 'text'|'textarea'|'email'|'tel'|'url'|'number'|'date'|'select'|'radio'|'checkbox'|'combobox'|'richtext';
interface FieldDescriptor {
  id: string; kind: FieldKind; label: string; hint?: string; placeholder?: string;
  name?: string; htmlId?: string; autocomplete?: string; inputType?: string;
  section?: string; options?: string[]; required?: boolean; maxLength?: number; pattern?: string;
}
interface ProfileKeyDef { key: string; description: string; type: 'string'|'boolean'|'number'|'date'|'enum'; computed?: boolean }
interface Mapping { field_id: string; key: string|null; template?: string; confidence: number }
```
Radio and checkbox groups are ONE descriptor (label = the question text, options = choice labels).

## 5. LLM contract
System prompt (short): "You map web form fields to keys of a user's profile. You are never given the user's values. Return JSON only matching the schema. Use key=null when no profile key fits. Use `template` (placeholders like {house_no}) only when one field needs several keys combined, e.g. a single 'Full address' box. Placeholders must be existing keys."
User message: `{ "site": "<hostname>", "profile_keys": [{key, description, type}], "fields": [FieldDescriptor...] }`
Response: `{ "mappings": [{ "field_id": "...", "key": "full_name" | null, "template": "{house_no}, {street}, {city} - {pincode}", "confidence": 0.0 }] }`
- Use `response_format: {type: "json_object"}` when supported, else extract JSON defensively. Validate with Zod; drop mappings whose key or template placeholders are not in the profile; drop confidence < 0.5.
- One call per batch of unresolved fields; debounce DOM mutations ~600 ms. Timeout 20 s, one retry, then fail quietly (the extension must still work with the dictionary alone).
- Cache in `storage.local`: `hostname + hash(label|kind|options)` -> mapping. Negative results cached with a TTL (7 days). Cache never stores values. "Clear cache" button in options.

## 6. Deterministic resolver (runs first, saves LLM calls)
1. HTML `autocomplete` tokens (given-name, family-name, email, tel, postal-code, street-address, address-line1, organization, ...).
2. Normalized label/name/placeholder against a synonym dictionary, e.g. full_name <- name, full name, your name, candidate name, applicant name, legal name; first_name <- first name, given name, forename; email <- email, e-mail, mail id; phone <- mobile, contact number, phone no, whatsapp; include Indian terms (pincode, PIN code, district, mobile no, CTC, notice period). No Aadhaar/PAN default keys.
3. Fuzzy (Levenshtein / token) match above a high threshold.
Anything unresolved goes to the LLM.

## 7. Profile
User edits a JSON object on the options page (textarea with validation, "load sample" button). Default keys with descriptions (the LLM reads these, so write them well): full_name, first_name, middle_name, last_name, email, phone, phone_country_code, phone_national, dob (ISO), gender, address_line1, house_no, street, locality, city, district, state, pincode, country, linkedin_url, github_url, portfolio_url, current_company, current_title, years_experience, current_ctc, expected_ctc, notice_period_days, current_location, preferred_location, highest_education, college, graduation_year, cgpa, work_authorization_text, requires_sponsorship (boolean), willing_to_relocate (boolean), skills_summary, short_bio, cover_letter_default. `full_name` and `full_address` are computed when absent. The user may add custom keys with descriptions. Never log profile values.

## 8. Filling (src/content/fill.ts)
Put strategies behind a small interface so they can be tested.
Text-like inputs, in order:
1. `el.focus(); el.select(); document.execCommand('insertText', false, value)` (browser-generated input events; works with most frameworks and Google Forms).
2. Fallback: native value setter (`Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el, v)`, same for textarea), then dispatch `InputEvent('input', {bubbles:true, composed:true, inputType:'insertText', data:v})`, `change`, `blur`.
3. Re-read the value afterwards; if a framework reverted it, retry once with the other strategy, then mark the field amber (needs attention). No loops.
Other kinds:
- select: pick the option with the option matcher, set via native setter, dispatch `input` and `change`.
- radio/checkbox groups: click the real control or the ARIA `role=radio|checkbox` wrapper (Google Forms uses these). Never tick consent/terms.
- combobox (react-select, Greenhouse, Workday): focus, type text, wait up to 2 s for `[role=option]`, click the best match; if none, clear what was typed and mark amber.
- date: render from the ISO profile value to the placeholder/pattern (dd/mm/yyyy, mm/dd/yyyy, yyyy-mm-dd; `type=date` takes ISO).
- richtext (contenteditable): focus, `execCommand('insertText')`.
Option matcher: normalize, exact, synonym tables (yes/no/true/false, gender, country names and codes, state names and abbreviations, months, degrees), then token overlap/Levenshtein. Booleans map to Yes/No-like options. Ambiguous or no match: leave untouched, mark amber.
Behavior: debounced MutationObserver rescans when fields appear (multi-step forms, SPA route changes). Fill each field at most once per page load; never overwrite a non-empty field or one the user edited after we filled it. Green outline = filled, amber = needs attention. Small toast "Filled N fields. Undo" (undo restores previous values). Popup: global switch, per-site switch, "Fill now". Scanner handles open shadow roots and same-origin iframes; content script runs with `all_frames` for known ATS embeds.

## 9. Site adapters (generic scanner first; adapters only for quirks)
- googleforms: question blocks are `div[role=listitem]` with a heading and an input referencing the label via `aria-labelledby`; radios/checkboxes are `div[role=radio|checkbox]` with `aria-label`/`data-value`; dropdowns are `div[role=listbox]` opening a popup list; later sections appear after the user clicks Next (the observer must catch them). Never rely on obfuscated class names. This adapter CANNOT be verified here (no browser): build it from these patterns, test on hand-written fixtures that mimic them, and mark it UNVERIFIED in `docs/GOOGLE-FORMS-NOTES.md` together with the open question "does Google Forms accept programmatic fills, or do fields need a real focus/click?" and the fallbacks implemented for it.
- greenhouse: React inputs, custom question comboboxes, location autocomplete, EEO radios (leave blank).
- lever: mostly plain inputs plus custom questions; file upload zone (skip).
- ashby, workable: generic scanner plus quirks seen in `./ref/`.
- workday (last, partial support is fine): `data-automation-id` comboboxes, multi-page, labels in separate elements.

## 10. Debug feature (required, so the user can send real-page data back)
Options page "Debug" switch and a "Copy page scan" button: copies the scan result (field descriptors and the chosen mapping per field, NEVER profile values) as JSON to the clipboard. Console logging of scan results behind the same switch.

## 11. Tests (jsdom only, no real browser)
Unit: scanner (label via `for`, wrapping label, aria-label, aria-labelledby, placeholder, nearby text), synonym mapper, template renderer, option matcher, date formatting, cache, Zod validation, privacy canary test. Integration on `tests/fixtures/*.html`: google-forms-like, greenhouse-like, lever-like, workday-like, split-address, full-address, selects, radios, checkboxes, comboboxes, multi-step form with late fields. Use `react` + `react-dom` inside jsdom to prove the native-setter strategy updates React-controlled inputs. jsdom has no `execCommand`: test the native-setter path and logic in jsdom and list the execCommand path under "verify in a real browser" in `docs/MANUAL-TESTS.md`. LLM layer: mock server `testbed/mock-llm.mjs` (plain node http); real-LLM smoke test only when `LLM_API_KEY` is set. Assert in tests: nothing is submitted, existing values untouched, unknown fields left blank.

## 12. Phases (commit after each; `npm run check` green)
- P1 Core: types, profile + Zod, synonyms, scanner, option matcher, template renderer, privacy payload builder, cache. Read `./ref/` first and write `docs/REFERENCE-NOTES.md` (what to reuse, license of each).
- P2 Fill engine and fixtures (section 8, 11).
- P3 LLM layer: background worker, OpenAI-compatible client, retries, mock server, canary test.
- P4 Google Forms adapter and notes.
- P5 Greenhouse, Lever, Ashby, Workable adapters, then Workday partial.
- P6 UI: options (profile editor, LLM settings with "test connection", cache clear, debug), popup, toast + undo.
- P7 Firefox build + `web-ext lint`; make the options page mobile-friendly (the user will later try Firefox for Android).
- P8 Docs: `README.md`, `docs/MANUAL-TESTS.md` (click-through checklist for real Google Forms and career pages, including the execCommand path and the Google Forms question), `THIRD_PARTY.md`, `HANDOFF.md` (what works, what is flaky, how to load unpacked in Chrome from `.output/chrome-mv3`, known limits).

## 13. State files (so work survives interruptions)
Append to `PROGRESS.md` after each meaningful step (done, next). Keep `DECISIONS.md` (one line per choice) and `BLOCKERS.md`. At the start of every session read them first and continue. If stuck after 3 materially different attempts, log in BLOCKERS.md and move to the next phase.

## 14. Done means
`npm run check` passes; every item in section 11 exists and passes; chrome and firefox builds exist in `.output/`; docs from P8 exist; Google Forms adapter is documented as UNVERIFIED; no rule in sections 0 and 1 is violated. Then write an empty file `DONE`.
