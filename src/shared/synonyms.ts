import type { FieldDescriptor, Mapping } from './types';
import { calculateSimilarity } from './fuzzy';

export const AUTOCOMPLETE_MAP: Record<string, string> = {
  'name': 'full_name',
  'given-name': 'first_name',
  'additional-name': 'middle_name',
  'family-name': 'last_name',
  'email': 'email',
  'tel': 'phone',
  'tel-country-code': 'phone_country_code',
  'tel-national': 'phone_national',
  'bday': 'dob',
  'sex': 'gender',
  'street-address': 'address_line1',
  'address-line1': 'address_line1',
  'address-line2': 'locality',
  'address-level2': 'city',
  'address-level1': 'state',
  'postal-code': 'pincode',
  'country': 'country',
  'country-name': 'country',
  'organization': 'current_company',
  'organization-title': 'current_title',
  'url': 'portfolio_url',
};

export const SYNONYMS_MAP: Record<string, string[]> = {
  full_name: [
    'name',
    'full name',
    'your name',
    'candidate name',
    'applicant name',
    'legal name',
    'employee name',
    'user name',
    'person name',
    'complete name',
  ],
  first_name: ['first name', 'given name', 'forename', 'fname', 'first', 'legal first name'],
  middle_name: ['middle name', 'mname', 'second name', 'middle', 'legal middle name'],
  last_name: ['last name', 'surname', 'family name', 'lname', 'last', 'legal last name'],
  email: [
    'email',
    'e-mail',
    'mail id',
    'email id',
    'email address',
    'contact email',
    'electronic mail',
    'your email',
  ],
  phone: [
    'phone',
    'phone number',
    'mobile',
    'mobile number',
    'mobile no',
    'contact number',
    'phone no',
    'whatsapp',
    'cell phone',
    'telephone',
    'contact no',
    'primary phone',
  ],
  phone_country_code: ['country code', 'phone country code', 'dialing code', 'isd code'],
  phone_national: ['national number', 'phone national', '10 digit mobile'],
  dob: ['date of birth', 'dob', 'birth date', 'birthday', 'birthdate'],
  gender: ['gender', 'sex', 'gender identity'],
  address_line1: [
    'address line 1',
    'street address',
    'address 1',
    'address',
    'residential address',
    'permanent address',
    'current address',
    'line 1',
  ],
  house_no: ['house no', 'house number', 'flat no', 'flat number', 'door no', 'building no', 'apt no', 'apartment'],
  street: ['street', 'street name', 'road', 'road name', 'lane'],
  locality: ['locality', 'area', 'neighborhood', 'sector', 'landmark'],
  city: ['city', 'town', 'village', 'municipality'],
  district: ['district', 'county'],
  state: ['state', 'province', 'region', 'state / province', 'state/province'],
  pincode: ['pincode', 'pin code', 'postal code', 'zip code', 'zip', 'postcode', 'pin'],
  country: ['country', 'nation', 'country of residence'],
  full_address: ['full address', 'complete address', 'mailing address', 'postal address'],
  linkedin_url: ['linkedin', 'linkedin url', 'linkedin profile', 'linkedin link'],
  github_url: ['github', 'github url', 'github profile', 'github link'],
  portfolio_url: ['portfolio', 'portfolio url', 'website', 'personal website', 'portfolio link', 'personal link'],
  current_company: [
    'current company',
    'current employer',
    'company',
    'organization',
    'present employer',
    'employer name',
    'most recent employer',
  ],
  current_title: [
    'current title',
    'current job title',
    'current role',
    'designation',
    'job title',
    'title / role',
    'role',
  ],
  years_experience: [
    'years of experience',
    'total experience',
    'work experience (years)',
    'experience in years',
    'experience',
    'total work experience',
  ],
  current_ctc: ['current ctc', 'current compensation', 'current salary', 'present ctc', 'present salary', 'ctc'],
  expected_ctc: ['expected ctc', 'expected compensation', 'expected salary', 'salary expectation', 'desired ctc', 'desired salary'],
  notice_period_days: ['notice period', 'notice period (days)', 'notice period in days', 'official notice period', 'notice period days'],
  current_location: ['current location', 'current city', 'residing city', 'present location', 'location'],
  preferred_location: ['preferred location', 'desired location', 'preferred city', 'work location preference'],
  highest_education: ['highest education', 'highest degree', 'highest qualification', 'education level', 'degree'],
  college: ['college', 'university', 'institute', 'school name', 'college / university', 'institution'],
  graduation_year: ['graduation year', 'year of graduation', 'passing year', 'year of passing', 'completion year'],
  cgpa: ['cgpa', 'gpa', 'grade point average', 'percentage', 'marks percentage'],
  work_authorization_text: ['work authorization', 'work eligibility', 'authorized to work', 'visa status'],
  requires_sponsorship: [
    'require sponsorship',
    'visa sponsorship',
    'sponsorship required',
    'need sponsorship',
    'will you require sponsorship',
    'sponsorship',
  ],
  willing_to_relocate: ['willing to relocate', 'relocation', 'open to relocate', 'willingness to relocate', 'relocate'],
  skills_summary: ['skills', 'key skills', 'technical skills', 'skills summary', 'core competencies'],
  short_bio: ['short bio', 'about you', 'summary', 'professional summary', 'profile summary', 'headline', 'bio'],
  cover_letter_default: ['cover letter', 'letter of motivation', 'message to hiring manager', 'additional notes'],
};

