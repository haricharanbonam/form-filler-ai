# Manual Testing & Real Browser Verification Guide

This checklist guides manual verification in real Chrome and Firefox browsers. Automated headless tests (jsdom) verify deterministic mapping, native setters, and payload privacy, but certain browser-native APIs (`document.execCommand`, live React event propagation, and Google Forms bot protection) must be validated in live browser sessions.

---

## 1. Google Forms Click-Through Checklist

### Target Verification:
- [ ] Open a live Google Form (e.g. single-page or multi-section form).
- [ ] Confirm the form remains unchanged until **Fill Now** is clicked in the extension popup.
- [ ] Click **Fill Now** and verify matching fields are filled.
- [ ] Verify that short-answer and paragraph fields are outlined in **green** (`ff-filled`).
- [ ] Verify that Google Forms floating placeholder labels do not overlap the auto-filled text.
- [ ] **Open Question Verification**:
  - *Does Google Forms accept programmatic fills, or do fields need a real focus/click?*
  - Test: Type into a field or press Tab through the form.
  - Test: Click "Submit". If Google Forms displays *"This is a required question"* on an input filled by formfill, observe whether:
    - `ExecCommandStrategy` (`document.execCommand('insertText')`) resolved the validation.
    - If needed, pressing Space or focusing triggers Google Forms internal validation.
- [ ] **Multi-Page Forms**: Click "Next", then click **Fill Now** again to fill the newly rendered section.
- [ ] Click "Undo" on the bottom-right toast and verify all filled fields are cleared to their prior states.

---

## 2. Job Application Platforms (Greenhouse, Lever, Ashby, Workable, Workday)

### Greenhouse:
- [ ] Open a job application page on `boards.greenhouse.io`.
- [ ] Confirm no fields are filled until **Fill Now** is clicked, then verify First Name, Last Name, Email, Phone, and LinkedIn URL.
- [ ] **EEO Protection**: Verify that Voluntary Self-Identification questions (Race, Veteran Status, Gender Identity, Disability) are **left blank**.
- [ ] **File Protection**: Verify that the Resume / Cover Letter file upload button is completely untouched.

### Lever:
- [ ] Open a job application page on `jobs.lever.co`.
- [ ] Click **Fill Now** and verify Full Name, Email, Phone, Current Company, and GitHub/Portfolio URLs fill properly.
- [ ] Verify file drop zones remain completely untouched.

### Workday:
- [ ] Open a Workday career application page (`myworkdayjobs.com`).
- [ ] Click **Fill Now** and verify that fields with `data-automation-id` attributes (e.g., `legalNameSection_firstName`, `email`) are identified and populated.
- [ ] Click through to Step 2, then click **Fill Now** again to populate the new stage.

---

## 3. Options Page & Debug Features

- [ ] Open Extension Options:
  - Right-click extension icon -> **Options** (or click the ⚙ icon in the popup).
- [ ] **Profile Editor**:
  - Edit a value in the JSON textarea.
  - Introduce an intentional syntax error (e.g. missing quote) and click **Save Profile**. Confirm red error banner appears.
  - Click **Load Sample Profile** and verify standard sample fields populate.
- [ ] **LLM Configuration**:
  - Enter your OpenAI or Gemini endpoint base URL (`https://generativelanguage.googleapis.com/v1beta/openai/`) and API key.
  - Click **Test Connection**. Verify green success message.
- [ ] **Cache Clearing**:
  - Click **Clear Mappings Cache**. Confirm confirmation message appears.
- [ ] **Debug Copy Page Scan**:
  - Open any form page.
  - Open the formfill popup and click **Copy Page Scan (Debug)**.
  - Paste into a text editor and verify that the clipboard contains an array of `FieldDescriptor` objects with field metadata, **and zero personal profile values**.

---

## 4. Mobile Responsiveness (Firefox for Android)

- [ ] In Firefox or Chrome DevTools, toggle mobile device emulation (width: 375px).
- [ ] Open `options.html`.
- [ ] Verify all form elements and buttons stack vertically without horizontal scrollbars.
- [ ] Verify touch buttons have at least 44px height for comfortable tapping.
