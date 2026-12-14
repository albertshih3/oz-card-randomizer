import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");

describe("index.html", () => {
  it("declares a single zoom-friendly viewport", () => {
    const viewportTags = html.match(/<meta[^>]*name="viewport"[^>]*>/g) ?? [];
    expect(viewportTags).toHaveLength(1);
    expect(viewportTags[0]).toContain(
      'content="width=device-width, initial-scale=1, viewport-fit=cover"',
    );
    expect(viewportTags[0]).not.toMatch(/maximum-scale|user-scalable/);
  });
});
