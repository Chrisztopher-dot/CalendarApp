import React from 'react';

/**
 * Geometric woven Loom brand emblem.
 * Uses crisp hairline rounding inspired by Linear, Things 3, and Raycast.
 */
export default function LoomLogo({ size = 36, className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        className="fill-[#0b1120] stroke-white/15"
        strokeWidth="1.5"
      />
      <path d="M16 24H48" stroke="#38bdf8" strokeWidth="5.2" strokeLinecap="round" />
      <path d="M16 40H48" stroke="#2dd4bf" strokeWidth="5.2" strokeLinecap="round" />
      <path d="M23 16V48" stroke="#e2e8f0" strokeWidth="5.2" strokeLinecap="round" />
      <path d="M41 16V48" stroke="#818cf8" strokeWidth="5.2" strokeLinecap="round" />
      <path d="M36 24H46" stroke="#38bdf8" strokeWidth="5.2" strokeLinecap="round" />
      <path d="M18 40H28" stroke="#2dd4bf" strokeWidth="5.2" strokeLinecap="round" />
    </svg>
  );
}
