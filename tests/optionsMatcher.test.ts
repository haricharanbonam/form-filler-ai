import { describe, it, expect } from 'vitest';
import { matchOption } from '../src/shared/optionsMatcher';

describe('Option Matcher', () => {
  it('matches exact options case-insensitively', () => {
    const options = ['Software Engineer', 'Product Manager', 'Data Scientist'];
    expect(matchOption('software engineer', options)).toBe('Software Engineer');
  });

  it('matches boolean true/false to Yes/No variants', () => {
    const yn = ['Yes', 'No'];
    expect(matchOption(true, yn)).toBe('Yes');
    expect(matchOption(false, yn)).toBe('No');

    const agreeOptions = ['I Agree', 'I Disagree'];
    expect(matchOption(true, agreeOptions)).toBe('I Agree');
    expect(matchOption(false, agreeOptions)).toBe('I Disagree');
  });

  it('matches gender synonyms', () => {
    const opts = ['Man', 'Woman', 'Prefer not to say'];
    expect(matchOption('Male', opts)).toBe('Man');
    expect(matchOption('Female', opts)).toBe('Woman');
  });

  it('matches country names and ISO codes', () => {
    const countries = ['United States', 'India (IND)', 'United Kingdom', 'Canada'];
    expect(matchOption('India', countries)).toBe('India (IND)');
    expect(matchOption('USA', countries)).toBe('United States');
  });

  it('matches degrees and qualifications', () => {
    const degrees = ['High School', 'Bachelor of Technology (B.Tech)', 'Master of Science', 'PhD'];
    expect(matchOption('B.Tech', degrees)).toBe('Bachelor of Technology (B.Tech)');
    expect(matchOption('M.S.', degrees)).toBe('Master of Science');
  });

  it('returns null when no options match or input is null', () => {
    const opts = ['Apples', 'Oranges', 'Bananas'];
    expect(matchOption('Watermelon', opts)).toBeNull();
    expect(matchOption(null, opts)).toBeNull();
  });
});
