import { describe, expect, it } from "vitest";

import { inlineDisposition } from "@/lib/content-disposition";

describe("inlineDisposition", () => {
  it("leaves a plain name readable", () => {
    expect(inlineDisposition("horse.glb")).toBe(
      `inline; filename="horse.glb"; filename*=UTF-8''horse.glb`,
    );
  });

  it.each(["“scan”.glb", "日本.glb", "pot \u{1F3FA}.glb"])(
    "produces a header value that new Headers accepts for %s",
    (name) => {
      const value = inlineDisposition(name);

      expect(() => new Headers({ "content-disposition": value })).not.toThrow();
      expect(value).toContain(`filename*=UTF-8''${encodeURIComponent(name)}`);
    },
  );

  it("cannot break out of the quoted filename", () => {
    const value = inlineDisposition('a"; x=y.glb');

    // The quote is replaced, so the whole name stays inside one quoted segment
    // and nothing after it can be read as a separate parameter.
    expect(value).toMatch(/^inline; filename="[^"]*"; filename\*=UTF-8''[^;]*$/);
  });
});
