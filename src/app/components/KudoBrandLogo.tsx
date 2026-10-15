'use client';

import { CircleDot } from 'lucide-react';

type KudoBrandLogoProps = {
  iconSize?: number;
  fontSize?: string;
  className?: string;
  style?: React.CSSProperties;
};

export function KudoBrandLogo({
  iconSize = 20,
  fontSize = '1.2rem',
  className,
  style,
}: KudoBrandLogoProps) {
  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.45rem',
        fontSize,
        fontWeight: 800,
        background: 'linear-gradient(135deg, #60a5fa, #34d399)',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        letterSpacing: 0,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      <CircleDot
        size={iconSize}
        aria-hidden="true"
        style={{
          color: '#60a5fa',
          WebkitTextFillColor: '#60a5fa',
          flexShrink: 0,
        }}
      />
      KudoBilliards
    </span>
  );
}
