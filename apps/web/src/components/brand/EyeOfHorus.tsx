import React, { useId } from 'react';

interface EyeOfHorusProps {
  size?: number;
  /** Draw the strokes in, as in the opening sequence. */
  animateDraw?: boolean;
  /** Golden light travelling through the strokes. 'working' runs it faster (loading, Thoth thinking). */
  illuminate?: boolean | 'working';
  glow?: boolean;
  className?: string;
  title?: string;
}

// The Wedjat, drawn as five strokes so light can travel along each of them.
const STROKES = [
  { d: 'M12 16 Q58 -2 110 12', w: 6 },                              // brow
  { d: 'M14 37 Q56 12 100 33 L117 33', w: 4.5 },                    // upper lid and cosmetic line
  { d: 'M14 37 Q56 56 100 33', w: 4.5 },                            // lower lid
  { d: 'M44 49 L38 75', w: 5 },                                     // falcon cheek marking
  { d: 'M64 49 Q66 68 82 69 Q95 69 93 59 Q91 51 83 55', w: 4.5 },   // spiral
];

/** The Wedjat: the restored eye of Horus, symbol of protection, healing and whole knowledge. */
export const EyeOfHorus: React.FC<EyeOfHorusProps> = ({
  size = 40, animateDraw = false, illuminate = true, glow = true, className = '', title = 'Eye of Horus'
}) => {
  const uid = useId().replace(/:/g, '');
  const gold = `wedjat-gold-${uid}`;
  const iris = `wedjat-iris-${uid}`;
  const lightClass = illuminate === 'working' ? 'wedjat-light wedjat-light--fast' : 'wedjat-light';

  return (
    <svg
      width={size}
      height={size * (80 / 120)}
      viewBox="0 0 120 80"
      fill="none"
      className={`${glow ? 'wedjat-glow' : ''} ${className}`}
      aria-label={title}
      role="img"
    >
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F4DFA4" />
          <stop offset="50%" stopColor="#E6C979" />
          <stop offset="100%" stopColor="#80602D" />
        </linearGradient>
        <radialGradient id={iris} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0%" stopColor="#B99AE8" />
          <stop offset="55%" stopColor="#3b2a7a" />
          <stop offset="100%" stopColor="#0C0812" />
        </radialGradient>
      </defs>
      <g stroke={`url(#${gold})`} strokeLinecap="round" strokeLinejoin="round">
        {STROKES.map((s, i) => (
          <path
            key={i}
            d={s.d}
            strokeWidth={s.w}
            className={animateDraw ? 'wedjat-draw' : ''}
            style={animateDraw ? { animationDelay: `${0.1 + i * 0.25}s` } : undefined}
          />
        ))}
      </g>
      {illuminate && (
        <g stroke="#FFF6DA" strokeLinecap="round" fill="none">
          {STROKES.map((s, i) => (
            <path key={i} d={s.d} strokeWidth={s.w * 0.55} className={lightClass} style={{ animationDelay: `${i * 0.35}s` }} />
          ))}
        </g>
      )}
      <circle cx="57" cy="34" r="10.5" fill={`url(#${iris})`} stroke={`url(#${gold})`} strokeWidth="2.5" className={animateDraw ? 'wedjat-iris-in' : ''} />
      <circle cx="54" cy="30.5" r="2.4" fill="#ffffff" opacity="0.8" />
    </svg>
  );
};
