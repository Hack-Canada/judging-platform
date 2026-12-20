import { describe, expect, it, vi } from "vitest";
import { cached, invalidate } from "../server-cache";

describe("cached", () => {
  it("serves fresh values without reloading", async () => {
    let t = 0;
    const load = vi.fn(async () => "v");
    await cached("a", 1000, load, () => t);
    t = 999;
    await cached("a", 1000, load, () => t);
    expect(load).toHaveBeenCalledTimes(1);
    t = 1000;
    await cached("a", 1000, load, () => t);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("shares one in-flight load across concurrent callers", async () => {
    let resolve!: (v: number) => void;
    const load = vi.fn(() => new Promise<number>((r) => (resolve = r)));
    const calls = Array.from({ length: 50 }, () => cached("b", 1000, load));
    resolve(42);
    expect(await Promise.all(calls)).toEqual(Array(50).fill(42));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("serves the stale value when a reload fails", async () => {
    let t = 0;
    await cached("c", 10, async () => "old", () => t);
    t = 100;
    const value = await cached("c", 10, async () => {
      throw new Error("db down");
    }, () => t);
    expect(value).toBe("old");
  });

  it("throws when a load fails with nothing cached", async () => {
    await expect(
      cached("d", 10, async () => {
        throw new Error("db down");
      })
    ).rejects.toThrow("db down");
  });

  it("invalidate forces the next call to reload", async () => {
    const load = vi.fn(async () => 1);
    await cached("e", 60_000, load);
    invalidate("e");
    await cached("e", 60_000, load);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