// Build reverse lookup for fast O(1) matching: normalized synonym phrase -> profile key
const REVERSE_SYNONYMS = new Map<string, string>();
for (const [key, synonyms] of Object.entries(SYNONYMS_MAP)) {
  REVERSE_SYNONYMS.set(key.replace(/_/g, ' ').toLowerCase(), key);
  for (const s of synonyms) {
    REVERSE_SYNONYMS.set(s.toLowerCase(), key);
  }
}

export function cleanText(str?: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/[*:]/g, '') // strip asterisks and colons (e.g. "Full Name *:")
    .replace(/[_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deterministic resolver runs first, checking:
 * 1. HTML autocomplete attribute
 * 2. Exact match against synonym dictionary
 * 3. Fuzzy match against synonym phrases and keys with threshold >= 0.85
 */
export function resolveDeterministically(
  field: FieldDescriptor,
  availableKeys: Set<string>
): Mapping | null {
  // 1. Autocomplete attribute check
  if (field.autocomplete) {
    const tokens = field.autocomplete.toLowerCase().trim().split(/\s+/);
    for (const token of tokens) {
      const mappedKey = AUTOCOMPLETE_MAP[token];
      if (mappedKey && availableKeys.has(mappedKey)) {
        return {
          field_id: field.id,
          key: mappedKey,
          confidence: 0.95,
        };
      }
    }
  }

  // 2. Exact match on cleaned text candidates
  const candidates = [
    cleanText(field.label),
    cleanText(field.placeholder),
    cleanText(field.name),
    cleanText(field.htmlId),
  ].filter(Boolean);

  for (const text of candidates) {
    const key = REVERSE_SYNONYMS.get(text);
    if (key && availableKeys.has(key)) {
      return {
        field_id: field.id,
        key,
        confidence: 0.9,
      };
    }
  }

  // 3. Fuzzy match on field.label
  const labelClean = cleanText(field.label);
  if (labelClean.length >= 3) {
    let bestKey: string | null = null;
    let bestScore = 0;

    for (const [synonymText, key] of REVERSE_SYNONYMS.entries()) {
      if (!availableKeys.has(key)) continue;
      const score = calculateSimilarity(labelClean, synonymText);
      if (score > bestScore) {
        bestScore = score;
        bestKey = key;
      }
    }

    if (bestKey && bestScore >= 0.85) {
      return {
        field_id: field.id,
        key: bestKey,
        confidence: Math.round(bestScore * 100) / 100,
      };
    }
  }

  return null;
}
