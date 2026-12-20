import { describe, expect, it } from "vitest";
import {
  isUniqueViolation,
  normalizeEmail,
  validateNewSponsor,
  validateNewVolunteer,
} from "../validate";

describe("normalizeEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  Ada@Example.COM ")).toBe("ada@example.com");
  });

  it("rejects things that aren't emails", () => {
    expect(normalizeEmail("ada")).toBeNull();
    expect(normalizeEmail("ada@example")).toBeNull();
    expect(normalizeEmail("a da@example.com")).toBeNull();
    expect(normalizeEmail(42)).toBeNull();
  });
});

describe("validateNewSponsor", () => {
  const valid = {
    companyName: " Northwind ",
    contactName: "Alexa Reyes",
    contactEmail: "Alexa@Northwind.com",
  };

  it("accepts and normalizes a valid sponsor", () => {
    expect(validateNewSponsor({ ...valid, track: " AI " })).toEqual({
      ok: true,
      value: {
        companyName: "Northwind",
        contactName: "Alexa Reyes",
        contactEmail: "alexa@northwind.com",
        track: "AI",
      },
    });
  });

  it("treats a blank or missing track as no track", () => {
    const missing = validateNewSponsor(valid);
    const blank = validateNewSponsor({ ...valid, track: "  " });
    expect(missing.ok && missing.value.track).toBeNull();
    expect(blank.ok && blank.value.track).toBeNull();
  });

  it("requires every contact field", () => {
    expect(validateNewSponsor({ ...valid, companyName: " " })).toEqual({
      ok: false,
      error: "Company name is required.",
    });
    expect(validateNewSponsor({ ...valid, contactName: undefined }).ok).toBe(false);
    expect(validateNewSponsor({ ...valid, contactEmail: "" }).ok).toBe(false);
  });

  it("rejects a bad email or a non-string track", () => {
    expect(validateNewSponsor({ ...valid, contactEmail: "nope" }).ok).toBe(false);
    expect(validateNewSponsor({ ...valid, track: 3 }).ok).toBe(false);
  });

  it("rejects overly long values", () => {
    expect(validateNewSponsor({ ...valid, companyName: "x".repeat(201) }).ok).toBe(false);
  });
});

describe("validateNewVolunteer", () => {
  it("accepts and normalizes a valid volunteer", () => {
    expect(validateNewVolunteer({ name: " Priya ", email: "Priya@HackCanada.dev" })).toEqual({
      ok: true,
      value: { name: "Priya", email: "priya@hackcanada.dev" },
    });
  });

  it("requires name and a real email", () => {
    expect(validateNewVolunteer({ email: "p@x.dev" })).toEqual({
      ok: false,
      error: "Name is required.",
    });
    expect(validateNewVolunteer({ name: "Priya", email: "priya" }).ok).toBe(false);
  });
});

describe("isUniqueViolation", () => {
  it("matches Postgres error code 23505 only", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
    expect(isUniqueViolation({ code: "23503" })).toBe(false);
    expect(isUniqueViolation(new Error("boom"))).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
  });
});
