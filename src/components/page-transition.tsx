import { ReactNode, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { pageVariants } from "@/lib/motion";

// The very first page load should appear immediately, without a rise-in.
let hasAnimatedInitialPage = false;

interface PageTransitionProps {
  children: ReactNode;
  className?: string;
}

export function PageTransition({ children, className }: PageTransitionProps) {
  const { pathname } = useLocation();
  const shouldReduceMotion = useReducedMotion();
  // Only the first mount of the app skips the enter animation; a layout that
  // stays mounted across routes must still animate later pathname changes.
  const isFirstLoad = useRef(!hasAnimatedInitialPage);

  useEffect(() => {
    hasAnimatedInitialPage = true;
    isFirstLoad.current = false;
  }, []);

  const skipAnimation = shouldReduceMotion || isFirstLoad.current;

  return (
    <motion.div
      key={pathname}
      className={className}
      variants={pageVariants}
      initial={skipAnimation ? false : "hidden"}
      animate="visible"
    >
      {children}
    </motion.div>
  );
}
