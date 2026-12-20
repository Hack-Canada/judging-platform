import { describe, expect, it } from "vitest";
import { normalizeUrl, withScheme } from "../urls";

describe("withScheme", () => {
  it("adds https:// when missing", () => {
    expect(withScheme("github.com/faizm10/testing")).toBe("https://github.com/faizm10/testing");
    expect(withScheme("  //github.com/a/b ")).toBe("https://github.com/a/b");
  });

  it("leaves an existing scheme and empty values alone", () => {
    expect(withScheme("https://github.com/a/b")).toBe("https://github.com/a/b");
    expect(withScheme("http://example.com")).toBe("http://example.com");
    expect(withScheme("   ")).toBe("");
  });
});

describe("normalizeUrl", () => {
  it("accepts links with or without https://", () => {
    expect(normalizeUrl("github.com/faizm10/testing")).toBe("https://github.com/faizm10/testing");
    expect(normalizeUrl("https://github.com/faizm10/testing")).toBe(
      "https://github.com/faizm10/testing"
    );
    expect(normalizeUrl("www.youtube.com/watch?v=abc")).toBe("https://www.youtube.com/watch?v=abc");
  });

  it("rejects things that aren't web links", () => {
    expect(normalizeUrl("")).toBeNull();
    expect(normalizeUrl("asdf")).toBeNull();
    expect(normalizeUrl("github com/x")).toBeNull();
    expect(normalizeUrl("ftp://github.com/x")).toBeNull();
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl(undefined)).toBeNull();
  });
});
