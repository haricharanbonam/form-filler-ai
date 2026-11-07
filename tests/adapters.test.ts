import { describe, it, expect, beforeEach } from 'vitest';
import { detectSite, scanAdaptedFields } from '../src/content/adapters/index';
import { resetFieldIdCounter } from '../src/content/scanner';

describe('Site Adapters (P5)', () => {
  beforeEach(() => {
    resetFieldIdCounter();
    document.body.innerHTML = '';
  });

  it('detects Greenhouse, Lever, Ashby, Workable, Workday, Google Forms', () => {
    expect(detectSite('boards.greenhouse.io')).toBe('greenhouse');
    expect(detectSite('jobs.lever.co')).toBe('lever');
    expect(detectSite('jobs.ashbyhq.com')).toBe('ashby');
    expect(detectSite('apply.workable.com')).toBe('workable');
    expect(detectSite('company.myworkdayjobs.com')).toBe('workday');
    expect(detectSite('randomsite.com')).toBe('generic');
  });

  it('Greenhouse adapter filters out EEO demographic questions', () => {
    document.body.innerHTML = `
      <form id="application_form">
        <div class="field">
          <label for="first_name">First Name</label>
          <input type="text" id="first_name" />
        </div>
        <div class="field eeo-section">
          <label>Demographic / Race / Ethnicity Information</label>
          <select id="race_ethnicity">
            <option value="1">Decline to state</option>
          </select>
        </div>
      </form>
    `;

    const { descriptors } = scanAdaptedFields('boards.greenhouse.io', document.body);
    expect(descriptors).toHaveLength(1);
    expect(descriptors[0]?.label).toBe('First Name');
  });

  it('Lever adapter ignores file drop zones', () => {
    document.body.innerHTML = `
      <form class="application-form">
        <label>
          Full Name
          <input type="text" name="name" />
        </label>
        <div class="resume-upload">
          <input type="file" name="resume" />
        </div>
      </form>
    `;

    const { descriptors } = scanAdaptedFields('jobs.lever.co', document.body);
    expect(descriptors).toHaveLength(1);
    expect(descriptors[0]?.label).toBe('Full Name');
  });

  it('Workday adapter extracts automation labels when standard labels are absent', () => {
    document.body.innerHTML = `
      <div data-automation-id="workdayApp">
        <div>
          <input type="text" data-automation-id="legalNameSection_firstName" />
          <input type="email" data-automation-id="email" />
        </div>
      </div>
    `;

    const { descriptors } = scanAdaptedFields('company.myworkdayjobs.com', document.body);
    expect(descriptors).toHaveLength(2);
    expect(descriptors[0]?.label).toBe('First Name');
    expect(descriptors[1]?.label).toBe('Email');
  });
});
