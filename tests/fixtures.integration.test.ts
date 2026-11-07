import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { scanFields, resetFieldIdCounter } from '../src/content/scanner';
import { resolveDeterministically } from '../src/shared/synonyms';
import { fillField, undoFill, NativeSetterStrategy } from '../src/content/fill';
import fakeProfile from '../testbed/profile.fake.json';
import { computeProfileFields } from '../src/shared/profile';

describe('Integration tests with fixtures/*.html', () => {
  const profile = computeProfileFields(fakeProfile);
  const profileKeys = new Set(Object.keys(profile));

  beforeEach(() => {
    resetFieldIdCounter();
    document.body.innerHTML = '';
  });

  function loadFixture(filename: string): void {
    const fixturePath = path.resolve(__dirname, 'fixtures', filename);
    const html = fs.readFileSync(fixturePath, 'utf-8');
    document.body.innerHTML = html;
  }

  it('handles google-forms-like fixture', () => {
    loadFixture('google-forms-like.html');
    const { descriptors, elementMap } = scanFields(document.body);
    expect(descriptors.length).toBeGreaterThanOrEqual(4);

    let filledCount = 0;
    for (const desc of descriptors) {
      const mapping = resolveDeterministically(desc, profileKeys);
      if (mapping) {
        const el = elementMap.get(desc.id)!;
        const res = fillField(desc, el, mapping, profile, 'ISO', [NativeSetterStrategy]);
        if (res.success) filledCount++;
      }
    }

    expect(filledCount).toBeGreaterThanOrEqual(3);
    const nameInput = document.querySelector<HTMLInputElement>('input[aria-label="Full Name"]');
    expect(nameInput?.value).toBe(profile.full_name);
    const emailInput = document.querySelector<HTMLInputElement>('input[aria-label="Email Address"]');
    expect(emailInput?.value).toBe(profile.email);
  });

  it('handles greenhouse-like fixture and skips file inputs', () => {
    loadFixture('greenhouse-like.html');
    const { descriptors, elementMap } = scanFields(document.body);

    // File input must NOT be scanned
    expect(descriptors.some((d) => d.inputType === 'file')).toBe(false);

    for (const desc of descriptors) {
      const mapping = resolveDeterministically(desc, profileKeys);
      if (mapping) {
        const el = elementMap.get(desc.id)!;
        fillField(desc, el, mapping, profile, 'ISO', [NativeSetterStrategy]);
      }
    }

    const fName = document.querySelector<HTMLInputElement>('#first_name');
    expect(fName?.value).toBe(profile.first_name);
    const email = document.querySelector<HTMLInputElement>('#email');
    expect(email?.value).toBe(profile.email);
  });

  it('handles lever-like fixture', () => {
    loadFixture('lever-like.html');
    const { descriptors, elementMap } = scanFields(document.body);

    for (const desc of descriptors) {
      const mapping = resolveDeterministically(desc, profileKeys);
      if (mapping) {
        const el = elementMap.get(desc.id)!;
        fillField(desc, el, mapping, profile, 'ISO', [NativeSetterStrategy]);
      }
    }

    const nameInput = document.querySelector<HTMLInputElement>('input[name="name"]');
    expect(nameInput?.value).toBe(profile.full_name);
    const orgInput = document.querySelector<HTMLInputElement>('input[name="org"]');
    expect(orgInput?.value).toBe(profile.current_company);
  });

  it('handles workday-like fixture', () => {
    loadFixture('workday-like.html');
    const { descriptors, elementMap } = scanFields(document.body);

    for (const desc of descriptors) {
      const mapping = resolveDeterministically(desc, profileKeys);
      if (mapping) {
        const el = elementMap.get(desc.id)!;
        fillField(desc, el, mapping, profile, 'ISO', [NativeSetterStrategy]);
      }
    }

    const fName = document.querySelector<HTMLInputElement>('#input-1');
    expect(fName?.value).toBe(profile.first_name);
    const lName = document.querySelector<HTMLInputElement>('#input-2');
    expect(lName?.value).toBe(profile.last_name);
  });

  it('handles split-address fixture', () => {
    loadFixture('split-address.html');
    const { descriptors, elementMap } = scanFields(document.body);

    for (const desc of descriptors) {
      const mapping = resolveDeterministically(desc, profileKeys);
      if (mapping) {
        const el = elementMap.get(desc.id)!;
        fillField(desc, el, mapping, profile, 'ISO', [NativeSetterStrategy]);
      }
    }

    const house = document.querySelector<HTMLInputElement>('#house');
    expect(house?.value).toBe(profile.house_no);
    const pin = document.querySelector<HTMLInputElement>('#pin');
    expect(pin?.value).toBe(profile.pincode);
  });

  it('handles full-address fixture with template', () => {
    loadFixture('full-address.html');
    const { descriptors, elementMap } = scanFields(document.body);
    expect(descriptors).toHaveLength(1);

    const desc = descriptors[0]!;
    // Mapping using template
    const mapping = {
      field_id: desc.id,
      key: null,
      template: '{house_no}, {street}, {city} - {pincode}',
      confidence: 0.95,
    };
    const el = elementMap.get(desc.id)!;
    fillField(desc, el, mapping, profile, 'ISO', [NativeSetterStrategy]);

    const textarea = document.querySelector<HTMLTextAreaElement>('#full_addr');
    expect(textarea?.value).toBe('12, Sample Street, Testville - 560001');
  });

  it('handles selects fixture and matches degree option', () => {
    loadFixture('selects.html');
    const { descriptors, elementMap } = scanFields(document.body);

    for (const desc of descriptors) {
      const mapping = resolveDeterministically(desc, profileKeys);
      if (mapping) {
        const el = elementMap.get(desc.id)!;
        fillField(desc, el, mapping, profile, 'ISO', [NativeSetterStrategy]);
      }
    }

    const degreeSelect = document.querySelector<HTMLSelectElement>('#degree_select');
    expect(degreeSelect?.value).toBe('btech');
    const countrySelect = document.querySelector<HTMLSelectElement>('#country_select');
    expect(countrySelect?.value).toBe('IN');
  });

  it('handles radios fixture and respects sponsorship / relocation booleans', () => {
    loadFixture('radios.html');
    const { descriptors, elementMap } = scanFields(document.body);

    for (const desc of descriptors) {
      let mappingKey: string | null = null;
      if (desc.label.includes('sponsorship')) mappingKey = 'requires_sponsorship';
      if (desc.label.includes('relocate')) mappingKey = 'willing_to_relocate';

      if (mappingKey) {
        const el = elementMap.get(desc.id)!;
        fillField(
          desc,
          el,
          { field_id: desc.id, key: mappingKey, confidence: 1 },
          profile,
          'ISO',
          [NativeSetterStrategy]
        );
      }
    }

    // requires_sponsorship is false -> "no" checked
    const sponsorNo = document.querySelector<HTMLInputElement>('input[name="sponsorship_req"][value="no"]');
    expect(sponsorNo?.checked).toBe(true);

    // willing_to_relocate is true -> "yes" checked
    const relocateYes = document.querySelector<HTMLInputElement>('input[name="relocation_req"][value="yes"]');
    expect(relocateYes?.checked).toBe(true);
  });

  it('handles checkboxes fixture and skips terms checkbox', () => {
    loadFixture('checkboxes.html');
    const { descriptors } = scanFields(document.body);

    // Terms checkbox must NOT be in descriptors
    expect(descriptors.some((d) => d.name === 'terms')).toBe(false);
  });

  it('handles multi-step fixture and undo functionality', () => {
    loadFixture('multi-step.html');
    const { descriptors, elementMap } = scanFields(document.body);

    const undos = [];
    for (const desc of descriptors) {
      const mapping = resolveDeterministically(desc, profileKeys);
      if (mapping) {
        const el = elementMap.get(desc.id)!;
        const res = fillField(desc, el, mapping, profile, 'ISO', [NativeSetterStrategy]);
        if (res.undo) undos.push(res.undo);
      }
    }

    const nameInput = document.querySelector<HTMLInputElement>('#step1-name')!;
    expect(nameInput.value).toBe(profile.full_name);
    expect(nameInput.classList.contains('ff-filled')).toBe(true);

    // Test Undo
    undoFill(undos);
    expect(nameInput.value).toBe('');
    expect(nameInput.classList.contains('ff-filled')).toBe(false);
  });
});
