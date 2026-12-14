import { existsSync, readFileSync } from "node:fs";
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

  it("loads a synchronous external theme script in the head before paint", () => {
    const head = html.slice(html.indexOf("<head>"), html.indexOf("</head>"));
    expect(head).toMatch(/<script src="\/theme-init\.js"><\/script>/);
    expect(head.indexOf("/theme-init.js")).toBeLessThan(
      head.indexOf('rel="stylesheet"'),
    );
  });

  it("uses a single favicon from the app logo", () => {
    const iconLinks = html.match(/<link[^>]*rel="icon"[^>]*>/g) ?? [];
    expect(iconLinks).toHaveLength(1);
    expect(iconLinks[0]).toContain('href="/logo.png"');
    expect(html).not.toContain("vite.svg");
    expect(existsSync(resolve(process.cwd(), "public/vite.svg"))).toBe(false);
  });
});
