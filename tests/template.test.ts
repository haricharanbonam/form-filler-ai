import { describe, it, expect } from 'vitest';
import {
  extractPlaceholders,
  validateTemplatePlaceholders,
  renderTemplate,
} from '../src/shared/template';

describe('Template renderer', () => {
  it('extracts flat and nested placeholders from template string', () => {
    const t = '{house_no}, {street}, {city} - {pincode}';
    expect(extractPlaceholders(t)).toEqual(['house_no', 'street', 'city', 'pincode']);

    const nested = '{projects[0].name} ({links.github})';
    expect(extractPlaceholders(nested)).toEqual(['projects[0].name', 'links.github']);
  });

  it('validates placeholders against profile keys and blocks _meta', () => {
    const available = new Set(['house_no', 'street', 'city', 'pincode', 'projects[0].name', '_meta.secret']);
    expect(validateTemplatePlaceholders('{house_no}, {street}', available)).toBe(true);
    expect(validateTemplatePlaceholders('{projects[0].name}', available)).toBe(true);
    expect(validateTemplatePlaceholders('{unknown_key}, {street}', available)).toBe(false);
    expect(validateTemplatePlaceholders('{_meta.secret}', available)).toBe(false);
  });

  it('renders template substituting flat and nested profile values and cleaning delimiters', () => {
    const t = '{house_no}, {street}, {city} - {pincode}';
    const profile = {
      house_no: '221B',
      street: 'Baker St',
      city: 'London',
      pincode: 'NW1 6XE',
    };
    const rendered = renderTemplate(t, profile);
    expect(rendered).toBe('221B, Baker St, London - NW1 6XE');

    const nestedProfile = {
      projects: [{ name: 'Formfill', tech: 'TypeScript' }],
      links: { github: 'https://github.com/example/formfill' },
    };
    expect(renderTemplate('{projects[0].name} - {links.github}', nestedProfile)).toBe(
      'Formfill - https://github.com/example/formfill'
    );
  });

  it('handles missing values without dangling commas', () => {
    const t = '{house_no}, {street}, {city}';
    const profile = {
      house_no: '10',
      street: null,
      city: 'Bengaluru',
    };
    const rendered = renderTemplate(t, profile as any);
    expect(rendered).toBe('10, Bengaluru');
  });
});
