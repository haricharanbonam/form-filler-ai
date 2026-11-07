import { z } from 'zod';
import type { ProfileKeyDef, UserProfile } from './types';

export const DEFAULT_PROFILE_KEY_DEFS: ProfileKeyDef[] = [
  { key: 'full_name', description: "User's full legal name (first, middle, last)", type: 'string', computed: true },
  { key: 'first_name', description: "User's first name / given name", type: 'string' },
  { key: 'middle_name', description: "User's middle name", type: 'string' },
  { key: 'last_name', description: "User's last name / surname / family name", type: 'string' },
  { key: 'email', description: "User's primary contact email address", type: 'string' },
  { key: 'phone', description: "User's full telephone/mobile number with country code", type: 'string' },
  { key: 'phone_country_code', description: 'Phone dialing country code, e.g. +91 or +1', type: 'string' },
  { key: 'phone_national', description: 'National 10-digit mobile number without country code', type: 'string' },
  { key: 'dob', description: 'Date of birth in YYYY-MM-DD ISO format', type: 'date' },
  { key: 'gender', description: 'Gender identity (Male, Female, Non-binary, etc.)', type: 'enum' },
  { key: 'address_line1', description: 'Primary street address line', type: 'string' },
  { key: 'house_no', description: 'House, apartment, flat, or building number', type: 'string' },
  { key: 'street', description: 'Street name or road name', type: 'string' },
  { key: 'locality', description: 'Locality, neighborhood, area, or sector', type: 'string' },
  { key: 'city', description: 'City, town, or village', type: 'string' },
  { key: 'district', description: 'District or county', type: 'string' },
  { key: 'state', description: 'State, province, or region', type: 'string' },
  { key: 'pincode', description: 'Postal code / ZIP code / PIN code', type: 'string' },
  { key: 'country', description: 'Country of residence', type: 'string' },
  { key: 'full_address', description: 'Complete formatted postal address combined into a single text block', type: 'string', computed: true },
  { key: 'linkedin_url', description: 'URL to public LinkedIn profile', type: 'string' },
  { key: 'github_url', description: 'URL to public GitHub profile', type: 'string' },
  { key: 'portfolio_url', description: 'URL to personal website or portfolio', type: 'string' },
  { key: 'current_company', description: 'Current or most recent employer/company name', type: 'string' },
  { key: 'current_title', description: 'Current or most recent job title / designation', type: 'string' },
  { key: 'years_experience', description: 'Total years of professional experience', type: 'number' },
  { key: 'current_ctc', description: 'Current annual compensation / CTC / salary', type: 'string' },
  { key: 'expected_ctc', description: 'Expected annual compensation / salary expectation', type: 'string' },
  { key: 'notice_period_days', description: 'Notice period duration in days', type: 'number' },
  { key: 'current_location', description: 'Current city or residence location', type: 'string' },
  { key: 'preferred_location', description: 'Preferred work city or relocation target', type: 'string' },
  { key: 'highest_education', description: 'Highest degree obtained (e.g. B.Tech, M.S., B.S.)', type: 'string' },
  { key: 'college', description: 'University, college, or institute name', type: 'string' },
  { key: 'graduation_year', description: 'Year of graduation (e.g. 2021)', type: 'number' },
  { key: 'cgpa', description: 'Grade point average (GPA) or CGPA or percentage', type: 'string' },
  { key: 'work_authorization_text', description: 'Work authorization status statement', type: 'string' },
  { key: 'requires_sponsorship', description: 'Whether candidate requires visa sponsorship (true/false)', type: 'boolean' },
  { key: 'willing_to_relocate', description: 'Whether candidate is willing to relocate (true/false)', type: 'boolean' },
  { key: 'skills_summary', description: 'Comma-separated list or summary of technical skills', type: 'string' },
  { key: 'short_bio', description: 'Short professional bio / summary description', type: 'string' },
  { key: 'cover_letter_default', description: 'Default cover letter text', type: 'string' },
];

export const ProfileValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

export const UserProfileSchema = z.record(z.string(), ProfileValueSchema);

export function computeProfileFields(profile: UserProfile): UserProfile {
  const result: UserProfile = { ...profile };

  // Compute full_name if absent or empty
  if (!result.full_name || String(result.full_name).trim() === '') {
    const parts = [result.first_name, result.middle_name, result.last_name]
      .filter((p) => p !== undefined && p !== null && String(p).trim() !== '')
      .map((p) => String(p).trim());
    if (parts.length > 0) {
      result.full_name = parts.join(' ');
    }
  }

  // Compute full_address if absent or empty
  if (!result.full_address || String(result.full_address).trim() === '') {
    let addressParts: (string | number | boolean | null | undefined)[] = [];
    if (result.address_line1) {
      addressParts = [result.address_line1, result.city, result.state, result.pincode, result.country];
    } else {
      addressParts = [
        result.house_no,
        result.street,
        result.locality,
        result.city,
        result.district,
        result.state,
        result.pincode,
        result.country,
      ];
    }
    const filtered = addressParts
      .filter((p) => p !== undefined && p !== null && String(p).trim() !== '')
      .map((p) => String(p).trim());
    if (filtered.length > 0) {
      result.full_address = filtered.join(', ');
    }
  }

  return result;
}

export function getProfileKeyDefs(profile: UserProfile): ProfileKeyDef[] {
  const defaultKeysMap = new Map<string, ProfileKeyDef>();
  for (const def of DEFAULT_PROFILE_KEY_DEFS) {
    defaultKeysMap.set(def.key, def);
  }

  const defs: ProfileKeyDef[] = [];
  const handled = new Set<string>();

  // Add default definitions
  for (const def of DEFAULT_PROFILE_KEY_DEFS) {
    defs.push(def);
    handled.add(def.key);
  }

  // Add any custom keys found in the profile
  for (const key of Object.keys(profile)) {
    if (!handled.has(key)) {
      const val = profile[key];
      let type: ProfileKeyDef['type'] = 'string';
      if (typeof val === 'boolean') type = 'boolean';
      else if (typeof val === 'number') type = 'number';
      else if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) type = 'date';

      defs.push({
        key,
        description: `Custom profile field: ${key.replace(/_/g, ' ')}`,
        type,
      });
      handled.add(key);
    }
  }

  return defs;
}
