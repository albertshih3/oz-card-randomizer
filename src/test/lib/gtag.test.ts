import {
  event,
  exception,
  initGtag,
  initGtagWhenIdle,
  pageview,
  PRODUCTION_GA_ID,
  trackingIdFor,
} from "@/lib/gtag";

const PRODUCTION = "ozboosterpacks.albertshih.org";

describe("gtag", () => {
  beforeEach(() => {
    Reflect.deleteProperty(window, "gtag");
    window.dataLayer = [];
    document.head.innerHTML = "";
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("sends local testing to the local stream, never production", () => {
    vi.stubEnv("VITE_GA_ID", "G-LOCALTEST");
    expect(trackingIdFor("localhost")).toBe("G-LOCALTEST");
    expect(trackingIdFor("127.0.0.1")).toBe("G-LOCALTEST");

    initGtag("localhost");
    expect(document.head.querySelector("script")?.src).toContain("G-LOCALTEST");
  });

  it("sends nothing locally if the local ID is the production ID", () => {
    vi.stubEnv("VITE_GA_ID", PRODUCTION_GA_ID);
    expect(trackingIdFor("localhost")).toBe("");
  });

  it("always uses the production stream on the production site", () => {
    vi.stubEnv("VITE_GA_ID", "G-LOCALTEST");
    expect(trackingIdFor(PRODUCTION)).toBe(PRODUCTION_GA_ID);
  });

  it("sends nothing from preview deployments", () => {
    vi.stubEnv("VITE_GA_ID", "G-LOCALTEST");
    initGtag("oz-preview.vercel.app");
    expect(window.gtag).toBeUndefined();
    expect(document.head.querySelector("script")).toBeNull();
    event("generate");
    expect(window.dataLayer).toEqual([]);
  });

  it("loads the tag once, for the dashboard's stream", () => {
    initGtag(PRODUCTION);
    initGtag(PRODUCTION);
    const scripts = document.head.querySelectorAll("script");
    expect(scripts).toHaveLength(1);
    expect(scripts[0].src).toContain(PRODUCTION_GA_ID);
  });

  it("defers gtag initialisation until a timer/idle callback runs", () => {
    vi.useFakeTimers();
    vi.stubEnv("VITE_GA_ID", "G-LOCALTEST");
    vi.stubGlobal("requestIdleCallback", undefined);
    try {
      initGtagWhenIdle();
      expect(document.head.querySelector("script")).toBeNull();
      vi.advanceTimersByTime(1);
      expect(document.head.querySelector("script")?.src).toContain(
        "G-LOCALTEST",
      );
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it("queues events, pageviews, and exceptions before the deferred script loads", () => {
    vi.useFakeTimers();
    vi.stubEnv("VITE_GA_ID", "G-LOCALTEST");
    vi.stubGlobal("requestIdleCallback", undefined);
    try {
      initGtagWhenIdle();
      expect(document.head.querySelector("script")).toBeNull();
      expect(typeof window.gtag).toBe("function");

      event("generate", { pack_count: 1 });
      pageview(new URL("https://example.test/about"));
      exception({ description: "boom", fatal: false });

      const queued = window.dataLayer.map((entry) => Array.from(entry));
      expect(queued).toContainEqual(["event", "generate", { pack_count: 1 }]);
      expect(queued).toContainEqual([
        "event",
        "page_view",
        {
          page_location: "https://example.test/about",
          page_path: "/about",
          page_title: document.title,
        },
      ]);
      expect(queued).toContainEqual([
        "event",
        "exception",
        { description: "boom", fatal: false },
      ]);

      vi.advanceTimersByTime(1);
      expect(document.head.querySelector("script")?.src).toContain(
        "G-LOCALTEST",
      );
      expect(window.dataLayer.map((entry) => Array.from(entry))).toEqual(
        expect.arrayContaining([
          ["event", "generate", { pack_count: 1 }],
          ["event", "page_view", expect.any(Object)],
          ["event", "exception", { description: "boom", fatal: false }],
        ]),
      );
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it("queues Arguments objects, the only form gtag.js processes", () => {
    initGtag(PRODUCTION);
    expect(Object.prototype.toString.call(window.dataLayer[0])).toBe(
      "[object Arguments]",
    );
  });

  it("turns off automatic pageviews and sends exactly one per call", () => {
    initGtag(PRODUCTION);
    const config = Array.from(window.dataLayer[1]);
    expect(config).toEqual([
      "config",
      PRODUCTION_GA_ID,
      { send_page_view: false },
    ]);

    window.dataLayer.length = 0;
    pageview(new URL("https://example.test/about"));
    expect(window.dataLayer).toHaveLength(1);
    expect(Array.from(window.dataLayer[0]).slice(0, 2)).toEqual([
      "event",
      "page_view",
    ]);
  });
});
