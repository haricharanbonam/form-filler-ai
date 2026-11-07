import { describe, it, expect } from 'vitest';
import {
  DEFAULT_PROFILE_KEY_DEFS,
  UserProfileSchema,
  computeProfileFields,
  getProfileKeyDefs,
} from '../src/shared/profile';
import fakeProfile from '../testbed/profile.fake.json';

describe('Profile and Zod schema', () => {
  it('validates testbed fake profile against UserProfileSchema', () => {
    const parseResult = UserProfileSchema.safeParse(fakeProfile);
    expect(parseResult.success).toBe(true);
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

  it('generates ProfileKeyDef list including custom user keys', () => {
    const profile = {
      full_name: 'Tester',
      favorite_editor: 'VS Code',
    };
    const defs = getProfileKeyDefs(profile);
    expect(defs.some((d) => d.key === 'full_name')).toBe(true);
    const customDef = defs.find((d) => d.key === 'favorite_editor');
    expect(customDef).toBeDefined();
    expect(customDef?.type).toBe('string');
  });
});
