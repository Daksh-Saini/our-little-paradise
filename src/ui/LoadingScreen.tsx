import { useEffect, useState } from 'react';

interface LoadingScreenProps {
  ready: boolean;
}

const STAR_DOTS = Array.from({ length: 24 }, (_, idx) => ({
  id: idx,
  left: `${(idx * 37 + 11) % 96}%`,
  top: `${(idx * 53 + 7) % 92}%`,
  size: `${1.5 + (idx % 3)}px`,
  delay: `${(idx * 0.37) % 3}s`,
}));

export function LoadingScreen({ ready }: LoadingScreenProps): React.ReactElement | null {
  const [progress, setProgress] = useState(14);
  const [unmounted, setUnmounted] = useState(false);

  useEffect(() => {
    if (ready) {
      setProgress(100);
      const t = window.setTimeout(() => setUnmounted(true), 680);
      return () => window.clearTimeout(t);
    }

    const interval = window.setInterval(() => {
      setProgress((prev) => (prev < 88 ? prev + Math.max(2, (90 - prev) * 0.14) : prev));
    }, 120);
    return () => window.clearInterval(interval);
  }, [ready]);

  if (unmounted) return null;

  return (
    <div
      className={`loading-screen ${ready ? 'loading-screen--hidden' : ''}`}
      aria-live="polite"
      aria-label="Loading Our Little Paradise"
    >
      <div className="loading-stars" aria-hidden="true">
        {STAR_DOTS.map((s) => (
          <span
            key={s.id}
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              animationDelay: s.delay,
            }}
          />
        ))}
      </div>

      <div className="loading-content">
        <div className="loading-moon" aria-hidden="true" />
        <p className="loading-kicker">A moonlit low-poly retreat</p>
        <h1 className="loading-title">Our Little Paradise</h1>

        <div className="loading-bar-track" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
          <div className="loading-bar-fill" style={{ width: `${Math.min(100, progress)}%` }} />
        </div>
        <p className="loading-status">
          {ready ? 'Welcome ashore' : `Sculpting ocean, palms & lanterns · ${Math.round(progress)}%`}
        </p>
      </div>
    </div>
  );
}
