import { describe, expect, test } from "bun:test";
import {
  DEFAULT_PERSONA,
  PERSONA_STORAGE_KEY,
  isPersona,
  parsePersona,
  parsePersonaQuery,
  readStoredPersona,
  resolvePersona,
  writeStoredPersona,
} from "./persona";

describe("parsePersona", () => {
  test("keeps the three valid personas", () => {
    expect(parsePersona("engineer")).toBe("engineer");
    expect(parsePersona("recruiter")).toBe("recruiter");
    expect(parsePersona("player")).toBe("player");
  });

  test("falls back to engineer for invalid values", () => {
    expect(parsePersona("hiring")).toBe(DEFAULT_PERSONA);
    expect(parsePersona("")).toBe(DEFAULT_PERSONA);
    expect(parsePersona(null)).toBe(DEFAULT_PERSONA);
    expect(parsePersona(undefined)).toBe(DEFAULT_PERSONA);
    expect(parsePersona(1)).toBe(DEFAULT_PERSONA);
  });
});

describe("isPersona", () => {
  test("accepts only the known persona ids", () => {
    expect(isPersona("engineer")).toBe(true);
    expect(isPersona("recruiter")).toBe(true);
    expect(isPersona("player")).toBe(true);
    expect(isPersona("Engineer")).toBe(false);
    expect(isPersona("mode")).toBe(false);
  });
});

describe("parsePersonaQuery", () => {
  test("reads a valid mode query value", () => {
    expect(parsePersonaQuery("recruiter")).toBe("recruiter");
    expect(parsePersonaQuery("player")).toBe("player");
    expect(parsePersonaQuery("engineer")).toBe("engineer");
  });

  test("uses the first entry when the query is repeated", () => {
    expect(parsePersonaQuery(["player", "recruiter"])).toBe("player");
  });

  test("returns null for missing or invalid query values", () => {
    expect(parsePersonaQuery(undefined)).toBeNull();
    expect(parsePersonaQuery("")).toBeNull();
    expect(parsePersonaQuery("hiring")).toBeNull();
    expect(parsePersonaQuery(["nope"])).toBeNull();
  });
});

describe("resolvePersona", () => {
  test("lets a valid query param override stored persona", () => {
    expect(
      resolvePersona({ query: "recruiter", stored: "player" }),
    ).toBe("recruiter");
    expect(
      resolvePersona({ query: "engineer", stored: "recruiter" }),
    ).toBe("engineer");
  });

  test("uses stored persona when the query is missing or invalid", () => {
    expect(resolvePersona({ stored: "player" })).toBe("player");
    expect(resolvePersona({ query: "nope", stored: "recruiter" })).toBe(
      "recruiter",
    );
  });

  test("defaults to engineer when nothing valid is present", () => {
    expect(resolvePersona({})).toBe("engineer");
    expect(resolvePersona({ query: "unknown", stored: "also-unknown" })).toBe(
      "engineer",
    );
  });
});

describe("persona storage", () => {
  test("reads and writes the settings-persona key", () => {
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
    };

    expect(readStoredPersona(storage)).toBe("engineer");

    writeStoredPersona(storage, "recruiter");
    expect(memory.get(PERSONA_STORAGE_KEY)).toBe(JSON.stringify("recruiter"));
    expect(readStoredPersona(storage)).toBe("recruiter");

    writeStoredPersona(storage, "player");
    expect(readStoredPersona(storage)).toBe("player");
  });

  test("falls back to engineer for corrupt storage", () => {
    const storage = {
      getItem: () => "{not-json",
    };
    expect(readStoredPersona(storage)).toBe("engineer");
  });

  test("returns engineer when storage is unavailable", () => {
    expect(readStoredPersona(null)).toBe("engineer");
    expect(() => writeStoredPersona(null, "player")).not.toThrow();
  });
});
