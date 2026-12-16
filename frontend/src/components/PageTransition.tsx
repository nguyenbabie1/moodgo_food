import { ReactNode } from 'react';
import { m, useReducedMotion } from 'framer-motion';

export const SPRING_PILL = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
};

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 28,
};

interface PageTransitionProps {
  children: ReactNode;
  className?: string;
}

export function PageTransition({
  children,
  className = '',
}: PageTransitionProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <m.div
      initial={
        prefersReducedMotion
          ? { opacity: 0 }
          : { opacity: 0, y: 12, scale: 0.992 }
      }
      animate={
        prefersReducedMotion
          ? { opacity: 1 }
          : { opacity: 1, y: 0, scale: 1 }
      }
      exit={
        prefersReducedMotion
          ? { opacity: 0 }
          : { opacity: 0, y: -8, scale: 0.996 }
      }
      transition={
        prefersReducedMotion
          ? { duration: 0.14, ease: 'easeOut' }
          : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
      }
      className={className}
    >
      {children}
    </m.div>
  );
}
