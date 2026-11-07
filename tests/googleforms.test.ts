import { describe, it, expect, beforeEach } from 'vitest';
import {
  isGoogleForms,
  scanGoogleForms,
  fillGoogleFormsElement,
} from '../src/content/adapters/googleforms';
import { resetFieldIdCounter } from '../src/content/scanner';

describe('Google Forms Adapter', () => {
  beforeEach(() => {
    resetFieldIdCounter();
    document.body.innerHTML = '';
  });

  it('detects Google Forms via hostname or form action', () => {
    expect(isGoogleForms('docs.google.com')).toBe(false); // pathname not /forms/
    document.body.innerHTML = '<form action="https://docs.google.com/forms/u/0/d/e/123/formResponse"></form>';
    expect(isGoogleForms('example.com', document)).toBe(true);
  });

  it('scans text, radio, and textarea questions from div[role=listitem]', () => {
    document.body.innerHTML = `
      <div role="listitem">
        <div role="heading">Your Full Name</div>
        <div><input type="text" jsname="YPqjbf" /></div>
      </div>

      <div role="listitem">
        <div role="heading">Gender</div>
        <div role="radiogroup">
          <div role="radio" data-value="Male" aria-checked="false">Male</div>
          <div role="radio" data-value="Female" aria-checked="false">Female</div>
        </div>
      </div>

      <div role="listitem">
        <div role="heading">Cover Note</div>
        <div><textarea jsname="YPqjbf"></textarea></div>
      </div>
    `;

    const { descriptors, elementMap } = scanGoogleForms(document.body);
    expect(descriptors).toHaveLength(3);

    expect(descriptors[0]?.label).toBe('Your Full Name');
    expect(descriptors[0]?.kind).toBe('text');

    expect(descriptors[1]?.label).toBe('Gender');
    expect(descriptors[1]?.kind).toBe('radio');
    expect(descriptors[1]?.options).toEqual(['Male', 'Female']);

    expect(descriptors[2]?.label).toBe('Cover Note');
    expect(descriptors[2]?.kind).toBe('textarea');
  });

  it('fills text input and sets google forms attributes', () => {
    document.body.innerHTML = `
      <div role="listitem">
        <div role="heading">Your Full Name</div>
        <div><input type="text" id="g-name" jsname="YPqjbf" /></div>
      </div>
    `;
    const { descriptors, elementMap } = scanGoogleForms(document.body);
    const input = elementMap.get(descriptors[0]!.id) as HTMLElement;

    const filled = fillGoogleFormsElement(input, 'text', 'Ada Lovelace');
    expect(filled).toBe(true);
    expect((input as HTMLInputElement).value).toBe('Ada Lovelace');
    expect(input.getAttribute('data-initial-value')).toBe('Ada Lovelace');
    expect(input.getAttribute('badinput')).toBe('false');
    expect(input.classList.contains('ff-filled')).toBe(true);
  });

  it('fills custom radio div element and clicks target', () => {
    document.body.innerHTML = `
      <div role="listitem">
        <div role="heading">Gender</div>
        <div role="radiogroup">
          <div id="radio-male" role="radio" data-value="Male" aria-checked="false">Male</div>
          <div id="radio-female" role="radio" data-value="Female" aria-checked="false">Female</div>
        </div>
      </div>
    `;
    const { descriptors, elementMap } = scanGoogleForms(document.body);
    const radios = elementMap.get(descriptors[0]!.id) as HTMLElement[];

    let clickedId = '';
    radios.forEach((r) =>
      r.addEventListener('click', () => {
        clickedId = r.id;
      })
    );

    const filled = fillGoogleFormsElement(radios, 'radio', 'Female', descriptors[0]!.options);
    expect(filled).toBe(true);
    expect(clickedId).toBe('radio-female');
  });
});
