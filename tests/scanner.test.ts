import { describe, it, expect, beforeEach } from 'vitest';
import { scanFields, resetFieldIdCounter } from '../src/content/scanner';

describe('Scanner DOM heuristics and Hard Rule 2', () => {
  beforeEach(() => {
    resetFieldIdCounter();
    document.body.innerHTML = '';
  });

  it('extracts label via for attribute', () => {
    document.body.innerHTML = `
      <form>
        <label for="fname">First Name</label>
        <input id="fname" type="text" />
      </form>
    `;
    const { descriptors } = scanFields(document.body);
    expect(descriptors).toHaveLength(1);
    expect(descriptors[0]?.label).toBe('First Name');
    expect(descriptors[0]?.kind).toBe('text');
  });

  it('extracts label via wrapping label element', () => {
    document.body.innerHTML = `
      <form>
        <label>
          Email Address
          <input type="email" name="user_email" />
        </label>
      </form>
    `;
    const { descriptors } = scanFields(document.body);
    expect(descriptors).toHaveLength(1);
    expect(descriptors[0]?.label).toBe('Email Address');
    expect(descriptors[0]?.kind).toBe('email');
  });

  it('extracts label via aria-label and aria-labelledby', () => {
    document.body.innerHTML = `
      <form>
        <input type="tel" aria-label="Mobile Number" />
        <span id="pincode-label">Postal Pincode</span>
        <input type="text" aria-labelledby="pincode-label" />
      </form>
    `;
    const { descriptors } = scanFields(document.body);
    expect(descriptors).toHaveLength(2);
    expect(descriptors[0]?.label).toBe('Mobile Number');
    expect(descriptors[0]?.kind).toBe('tel');
    expect(descriptors[1]?.label).toBe('Postal Pincode');
  });

  it('extracts label from nearby heading in Google Forms style div[role=listitem]', () => {
    document.body.innerHTML = `
      <div role="listitem">
        <div role="heading">Your Current City</div>
        <div>
          <input type="text" jsname="YPqjbf" />
        </div>
      </div>
    `;
    const { descriptors } = scanFields(document.body);
    expect(descriptors).toHaveLength(1);
    expect(descriptors[0]?.label).toBe('Your Current City');
  });

  it('extracts select options and label', () => {
    document.body.innerHTML = `
      <form>
        <label for="edu">Highest Degree</label>
        <select id="edu">
          <option value="">Select Degree...</option>
          <option value="btech">Bachelor of Technology</option>
          <option value="ms">Master of Science</option>
        </select>
      </form>
    `;
    const { descriptors } = scanFields(document.body);
    expect(descriptors).toHaveLength(1);
    expect(descriptors[0]?.label).toBe('Highest Degree');
    expect(descriptors[0]?.kind).toBe('select');
    expect(descriptors[0]?.options).toEqual(['Bachelor of Technology', 'Master of Science']);
  });

  it('groups radio buttons into ONE descriptor with choice options', () => {
    document.body.innerHTML = `
      <fieldset>
        <legend>Gender Identity</legend>
        <label><input type="radio" name="gender_group" value="Male" /> Male</label>
        <label><input type="radio" name="gender_group" value="Female" /> Female</label>
        <label><input type="radio" name="gender_group" value="Other" /> Other</label>
      </fieldset>
    `;
    const { descriptors, elementMap } = scanFields(document.body);
    expect(descriptors).toHaveLength(1);
    expect(descriptors[0]?.kind).toBe('radio');
    expect(descriptors[0]?.label).toBe('Gender Identity');
    expect(descriptors[0]?.options).toEqual(['Male', 'Female', 'Other']);
    const mapped = elementMap.get(descriptors[0]!.id);
    expect(Array.isArray(mapped)).toBe(true);
    expect((mapped as HTMLElement[]).length).toBe(3);
  });

  it('Hard Rule 2: NEVER scans password, file, hidden, disabled, readonly, or captcha', () => {
    document.body.innerHTML = `
      <form>
        <input type="password" name="pwd" />
        <input type="file" name="resume" />
        <input type="hidden" name="token" value="abc" />
        <input type="text" disabled value="" label="Disabled Field" />
        <input type="text" readonly value="" label="Readonly Field" />
        <input type="text" class="g-recaptcha-response" />
      </form>
    `;
    const { descriptors } = scanFields(document.body);
    expect(descriptors).toHaveLength(0);
  });

  it('Hard Rule 2: NEVER scans fields that already have values or are already checked', () => {
    document.body.innerHTML = `
      <form>
        <input type="text" id="filled" value="Already Filled Name" />
        <textarea id="filled_area">Existing notes</textarea>
        <fieldset>
          <legend>Selected Radio</legend>
          <label><input type="radio" name="r1" value="A" checked /> A</label>
          <label><input type="radio" name="r1" value="B" /> B</label>
        </fieldset>
      </form>
    `;
    const { descriptors } = scanFields(document.body);
    expect(descriptors).toHaveLength(0);
  });

  it('Hard Rule 2: NEVER scans consent/terms/privacy checkboxes', () => {
    document.body.innerHTML = `
      <form>
        <label>
          <input type="checkbox" id="terms" />
          I agree to the Terms of Service and Privacy Policy
        </label>
      </form>
    `;
    const { descriptors } = scanFields(document.body);
    expect(descriptors).toHaveLength(0);
  });

  it('scans rich text contenteditable element', () => {
    document.body.innerHTML = `
      <label for="cover_bio">Short Bio</label>
      <div id="cover_bio" contenteditable="true" aria-label="Short Bio"></div>
    `;
    const { descriptors } = scanFields(document.body);
    expect(descriptors).toHaveLength(1);
    expect(descriptors[0]?.kind).toBe('richtext');
    expect(descriptors[0]?.label).toBe('Short Bio');
  });
});
