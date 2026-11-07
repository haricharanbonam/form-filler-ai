import { describe, it, expect } from 'vitest';
import { buildLlmPayload } from '../src/shared/payload';
import type { FieldDescriptor, ProfileKeyDef } from '../src/shared/types';
import { getProfileKeyDefs } from '../src/shared/profile';

describe('Privacy Canary Test (Hard Rule 1)', () => {
  it('LLM payload NEVER includes profile values or password fields', () => {
    // Canary secret profile values
    const canarySecrets = {
      full_name: 'CANARY_SECRET_FULL_NAME_XYZ_999',
      email: 'canary.secret.xyz999@secret-domain-canary.org',
      phone: '+91 9999999999_CANARY_PHONE',
      address_line1: 'TOP_SECRET_BUNKER_SUITE_777',
      dob: '1990-12-25',
      short_bio: 'CONFIDENTIAL_BIOGRAPHICAL_CANARY_NOTE_888',
      secret_token: 'SUPER_SECRET_CANARY_VALUE_42',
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
    ];

    const result = buildLlmPayload('example.careers.com', profileKeys, fields);

    // 1. Password field must be filtered out
    expect(result.userPayload.fields.some((f) => f.inputType === 'password')).toBe(false);

    // 2. Canary secret values must NEVER appear anywhere in the serialized payload string
    const serialized = result.serializedUserPayload;
    for (const [key, secretVal] of Object.entries(canarySecrets)) {
      expect(serialized).not.toContain(secretVal);
    }

    // 3. Canary keys and descriptions are present
    expect(serialized).toContain('full_name');
    expect(serialized).toContain('Candidate Full Name');
    expect(serialized).toContain('example.careers.com');
  });
});
