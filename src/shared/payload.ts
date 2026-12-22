import type { FieldDescriptor, LlmPayload, ProfileKeyDef } from './types';
import { isMetadataPath } from './profile';

export const SYSTEM_PROMPT =
  "You map web form fields to keys of a user's profile. You are never given the user's values. Return JSON only matching the schema. Keys may be flat, nested (e.g. links.github), or indexed arrays (e.g. projects[0].summary, achievements). Use only keys that appear verbatim in `profile_keys`. If `groupIndex` is provided on a field, prefer the matching array index when available; otherwise return key=null. Use key=null when no profile key fits. Use `template` (placeholders like {house_no} or {projects[0].name}) only when one field needs several keys combined. Placeholders must be existing keys.";

/**
 * Builds the LLM payload following strict privacy rules:
 * - Only includes site hostname, profile key descriptors (key, description, type),
 *   and sanitized field descriptors.
 * - NEVER includes any profile values, typed values, password fields, or page text.
 */
export function buildLlmPayload(
  hostname: string,
  profileKeyDefs: ProfileKeyDef[],
  unresolvedFields: FieldDescriptor[]
): {
  systemPrompt: string;
  userPayload: LlmPayload;
  serializedUserPayload: string;
} {
  // Strip any computed flag or extra fields, exclude metadata paths, keep only key, description, type
  const sanitizedKeys: ProfileKeyDef[] = profileKeyDefs
    .filter((def) => !isMetadataPath(String(def.key)))
    .map((def) => ({
      key: String(def.key),
      description: String(def.description),
      type: def.type,
    }));

  // Sanitize fields: only keep allowed attributes, never values
  const sanitizedFields: FieldDescriptor[] = unresolvedFields
    .filter((f) => {
      // Exclude password, file, or invalid fields
      const inputType = f.inputType?.toLowerCase();
      if (inputType === 'password' || inputType === 'file' || inputType === 'hidden') {
        return false;
      }
      return true;
    })
    .map((f) => {
      const desc: FieldDescriptor = {
        id: String(f.id),
        kind: f.kind,
        label: String(f.label || ''),
      };
      if (f.hint) desc.hint = String(f.hint);
      if (f.placeholder) desc.placeholder = String(f.placeholder);
      if (f.name) desc.name = String(f.name);
      if (f.htmlId) desc.htmlId = String(f.htmlId);
      if (f.autocomplete) desc.autocomplete = String(f.autocomplete);
      if (f.inputType) desc.inputType = String(f.inputType);
      if (f.section) desc.section = String(f.section);
      if (f.options && Array.isArray(f.options)) desc.options = f.options.map((o) => String(o));
      if (f.required !== undefined) desc.required = Boolean(f.required);
      if (f.maxLength !== undefined) desc.maxLength = Number(f.maxLength);
      if (f.pattern) desc.pattern = String(f.pattern);
      if (f.groupIndex !== undefined) desc.groupIndex = Number(f.groupIndex);
      return desc;
    });

  const userPayload: LlmPayload = {
    site: hostname,
    profile_keys: sanitizedKeys,
    fields: sanitizedFields,
  };

  const serializedUserPayload = JSON.stringify(userPayload);

  return {
    systemPrompt: SYSTEM_PROMPT,
    userPayload,
    serializedUserPayload,
  };
}
