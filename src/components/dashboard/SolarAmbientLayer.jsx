import React from 'react';

/**
 * Renders a subtle, non-distracting ambient gradient layer driven by real Nordic
 * solar times (`html[data-solar-phase]`). Pure decorative backdrop behind content.
 */
export default function SolarAmbientLayer() {
  return <div aria-hidden="true" className="loom-solar-ambient" />;
}
