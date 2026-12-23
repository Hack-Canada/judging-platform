import { describe, expect, it } from "vitest";

import { parseSponsorId, sponsorLinkPath } from "../link";

const ID = "3f2b8c1e-9a4d-4c2b-8e7f-1a2b3c4d5e6f";

describe("parseSponsorId", () => {
  it("accepts a UUID in any case and trims it", () => {
    expect(parseSponsorId(ID)).toBe(ID);
    expect(parseSponsorId(`  ${ID.toUpperCase()} `)).toBe(ID);
  });

  it("rejects anything that isn't a UUID", () => {
    expect(parseSponsorId(null)).toBeNull();
    expect(parseSponsorId(undefined)).toBeNull();
    expect(parseSponsorId("")).toBeNull();
    expect(parseSponsorId("alexa.reyes@northwindlabs.com")).toBeNull();
    expect(parseSponsorId(`${ID}' OR 1=1 --`)).toBeNull();
  });
});

describe("sponsorLinkPath", () => {
  it("builds the personal link that parses back to the same id", () => {
    const path = sponsorLinkPath(ID);
    expect(path).toBe(`/sponsor/start?s=${ID}`);
    expect(parseSponsorId(new URL(path, "http://x").searchParams.get("s"))).toBe(ID);
  });
});
