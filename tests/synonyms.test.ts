import { describe, it, expect } from 'vitest';
import { resolveDeterministically } from '../src/shared/synonyms';
import type { FieldDescriptor } from '../src/shared/types';

describe('Deterministic resolver & Synonyms', () => {
  const availableKeys = new Set([
    'full_name',
    'first_name',
    'last_name',
    'email',
    'phone',
    'pincode',
    'current_ctc',
    'notice_period_days',
    'district',
    'linkedin_url',
  ]);

  it('resolves using autocomplete token', () => {
    const field: FieldDescriptor = {
      id: 'f1',
      kind: 'text',
      label: 'Random Label Text',
      autocomplete: 'given-name',
    };
    const res = resolveDeterministically(field, availableKeys);
    expect(res).not.toBeNull();
    expect(res?.key).toBe('first_name');
    expect(res?.confidence).toBeGreaterThanOrEqual(0.9);
  });

  it('resolves exact synonym for name variants', () => {
    const field: FieldDescriptor = {
      id: 'f2',
      kind: 'text',
      label: 'Candidate Name *',
    };
    const res = resolveDeterministically(field, availableKeys);
    expect(res).not.toBeNull();
    expect(res?.key).toBe('full_name');
  });

  it('resolves Indian terms: pincode, PIN code, district, CTC, notice period', () => {
    const pinField: FieldDescriptor = {
      id: 'f3',
      kind: 'text',
      label: 'PIN Code',
    };
    expect(resolveDeterministically(pinField, availableKeys)?.key).toBe('pincode');

    const ctcField: FieldDescriptor = {
      id: 'f4',
      kind: 'text',
      label: 'Current CTC (in LPA)',
    };
    // Fuzzy / token match on CTC
    expect(resolveDeterministically(ctcField, availableKeys)?.key).toBe('current_ctc');

    const noticeField: FieldDescriptor = {
      id: 'f5',
      kind: 'number',
      label: 'Official Notice Period (Days)',
    };
    expect(resolveDeterministically(noticeField, availableKeys)?.key).toBe('notice_period_days');

    const districtField: FieldDescriptor = {
      id: 'f6',
      kind: 'text',
      label: 'District',
    };
    expect(resolveDeterministically(districtField, availableKeys)?.key).toBe('district');
  });

  it('fuzzy matches typos or close phrases', () => {
    const field: FieldDescriptor = {
      id: 'f7',
      kind: 'url',
      label: 'Linkedin Profile Link',
    };
    const res = resolveDeterministically(field, availableKeys);
    expect(res).not.toBeNull();
    expect(res?.key).toBe('linkedin_url');
  });

  it('returns null when no key matches', () => {
    const field: FieldDescriptor = {
      id: 'f8',
      kind: 'text',
      label: 'Favorite Ice Cream Flavor',
    };
    const res = resolveDeterministically(field, availableKeys);
    expect(res).toBeNull();
  });
});
