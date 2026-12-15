import { ReactNode, useEffect, useState } from "react";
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
  const [isFirstLoad] = useState(() => !hasAnimatedInitialPage);

  useEffect(() => {
    hasAnimatedInitialPage = true;
  }, []);

  const skipAnimation = shouldReduceMotion || isFirstLoad;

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
