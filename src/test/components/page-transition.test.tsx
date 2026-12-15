import React from "react";
import { render } from "@testing-library/react";

let mockPathname = "/";
let mockReducedMotion = false;
const captured: {
  initial?: unknown;
  animate?: unknown;
}[] = [];

vi.mock("react-router-dom", () => ({
  useLocation: () => ({ pathname: mockPathname }),
}));

vi.mock("framer-motion", () => {
  const MotionDiv = (
    props: React.HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      variants?: unknown;
      transition?: unknown;
    },
  ) => {
    const {
      children,
      initial,
      animate,
      variants: _variants,
      transition: _transition,
      ...rest
    } = props;
    captured.push({ initial, animate });
    return <div {...rest}>{children}</div>;
  };
  return {
    useReducedMotion: () => mockReducedMotion,
    motion: { div: MotionDiv },
  };
});

async function loadPageTransition() {
  vi.resetModules();
  const { PageTransition } = await import("@/components/page-transition");
  return PageTransition;
}

describe("PageTransition", () => {
  beforeEach(() => {
    mockPathname = "/";
    mockReducedMotion = false;
    captured.length = 0;
  });

  it("skips the first page load but animates the next route change in the same layout", async () => {
    const PageTransition = await loadPageTransition();
    const { rerender } = render(
      <PageTransition>
        <p>First page</p>
      </PageTransition>,
    );
    expect(captured.at(-1)?.initial).toBe(false);
    expect(captured.at(-1)?.animate).toBe("visible");

    mockPathname = "/about";
    rerender(
      <PageTransition>
        <p>Second page</p>
      </PageTransition>,
    );
    expect(captured.at(-1)?.initial).toBe("hidden");
    expect(captured.at(-1)?.animate).toBe("visible");
  });

  it("skips the animation for reduced motion even on a non-first mount", async () => {
    const PageTransition = await loadPageTransition();
    const first = render(
      <PageTransition>
        <p>First page</p>
      </PageTransition>,
    );
    expect(captured.at(-1)?.initial).toBe(false);
    first.unmount();

    mockPathname = "/about";
    mockReducedMotion = true;
    render(
      <PageTransition>
        <p>Reduced page</p>
      </PageTransition>,
    );
    expect(captured.at(-1)?.initial).toBe(false);
    expect(captured.at(-1)?.animate).toBe("visible");
  });
});
