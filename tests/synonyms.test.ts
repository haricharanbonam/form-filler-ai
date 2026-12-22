import { describe, it, expect } from 'vitest';
import { resolveDeterministically } from '../src/shared/synonyms';
import type { FieldDescriptor, ProfileFieldMetadata } from '../src/shared/types';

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
    'achievements',
    'links.github',
    'projects[0].name',
    'projects[0].summary',
    'projects[1].name',
    'projects[1].summary',
  ]);

  const customMetadata: Record<string, ProfileFieldMetadata> = {
    achievements: {
      description: 'Competitive programming and hackathon awards',
      synonyms: ['accomplishments', 'honors and awards'],
    },
    'projects[].summary': {
      description: 'Project summary',
      synonyms: ['project description', 'project summary'],
    },
    'links.github': {
      synonyms: ['code repository'],
    },
  };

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

  it('merges custom _meta synonyms and resolves nested/indexed paths with groupIndex', () => {
    const achField: FieldDescriptor = {
      id: 'f9',
      kind: 'textarea',
      label: 'Honors and Awards',
    };
    expect(resolveDeterministically(achField, availableKeys, customMetadata)?.key).toBe('achievements');

    const ghField: FieldDescriptor = {
      id: 'f10',
      kind: 'url',
      label: 'Code Repository',
    };
    expect(resolveDeterministically(ghField, availableKeys, customMetadata)?.key).toBe('links.github');

    const proj1Field: FieldDescriptor = {
      id: 'f11',
      kind: 'textarea',
      label: 'Project Description',
      groupIndex: 0,
    };
    expect(resolveDeterministically(proj1Field, availableKeys, customMetadata)?.key).toBe('projects[0].summary');

    const proj2Field: FieldDescriptor = {
      id: 'f12',
      kind: 'textarea',
      label: 'Project Description',
      groupIndex: 1,
    };
    expect(resolveDeterministically(proj2Field, availableKeys, customMetadata)?.key).toBe('projects[1].summary');

    // Missing project[2] does NOT fall back to projects[0]
    const proj3Field: FieldDescriptor = {
      id: 'f13',
      kind: 'textarea',
      label: 'Project Description',
      groupIndex: 2,
    };
    expect(resolveDeterministically(proj3Field, availableKeys, customMetadata)).toBeNull();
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
