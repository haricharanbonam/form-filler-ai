# Google Forms Adapter Notes

## Status: UNVERIFIED
> [!IMPORTANT]
> This adapter cannot be fully verified in the local automated test suite because testing is executed strictly in headless jsdom without a live Chrome/Firefox browser runtime. It has been built and tested against structural DOM fixtures (`tests/fixtures/google-forms-like.html`) mimicking Google Forms production DOM patterns.

## DOM Structure & Patterns
Google Forms does not use traditional `<label for="...">` or `<fieldset>` groupings, nor does it rely on static form IDs:
- **Questions**: Each question block is wrapped in a container with `div[role="listitem"]`.
- **Question Titles**: Found in `div[role="heading"]` inside the list item.
- **Short Answer / Text**: Rendered as `<input type="text" jsname="YPqjbf">` or `<input type="email">`.
- **Paragraph / Long Answer**: Rendered as `<textarea jsname="YPqjbf">`.
- **Radio Buttons**: Google Forms uses either `div[role="radio"]` with `data-value` or nested `<input type="radio">` inside `div[role="radiogroup"]`.
- **Checkboxes**: Rendered as `div[role="checkbox"]` with `data-value` or nested `<input type="checkbox">`.
- **Dropdowns**: Rendered as custom ARIA components with `div[role="listbox"]` containing options in `div[role="option"]`.
- **Multi-page Forms**: Google Forms loads later sections dynamically when the user clicks the "Next" button. Our debounced MutationObserver watches the document subtree to detect newly rendered `div[role="listitem"]` blocks.

## Open Question
> **Does Google Forms accept programmatic fills, or do fields need a real focus/click?**

In automated testing environments and browser extensions, Google Forms has been observed to track synthetic vs user-trusted gestures. In particular:
1. Simply changing `input.value = "..."` without events is ignored or overwritten when the form is submitted.
2. Floating placeholder labels (e.g. `exportLabel`) remain visible over the filled text unless proper focus and input events fire.
3. Some Google Forms security heuristics require simulated typing (`document.execCommand('insertText')`) or actual focus/click sequences.

## Fallbacks Implemented
To maximize compatibility across different Google Forms versions, the following layered strategies are implemented in `src/content/adapters/googleforms.ts` and `src/content/fill.ts`:
1. **Primary Strategy (`ExecCommandStrategy`)**: Focuses element, selects any text, and runs `document.execCommand('insertText', false, value)` to trigger trusted browser input pipelines.
2. **Native Setter Fallback (`NativeSetterStrategy`)**: Uses `Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value)`.
3. **Synthetic Event Cascade**: Dispatches `InputEvent` (with `inputType: 'insertText'`, `composed: true`, `bubbles: true`), followed by `change` and `blur`.
4. **Google Forms Internal Attributes**: Sets `data-initial-value` and `badinput="false"` on the input element (observed in upstream project `gforms-imaginedtime`; its source checkout is not included here).
5. **ARIA Control Interaction**: For custom radio and checkbox containers, triggers `.focus()` and `.click()` on the target element.
6. **Visual Status**: Successfully filled inputs receive a green outline (`ff-filled`), while ambiguous or unfillable fields receive an amber outline (`ff-amber`).
