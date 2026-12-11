import React, { useEffect, useRef, useState } from 'react';

interface TypewriterHeadlineProps {
  text: string;
  accentText?: string;
  className?: string;
  speedMs?: number;
}

export const TypewriterHeadline: React.FC<TypewriterHeadlineProps> = ({
  text,
  accentText = '',
  className = '',
  speedMs = 30,
}) => {
  const full = accentText ? `${text} ${accentText}` : text;
  const reduced =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [count, setCount] = useState(reduced ? full.length : 0);

  useEffect(() => {
    if (reduced) {
      setCount(full.length);
      return;
    }
    setCount(0);
    const id = window.setInterval(() => {
      setCount((c) => {
        if (c >= full.length) {
          window.clearInterval(id);
          return c;
        }
        return c + 1;
      });
    }, speedMs);
    return () => window.clearInterval(id);
  }, [full, speedMs, reduced]);

  const typedMain = full.slice(0, Math.min(count, text.length));
  const typedAccent = count > text.length ? full.slice(text.length + 1, count) : '';

  return (
    <h1 className={className} aria-label={full}>
      <span>{typedMain}</span>
      {typedAccent && (
        <>
          {' '}
          <span className="text-pine-text">{typedAccent}</span>
        </>
      )}
      {!reduced && (
        <span
          className="inline-block w-[3px] h-[0.9em] align-middle ml-1 rounded-full bg-pine animate-pulse"
          aria-hidden="true"
        />
      )}
    </h1>
  );
};

interface AssembleBlockProps {
  children: React.ReactNode;
  direction?: 'left' | 'right' | 'up' | 'down' | 'scale';
  delayMs?: number;
  className?: string;
}

export const AssembleBlock: React.FC<AssembleBlockProps> = ({
  children,
  direction = 'up',
  delayMs = 0,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const reduced =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [visible, setVisible] = useState(Boolean(reduced));

  useEffect(() => {
    if (reduced) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [reduced]);

  const hiddenTransform =
    direction === 'left'
      ? '-translate-x-8 translate-y-2 scale-[0.97] opacity-0 blur-[2px]'
      : direction === 'right'
      ? 'translate-x-8 translate-y-2 scale-[0.97] opacity-0 blur-[2px]'
      : direction === 'down'
      ? '-translate-y-6 scale-[0.97] opacity-0 blur-[2px]'
      : direction === 'scale'
      ? 'scale-90 opacity-0 blur-[2px]'
      : 'translate-y-8 scale-[0.97] opacity-0 blur-[2px]';

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: `${delayMs}ms`,
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={`transition-all duration-700 will-change-transform ${
        visible ? 'translate-x-0 translate-y-0 scale-100 opacity-100 blur-0' : hiddenTransform
      } ${className}`}
    >
      {children}
    </div>
  );
};

export const ScrollProgressBar: React.FC<{ containerRef?: React.RefObject<HTMLDivElement | null> }> = ({
  containerRef,
}) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const target = containerRef?.current || window;
    const onScroll = () => {
      if (containerRef?.current) {
        const el = containerRef.current;
        const max = el.scrollHeight - el.clientHeight;
        setProgress(max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0);
      } else {
        const doc = document.documentElement;
        const max = doc.scrollHeight - doc.clientHeight;
        setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
      }
    };

    target.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => target.removeEventListener('scroll', onScroll);
  }, [containerRef]);

  return (
    <div className="absolute top-0 left-0 right-0 h-[2px] bg-transparent z-50 pointer-events-none">
      <div
        className="h-full bg-gradient-to-r from-pine via-mari to-pine-strong origin-left transition-transform duration-100"
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  );
};
