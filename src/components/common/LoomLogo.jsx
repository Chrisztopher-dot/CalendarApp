import React from 'react';

/**
 * Restrained geometric woven Loom brand emblem.
 * Monochrome warp/weft with a single muted sage thread.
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
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        className="fill-[#141417] stroke-white/12"
        strokeWidth="1.5"
      />
      <path d="M17 24H47" stroke="#7ba895" strokeWidth="4.75" strokeLinecap="round" />
      <path d="M17 40H47" stroke="#71717a" strokeWidth="4.75" strokeLinecap="round" />
      <path d="M23 17V47" stroke="#e4e4e7" strokeWidth="4.75" strokeLinecap="round" />
      <path d="M41 17V47" stroke="#a1a1aa" strokeWidth="4.75" strokeLinecap="round" />
      <path d="M35 24H46" stroke="#7ba895" strokeWidth="4.75" strokeLinecap="round" />
      <path d="M18 40H29" stroke="#71717a" strokeWidth="4.75" strokeLinecap="round" />
    </svg>
  );
}
