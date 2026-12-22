export type FieldKind =
  | 'text'
  | 'textarea'
  | 'email'
  | 'tel'
  | 'url'
  | 'number'
  | 'date'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'combobox'
  | 'richtext';

export interface FieldDescriptor {
  id: string;
  kind: FieldKind;
  label: string;
  hint?: string;
  placeholder?: string;
  name?: string;
  htmlId?: string;
  autocomplete?: string;
  inputType?: string;
  section?: string;
  options?: string[];
  required?: boolean;
  maxLength?: number;
  pattern?: string;
  groupIndex?: number;
}

export type ProfileKeyType = 'string' | 'boolean' | 'number' | 'date' | 'enum' | 'array';

export interface ProfileKeyDef {
  key: string;
  description: string;
  type: ProfileKeyType;
  computed?: boolean;
}

export interface ProfileFieldMetadata {
  description?: string;
  synonyms?: string[];
  type?: ProfileKeyType;
  separator?: string;
  itemTemplate?: string;
}

export type ProfilePrimitive = string | number | boolean | null;

export type ProfileValue =
  | ProfilePrimitive
  | ProfileValue[]
  | { [key: string]: ProfileValue };

export type UserProfile = Record<string, ProfileValue | undefined>;

export interface Mapping {
  field_id: string;
  key: string | null;
  template?: string;
  confidence: number;
}

export interface LlmPayload {
  site: string;
  profile_keys: ProfileKeyDef[];
  fields: FieldDescriptor[];
}

export interface LlmMappingResponse {
  mappings: Mapping[];
}

export interface CacheEntry {
  mapping: Mapping;
  timestamp: number;
  expiresAt: number;
}

export interface ExtensionSettings {
  llmBaseUrl: string;
  llmModel: string;
  llmApiKey: string;
  enabled: boolean;
  siteOverrides: Record<string, boolean>; // hostname -> enabled
  debugMode: boolean;
  dateFormat: 'ISO' | 'DMY' | 'MDY';
}
