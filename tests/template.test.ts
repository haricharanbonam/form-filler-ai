import { describe, it, expect } from 'vitest';
import {
  extractPlaceholders,
  validateTemplatePlaceholders,
  renderTemplate,
} from '../src/shared/template';

describe('Template renderer', () => {
  it('extracts placeholders from template string', () => {
    const t = '{house_no}, {street}, {city} - {pincode}';
    expect(extractPlaceholders(t)).toEqual(['house_no', 'street', 'city', 'pincode']);
  });

  it('validates placeholders against profile keys', () => {
    const available = new Set(['house_no', 'street', 'city', 'pincode']);
    expect(validateTemplatePlaceholders('{house_no}, {street}', available)).toBe(true);
    expect(validateTemplatePlaceholders('{unknown_key}, {street}', available)).toBe(false);
  });

  it('renders template substituting profile values and cleaning delimiters', () => {
    const t = '{house_no}, {street}, {city} - {pincode}';
    const profile = {
      house_no: '221B',
      street: 'Baker St',
      city: 'London',
      pincode: 'NW1 6XE',
    };
    const rendered = renderTemplate(t, profile);
    expect(rendered).toBe('221B, Baker St, London - NW1 6XE');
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
