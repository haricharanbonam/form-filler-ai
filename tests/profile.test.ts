import { describe, it, expect } from 'vitest';
import {
  UserProfileSchema,
  computeProfileFields,
  extractProfileMetadata,
  formatProfileValue,
  getAvailableProfileKeys,
  getProfileKeyDefs,
  isMetadataPath,
  resolveProfilePath,
} from '../src/shared/profile';
import fakeProfile from '../testbed/profile.fake.json';

describe('Profile and Zod schema', () => {
  it('validates testbed fake profile against UserProfileSchema', () => {
    const parseResult = UserProfileSchema.safeParse(fakeProfile);
    expect(parseResult.success).toBe(true);
  });

  it('preserves existing flat profiles without migration-related data loss', () => {
    const serialized = JSON.stringify(fakeProfile);
    const parsed = JSON.parse(serialized);
    const validation = UserProfileSchema.safeParse(parsed);
    expect(validation.success).toBe(true);
    if (validation.success) {
      expect(validation.data).toEqual(fakeProfile);
    }
  });

  it('validates recursive nested objects, arrays, numbers, booleans, and null', () => {
    const structured = {
      full_name: 'Ada Lovelace',
      years_experience: 0,
      requires_sponsorship: false,
      middle_name: null,
      links: {
        github: 'https://github.com/ada',
        blog: { personal: 'https://ada.dev' },
      },
      achievements: ['Won Hackathon 2024', 'Published paper'],
      matrix: [
        ['a', 'b'],
        [1, 2],
      ],
      projects: [
        {
          name: 'Analytical Engine',
          summary: 'First general-purpose algorithm',
          featured: true,
        },
      ],
      _meta: {
        'projects[].summary': {
          description: 'Project purpose and key technical details',
          synonyms: ['project summary', 'project description'],
        },
        achievements: {
          description: 'Awards and competitive accomplishments',
          synonyms: ['honors', 'awards'],
        },
      },
    };

    const res = UserProfileSchema.safeParse(structured);
    expect(res.success).toBe(true);
  });

  it('rejects malformed _meta entries', () => {
    const invalidMeta = {
      full_name: 'Ada',
      _meta: {
        achievements: {
          synonyms: 'not-an-array',
        },
      },
    };
    const res = UserProfileSchema.safeParse(invalidMeta);
    expect(res.success).toBe(false);
  });

  it('computes full_name when missing from first, middle, last', () => {
    const partial = {
      first_name: 'John',
      middle_name: 'Quincy',
      last_name: 'Public',
    };
    const computed = computeProfileFields(partial);
    expect(computed.full_name).toBe('John Quincy Public');
  });

  it('computes full_address when missing from parts', () => {
    const partial = {
      house_no: '42',
      street: 'Baker St',
      locality: 'Marylebone',
      city: 'London',
      state: 'Greater London',
      pincode: 'NW1 6XE',
      country: 'UK',
    };
    const computed = computeProfileFields(partial);
    expect(computed.full_address).toBe('42, Baker St, Marylebone, London, Greater London, NW1 6XE, UK');
  });

  it('keeps existing full_name and full_address if already provided', () => {
    const profile = {
      full_name: 'Explicit Name',
      full_address: 'Explicit Address',
      first_name: 'Other',
    };
    const computed = computeProfileFields(profile);
    expect(computed.full_name).toBe('Explicit Name');
    expect(computed.full_address).toBe('Explicit Address');
  });

  it('resolves nested object properties and indexed array paths safely', () => {
    const profile = {
      links: { github: 'https://github.com/ada' },
      projects: [
        { name: 'Engine', summary: 'Math engine' },
        { name: 'Compiler', summary: 'Fast compiler' },
      ],
      achievements: ['First place', 'Second place'],
    };

    expect(resolveProfilePath(profile, 'links.github')).toBe('https://github.com/ada');
    expect(resolveProfilePath(profile, 'projects[0].name')).toBe('Engine');
    expect(resolveProfilePath(profile, 'projects[1].summary')).toBe('Fast compiler');
    expect(resolveProfilePath(profile, 'projects.0.name')).toBe('Engine');
    expect(resolveProfilePath(profile, 'achievements[1]')).toBe('Second place');

    // Missing indices or invalid traversals never throw
    expect(resolveProfilePath(profile, 'projects[5].name')).toBeUndefined();
    expect(resolveProfilePath(profile, 'achievements[9]')).toBeUndefined();
    expect(resolveProfilePath(profile, 'links.github.nested')).toBeUndefined();
    expect(resolveProfilePath(profile, 'nonexistent[0].foo')).toBeUndefined();
  });

  it('formats arrays of strings with bullet points for textareas and custom separators', () => {
    const profile = {
      achievements: ['Winner ICPC', 'Top 1% Kaggle'],
      tags: ['TypeScript', 'Rust'],
      _meta: {
        tags: { separator: ' | ' },
      },
    };

    expect(formatProfileValue(profile.achievements, 'achievements', profile, 'textarea')).toBe(
      '• Winner ICPC\n• Top 1% Kaggle'
    );
    expect(formatProfileValue(profile.achievements, 'achievements', profile, 'text')).toBe(
      'Winner ICPC, Top 1% Kaggle'
    );
    expect(formatProfileValue(profile.tags, 'tags', profile, 'textarea')).toBe(
      'TypeScript | Rust'
    );
  });

  it('does not serialize arrays of objects into JSON strings', () => {
    const profile = {
      projects: [
        { name: 'Formfill', summary: 'Autofill extension' },
      ],
      opaqueItems: [{ foo: 1, bar: 2 }],
      templatedProjects: [
        { name: 'Formfill', stack: 'TS' },
      ],
      _meta: {
        templatedProjects: { itemTemplate: '{name} ({stack})' },
      },
    };

    const renderedMeaningful = formatProfileValue(profile.projects, 'projects', profile, 'textarea');
    expect(renderedMeaningful).toBe('• Formfill: Autofill extension');
    expect(String(renderedMeaningful)).not.toContain('{');

    // Opaque objects without meaningful keys or itemTemplate return null instead of JSON
    expect(formatProfileValue(profile.opaqueItems, 'opaqueItems', profile, 'textarea')).toBeNull();

    // Explicit itemTemplate works cleanly
    expect(formatProfileValue(profile.templatedProjects, 'templatedProjects', profile, 'textarea')).toBe(
      '• Formfill (TS)'
    );
  });

  it('excludes _meta and null/empty values from fillable keys and definitions', () => {
    const profile = {
      full_name: 'Tester',
      middle_name: null,
      short_bio: '   ',
      years_experience: 0,
      requires_sponsorship: false,
      favorite_editor: 'VS Code',
      projects: [
        { name: 'Alpha', summary: 'First project', emptyNote: '' },
      ],
      _meta: {
        'projects[].summary': {
          description: 'Detailed summary of project purpose and architecture',
          synonyms: ['project overview'],
        },
        favorite_editor: {
          description: 'Preferred code editor',
        },
      },
    };

    const defs = getProfileKeyDefs(profile);
    const available = getAvailableProfileKeys(profile);

    expect(defs.some((d) => d.key === 'full_name')).toBe(true);
    expect(defs.some((d) => d.key === 'years_experience')).toBe(true);
    expect(defs.some((d) => d.key === 'requires_sponsorship')).toBe(true);
    expect(defs.some((d) => d.key === 'favorite_editor')).toBe(true);
    expect(defs.some((d) => d.key === 'projects[0].name')).toBe(true);

    // Null & empty excluded
    expect(available.has('middle_name')).toBe(false);
    expect(available.has('short_bio')).toBe(false);
    expect(available.has('projects[0].emptyNote')).toBe(false);

    // _meta excluded everywhere
    expect(isMetadataPath('_meta')).toBe(true);
    expect(isMetadataPath('_meta.favorite_editor')).toBe(true);
    expect(available.has('_meta')).toBe(false);
    expect(defs.some((d) => d.key.startsWith('_meta'))).toBe(false);
    expect(resolveProfilePath(profile, '_meta.favorite_editor.description')).toBeUndefined();

    // Custom descriptions applied (including wildcard projects[].summary)
    const projSummaryDef = defs.find((d) => d.key === 'projects[0].summary');
    expect(projSummaryDef?.description).toBe('Detailed summary of project purpose and architecture');
    expect(defs.find((d) => d.key === 'favorite_editor')?.description).toBe('Preferred code editor');
    expect(extractProfileMetadata(profile)['projects[].summary']?.synonyms).toEqual(['project overview']);
  });
});
