import type { SVGProps } from 'react';
import { THREAT_INFO } from '../game/data';
import type { Threat } from '../game/types';

const poly = (n: number, r: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

/** Cada amenaza lleva su forma, para distinguirlas sin depender del color */
export function ThreatShape({ threat, r, ...rest }: { threat: Threat; r: number } & Pick<SVGProps<SVGElement>, 'fill' | 'stroke' | 'strokeWidth'>) {
  switch (threat) {
    case 'botnet':
      return <circle r={r} {...rest} />;
    case 'ransomware':
      return <rect x={-r * 0.92} y={-r * 0.92} width={r * 1.84} height={r * 1.84} rx={r * 0.2} {...rest} />;
    case 'worm':
      return <polygon points={poly(4, r * 1.3)} strokeLinejoin="round" {...rest} />;
    case 'spyware':
      return <polygon points={poly(6, r * 1.14)} strokeLinejoin="round" {...rest} />;
  }
}

export function ThreatIcon({ threat, size = 14 }: { threat: Threat; size?: number }) {
  return (
    <svg viewBox="-14 -14 28 28" width={size} height={size} className="shrink-0" aria-hidden="true">
      <ThreatShape threat={threat} r={10} fill={THREAT_INFO[threat].color} />
    </svg>
  );
}
