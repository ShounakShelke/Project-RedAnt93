import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { Theme } from '../types';

interface VantaEffect {
  destroy: () => void;
  setOptions: (opts: Record<string, unknown>) => void;
}

interface VantaBackgroundProps {
  theme: Theme;
  enabled: boolean;
}

export const VantaBackground: React.FC<VantaBackgroundProps> = ({ theme, enabled }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const effectRef = useRef<VantaEffect | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!enabled || prefersReduced || failed) {
      if (effectRef.current) {
        try {
          effectRef.current.destroy();
        } catch {
          // ignore
        }
        effectRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const init = async () => {
      if (!containerRef.current) return;
      try {
        // Dynamic import so it stays clean & non-blocking
        const mod = await import('vanta/dist/vanta.fog.min');
        const FOG = mod.default || mod;
        if (cancelled || !containerRef.current) return;

        if (effectRef.current) {
          try {
            effectRef.current.destroy();
          } catch {
            // ignore
          }
          effectRef.current = null;
        }

        const isDark = theme === 'dark';
        effectRef.current = FOG({
          el: containerRef.current,
          THREE,
          mouseControls: true,
          touchControls: false,
          gyroControls: false,
          minHeight: 200.0,
          minWidth: 200.0,
          highlightColor: isDark ? 0x8ceaef : 0xf7d37b,
          midtoneColor: isDark ? 0x2e4ad1 : 0xcf386d,
          lowlightColor: isDark ? 0x0f1a38 : 0x3d1c4f,
          baseColor: isDark ? 0x090d16 : 0xfdf8ec,
          blurFactor: isDark ? 0.68 : 0.62,
          speed: isDark ? 0.72 : 0.55,
          zoom: 1.05,
        });
      } catch {
        if (!cancelled) setFailed(true);
      }
    };

    void init();

    const onVisibility = () => {
      if (document.hidden && effectRef.current) {
        try {
          effectRef.current.setOptions({ speed: 0 });
        } catch {
          // ignore
        }
      } else if (!document.hidden && effectRef.current) {
        try {
          effectRef.current.setOptions({ speed: theme === 'dark' ? 0.72 : 0.55 });
        } catch {
          // ignore
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (effectRef.current) {
        try {
          effectRef.current.destroy();
        } catch {
          // ignore
        }
        effectRef.current = null;
      }
    };
  }, [theme, enabled, failed]);

  const fallbackGradient =
    theme === 'dark'
      ? 'radial-gradient(ellipse 80% 60% at 20% 20%, rgba(46,74,209,0.28), transparent 60%), radial-gradient(ellipse 70% 50% at 85% 75%, rgba(140,234,239,0.16), transparent 60%), #090D16'
      : 'radial-gradient(ellipse 80% 60% at 15% 15%, rgba(247,211,123,0.42), transparent 58%), radial-gradient(ellipse 70% 55% at 85% 80%, rgba(207,56,109,0.18), transparent 60%), #FDF8EC';

  return (
    <div
      ref={containerRef}
      id="vanta-bg"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: -3,
        pointerEvents: 'none',
        background: fallbackGradient,
        opacity: theme === 'dark' ? 0.88 : 0.82,
      }}
    />
  );
};
