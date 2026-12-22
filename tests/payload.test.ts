import { describe, it, expect } from 'vitest';
import { buildLlmPayload } from '../src/shared/payload';
import type { FieldDescriptor, ProfileKeyDef } from '../src/shared/types';
import { getProfileKeyDefs } from '../src/shared/profile';

describe('Privacy Canary Test (Hard Rule 1)', () => {
  it('LLM payload NEVER includes profile values or password fields', () => {
    // Canary secret profile values (including nested objects and arrays)
    const canarySecrets = {
      full_name: 'CANARY_SECRET_FULL_NAME_XYZ_999',
      email: 'canary.secret.xyz999@secret-domain-canary.org',
      phone: '+91 9999999999_CANARY_PHONE',
      address_line1: 'TOP_SECRET_BUNKER_SUITE_777',
      dob: '1990-12-25',
      short_bio: 'CONFIDENTIAL_BIOGRAPHICAL_CANARY_NOTE_888',
      secret_token: 'SUPER_SECRET_CANARY_VALUE_42',
      links: {
        portfolio: 'https://CANARY_SECRET_PORTFOLIO.example',
      },
      achievements: ['CANARY_SECRET_AWARD_2025'],
      projects: [
        {
          name: 'CANARY_SECRET_PROJECT_ALPHA',
          summary: 'CANARY_SECRET_PROJECT_SUMMARY',
        },
      ],
      _meta: {
        'projects[].summary': {
          description: 'Purpose and architecture of the project',
        },
      },
    };

    const profileKeys: ProfileKeyDef[] = getProfileKeyDefs(canarySecrets);

    const fields: FieldDescriptor[] = [
      {
        id: 'f1',
        kind: 'text',
        label: 'Candidate Full Name',
        placeholder: 'Enter your name',
        name: 'fullName',
      },
      {
        id: 'f2',
        kind: 'email',
        label: 'Email Address',
        autocomplete: 'email',
      },
      {
        id: 'f3',
        kind: 'text',
        label: 'Password',
        inputType: 'password', // should be excluded by builder
      },
      {
        id: 'f4',
        kind: 'textarea',
        label: 'Project Summary',
        groupIndex: 0,
      },
    ];

    const result = buildLlmPayload('example.careers.com', profileKeys, fields);

    // 1. Password field must be filtered out
    expect(result.userPayload.fields.some((f) => f.inputType === 'password')).toBe(false);

    // 2. Canary secret values (flat, nested, and array) must NEVER appear in serialized payload
    const serialized = result.serializedUserPayload;
    expect(serialized).not.toContain('CANARY_SECRET');
    expect(serialized).not.toContain('TOP_SECRET');
    expect(serialized).not.toContain('CONFIDENTIAL_BIOGRAPHICAL');
    expect(serialized).not.toContain('SUPER_SECRET');

    // 3. Keys and custom _meta descriptions are present, _meta itself is excluded
    expect(serialized).toContain('full_name');
    expect(serialized).toContain('links.portfolio');
    expect(serialized).toContain('projects[0].summary');
    expect(serialized).toContain('Purpose and architecture of the project');
    expect(result.userPayload.profile_keys.some((k) => k.key.startsWith('_meta'))).toBe(false);
    expect(serialized).toContain('Candidate Full Name');
    expect(serialized).toContain('example.careers.com');
  });
});
