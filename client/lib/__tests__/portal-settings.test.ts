import { describe, expect, it } from "vitest";
import { normalizeHackerPortalSettings } from "../portal-settings";

describe("normalizeHackerPortalSettings", () => {
  it("defaults to submissions open when nothing is stored", () => {
    expect(normalizeHackerPortalSettings(undefined)).toEqual({ submissionsOpen: true });
    expect(normalizeHackerPortalSettings(null)).toEqual({ submissionsOpen: true });
    expect(normalizeHackerPortalSettings("junk")).toEqual({ submissionsOpen: true });
  });

  it("keeps a stored boolean", () => {
    expect(normalizeHackerPortalSettings({ submissionsOpen: false })).toEqual({
      submissionsOpen: false,
    });
  });

  it("ignores a non-boolean value", () => {
    expect(normalizeHackerPortalSettings({ submissionsOpen: "no" })).toEqual({
      submissionsOpen: true,
    });
  });
});
