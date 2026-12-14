import { describe, expect, it } from "vitest";
import { buildProjectLinks, normalizeProjectUrl } from "../format";

describe("normalizeProjectUrl", () => {
  it("keeps http(s) urls", () => {
    expect(normalizeProjectUrl("https://devpost.com/software/x")).toBe(
      "https://devpost.com/software/x",
    );
  });

  it("adds https to bare domains", () => {
    expect(normalizeProjectUrl(" github.com/a/b ")).toBe("https://github.com/a/b");
  });

  it("rejects empty, non-http and junk values", () => {
    expect(normalizeProjectUrl(null)).toBeNull();
    expect(normalizeProjectUrl("   ")).toBeNull();
    expect(normalizeProjectUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeProjectUrl("n/a")).toBeNull();
  });
});

describe("buildProjectLinks", () => {
  it("orders links and drops duplicates", () => {
    expect(
      buildProjectLinks({
        video: "https://youtu.be/1",
        github: "https://github.com/a/b",
        devpost: "https://github.com/a/b",
        demo: null,
      }),
    ).toEqual([
      { kind: "devpost", url: "https://github.com/a/b" },
      { kind: "video", url: "https://youtu.be/1" },
    ]);
  });
});
