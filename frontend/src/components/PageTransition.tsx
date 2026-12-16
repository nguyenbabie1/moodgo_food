import { ReactNode } from 'react';
import { m } from 'framer-motion';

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
  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </m.div>
  );
}
