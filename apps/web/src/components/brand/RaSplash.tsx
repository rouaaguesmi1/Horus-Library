import React, { useEffect, useState } from 'react';
import { EyeOfHorus } from './EyeOfHorus';

/**
 * Opening sequence, once per browser session: Ra rises over the horizon, the Eye of Horus
 * draws itself, and the library's name is revealed. Click or press any key to skip.
 */
const SESSION_KEY = 'horus.splash.seen';

export const RaSplash: React.FC = () => {
  const [phase, setPhase] = useState<'hidden' | 'showing' | 'leaving'>(() =>
    sessionStorage.getItem(SESSION_KEY) || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'hidden' : 'showing'
  );

  useEffect(() => {
    if (phase !== 'showing') return;
    sessionStorage.setItem(SESSION_KEY, '1');
    const leave = () => setPhase('leaving');
    const timer = window.setTimeout(leave, 3600);
    window.addEventListener('keydown', leave, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', leave);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    const timer = window.setTimeout(() => setPhase('hidden'), 900);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === 'hidden') return null;

  return (
    <div
      className={`ra-splash ${phase === 'leaving' ? 'ra-splash-leave' : ''}`}
      onClick={() => setPhase('leaving')}
      role="presentation"
    >
      <div className="ra-splash-spark" />
      <div className="ra-splash-sun">
        <div className="ra-splash-rays" />
        <div className="ra-splash-disk" />
      </div>
      <div className="ra-splash-horizon" />

      <div className="ra-splash-content">
        <EyeOfHorus size={150} animateDraw illuminate={false} />
        <h1 className="ra-splash-title gold-shimmer">HORUS LIBRARY</h1>
        <div className="ra-splash-tagline">The Eye That Remembers</div>
      </div>
      <div className="ra-splash-skip">click or press any key to enter</div>
    </div>
  );
};
