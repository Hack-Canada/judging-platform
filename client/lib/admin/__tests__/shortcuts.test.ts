import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { opensInNewTab, SHORTCUT_GROUPS } from "../shortcuts";

const appDir = path.resolve(__dirname, "../../../app");
const allLinks = SHORTCUT_GROUPS.flatMap((g) => g.links);

describe("SHORTCUT_GROUPS", () => {
  it.each(allLinks.map((l) => [l.path]))("%s has a page", (route) => {
    expect(existsSync(path.join(appDir, route, "page.tsx"))).toBe(true);
  });

  it("has no duplicate paths", () => {
    const paths = allLinks.map((l) => l.path);
    expect(new Set(paths).size).toBe(paths.length);
  });
});

describe("opensInNewTab", () => {
  it("keeps admin pages in the same tab", () => {
    expect(opensInNewTab("/admin/stats")).toBe(false);
    expect(opensInNewTab("/hacker/submission")).toBe(true);
  });
});
