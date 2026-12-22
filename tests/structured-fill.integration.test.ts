import { describe, it, expect, beforeEach } from 'vitest';
import { scanFields, resetFieldIdCounter } from '../src/content/scanner';
import { resolveDeterministically } from '../src/shared/synonyms';
import { fillField, NativeSetterStrategy } from '../src/content/fill';
import {
  computeProfileFields,
  extractProfileMetadata,
  getAvailableProfileKeys,
  getProfileKeyDefs,
} from '../src/shared/profile';
import type { UserProfile } from '../src/shared/types';

describe('Structured profile end-to-end resolution and filling', () => {
  beforeEach(() => {
    resetFieldIdCounter();
    document.body.innerHTML = '';
  });

  it('fills flat primitives, nested objects, string arrays, and indexed repeating sections safely', () => {
    const rawProfile: UserProfile = {
      full_name: 'Hari Charan',
      years_experience: 0,
      requires_sponsorship: false,
      middle_name: null,
      empty_note: '',
      links: {
        github: 'https://github.com/haricharan',
      },
      achievements: ['ICPC Regionalist', 'Smart India Hackathon Winner'],
      projects: [
        { name: 'Formfill', summary: 'Privacy-first browser autofill' },
        { name: 'Pulse', summary: 'Realtime metrics pipeline' },
      ],
      _meta: {
        'links.github': {
          description: 'GitHub profile URL',
          synonyms: ['github profile link'],
        },
        achievements: {
          description: 'Competitive programming and hackathon awards',
          synonyms: ['key achievements'],
        },
        'projects[].name': {
          description: 'Project title',
          synonyms: ['project name'],
        },
        'projects[].summary': {
          description: 'Project purpose and implementation summary',
          synonyms: ['project summary'],
        },
      },
    };

    const profile = computeProfileFields(rawProfile);
    const availableKeys = getAvailableProfileKeys(profile);
    const metadata = extractProfileMetadata(profile);
    const defs = getProfileKeyDefs(profile);

    expect(defs.some((d) => d.key.startsWith('_meta'))).toBe(false);
    expect(availableKeys.has('middle_name')).toBe(false);
    expect(availableKeys.has('empty_note')).toBe(false);

    document.body.innerHTML = `
      <form>
        <label for="f_name">Full Name</label>
        <input id="f_name" type="text" />

        <label for="f_exp">Years of Experience</label>
        <input id="f_exp" type="number" />

        <fieldset>
          <legend>Will you require sponsorship?</legend>
          <label><input type="radio" name="sponsor" value="Yes" /> Yes</label>
          <label><input type="radio" name="sponsor" value="No" /> No</label>
        </fieldset>

        <label for="f_gh">GitHub Profile Link</label>
        <input id="f_gh" type="url" />

        <label for="f_ach">Key Achievements</label>
        <textarea id="f_ach"></textarea>

        <fieldset>
          <legend>Project 1</legend>
          <label for="p1_name">Project Name</label>
          <input id="p1_name" type="text" />
          <label for="p1_sum">Project Summary</label>
          <textarea id="p1_sum"></textarea>
        </fieldset>

        <fieldset>
          <legend>Project 2</legend>
          <label for="p2_name">Project Name</label>
          <input id="p2_name" type="text" />
          <label for="p2_sum">Project Summary</label>
          <textarea id="p2_sum"></textarea>
        </fieldset>

        <fieldset>
          <legend>Project 3</legend>
          <label for="p3_name">Project Name</label>
          <input id="p3_name" type="text" />
        </fieldset>
      </form>
    `;

    const { descriptors, elementMap } = scanFields(document.body);

    for (const desc of descriptors) {
      const mapping = resolveDeterministically(desc, availableKeys, metadata);
      if (mapping) {
        const el = elementMap.get(desc.id)!;
        fillField(desc, el, mapping, profile, 'ISO', [NativeSetterStrategy]);
      }
    }

    expect((document.getElementById('f_name') as HTMLInputElement).value).toBe('Hari Charan');
    expect((document.getElementById('f_exp') as HTMLInputElement).value).toBe('0');
    const noRadio = document.querySelector<HTMLInputElement>('input[name="sponsor"][value="No"]');
    expect(noRadio?.checked).toBe(true);
    expect((document.getElementById('f_gh') as HTMLInputElement).value).toBe('https://github.com/haricharan');
    expect((document.getElementById('f_ach') as HTMLTextAreaElement).value).toBe(
      '• ICPC Regionalist\n• Smart India Hackathon Winner'
    );

    expect((document.getElementById('p1_name') as HTMLInputElement).value).toBe('Formfill');
    expect((document.getElementById('p1_sum') as HTMLTextAreaElement).value).toBe(
      'Privacy-first browser autofill'
    );
    expect((document.getElementById('p2_name') as HTMLInputElement).value).toBe('Pulse');
    expect((document.getElementById('p2_sum') as HTMLTextAreaElement).value).toBe(
      'Realtime metrics pipeline'
    );

    // Project 3 has no projects[2] entry -> must remain blank, NOT fall back to projects[0]
    expect((document.getElementById('p3_name') as HTMLInputElement).value).toBe('');
  });
});
