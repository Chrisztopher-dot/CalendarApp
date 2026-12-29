import React from 'react';

/**
 * Modern joyful woven Loom brand emblem.
 * Interlocking lagoon sky, mint emerald, sunlit amber, and soft violet threads.
 */
export default function LoomLogo({ size = 32, className = '' }) {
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
      <defs>
        <linearGradient id="loom-tile-grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0ea5e9" />
          <stop offset="55%" stopColor="#06b6d4" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#loom-tile-grad)" />
      <path d="M17 24H47" stroke="#ffffff" strokeWidth="4.75" strokeLinecap="round" strokeOpacity="0.95" />
      <path d="M17 40H47" stroke="#fde68a" strokeWidth="4.75" strokeLinecap="round" />
      <path d="M23 17V47" stroke="#e0f2fe" strokeWidth="4.75" strokeLinecap="round" />
      <path d="M41 17V47" stroke="#ffffff" strokeWidth="4.75" strokeLinecap="round" strokeOpacity="0.92" />
      <path d="M35 24H46" stroke="#fde68a" strokeWidth="4.75" strokeLinecap="round" />
      <path d="M18 40H29" stroke="#ffffff" strokeWidth="4.75" strokeLinecap="round" strokeOpacity="0.95" />
    </svg>
  );
}
