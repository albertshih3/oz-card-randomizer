import React from "react";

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

import { render } from "@testing-library/react";
import { PageTransition } from "@/components/page-transition";
import { pageVariants } from "@/lib/motion";

describe("PageTransition", () => {
  beforeEach(() => {
    mockPathname = "/";
    mockReducedMotion = false;
    captured.length = 0;
  });

  it("defines an enter-only shared transition with the M3 curve", () => {
    expect(pageVariants.hidden).toEqual({ opacity: 0, y: 8 });
    expect(pageVariants.visible).toMatchObject({
      opacity: 1,
      y: 0,
      transition: { duration: 0.25, ease: [0.05, 0.7, 0.1, 1] },
    });
    expect(pageVariants).not.toHaveProperty("exit");
  });

  it("skips the first page load but animates the next route change in the same layout", () => {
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

  it("runs the enter transition on later route mounts", () => {
    render(
      <PageTransition>
        <p>Later page</p>
      </PageTransition>,
    );
    expect(captured.at(-1)?.initial).toBe("hidden");
    expect(captured.at(-1)?.animate).toBe("visible");
  });

  it("renders with no initial offset when reduced motion is on", () => {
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
