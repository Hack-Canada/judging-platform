import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { opensInNewTab, SHARE_AUDIENCES } from "../shortcuts";

const appDir = path.resolve(__dirname, "../../../app");
const allLinks = SHARE_AUDIENCES.flatMap((a) => [a.main, ...a.extras]);

describe("SHARE_AUDIENCES", () => {
  it.each(allLinks.map((l) => [l.path]))("%s has a page", (route) => {
    expect(existsSync(path.join(appDir, route, "page.tsx"))).toBe(true);
  });

  it("has no duplicate paths", () => {
    const paths = allLinks.map((l) => l.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("keeps each card short", () => {
    for (const audience of SHARE_AUDIENCES) expect(audience.extras.length).toBeLessThanOrEqual(3);
  });
});

describe("opensInNewTab", () => {
  it("keeps admin pages in the same tab", () => {
    expect(opensInNewTab("/admin/stats")).toBe(false);
    expect(opensInNewTab("/hacker/submission")).toBe(true);
  });
});
