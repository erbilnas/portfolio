export const PERSONAS = ["engineer", "recruiter", "player"] as const;

export type Persona = (typeof PERSONAS)[number];

export const DEFAULT_PERSONA: Persona = "engineer";
export const PERSONA_STORAGE_KEY = "settings-persona";
export const PERSONA_QUERY_KEY = "mode";

export function isPersona(value: unknown): value is Persona {
  return (
    typeof value === "string" &&
    (PERSONAS as readonly string[]).includes(value)
  );
}

export function parsePersona(value: unknown): Persona {
  return isPersona(value) ? value : DEFAULT_PERSONA;
}

/** Valid query values only. Invalid or missing query yields null. */
export function parsePersonaQuery(value: unknown): Persona | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return isPersona(raw) ? raw : null;
}

/**
 * Query param wins when valid, then stored value, then the engineer default.
 */
export function resolvePersona(options: {
  query?: unknown;
  stored?: unknown;
}): Persona {
  const fromQuery = parsePersonaQuery(options.query);
  if (fromQuery) return fromQuery;
  if (options.stored !== undefined && options.stored !== null) {
    return parsePersona(options.stored);
  }
  return DEFAULT_PERSONA;
}

export function readStoredPersona(
  storage: Pick<Storage, "getItem"> | null | undefined,
): Persona {
  if (!storage) return DEFAULT_PERSONA;
  try {
    const item = storage.getItem(PERSONA_STORAGE_KEY);
    if (item === null) return DEFAULT_PERSONA;
    return parsePersona(JSON.parse(item));
  } catch {
    return DEFAULT_PERSONA;
  }
}

export function writeStoredPersona(
  storage: Pick<Storage, "setItem"> | null | undefined,
  persona: Persona,
): void {
  if (!storage) return;
  storage.setItem(PERSONA_STORAGE_KEY, JSON.stringify(persona));
}
