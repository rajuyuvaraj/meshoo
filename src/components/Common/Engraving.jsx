import React from 'react';

/** One closed curve that loops around itself, like the engraved rosettes on a bank note. */
function rosettePath(loops, reach, turns = 1) {
  const steps = 3600;
  let d = '';
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI * 2 * turns;
    const r = 100 - reach + reach * Math.cos((loops / turns) * t);
    d += `${i ? 'L' : 'M'}${(r * Math.cos(t)).toFixed(1)} ${(r * Math.sin(t)).toFixed(1)}`;
  }
  return `${d}Z`;
}

const OUTER = rosettePath(77, 26, 6);
const INNER = rosettePath(41, 38, 9);

/** Two rosettes turning against each other, so the lines shimmer where they cross. */
export function Rosette({ className = '' }) {
  return (
    <span className={`rosette ${className}`} aria-hidden="true">
      <svg viewBox="-101 -101 202 202"><path d={OUTER} /></svg>
      <svg viewBox="-101 -101 202 202"><path d={INNER} /></svg>
    </span>
  );
}

/** Figures that spin into place like a note-counting machine. The real digits stay in the text. */
export function Rolling({ children }) {
  const chars = [...String(children)];
  return (
    <span className="rolling">
      {chars.map((char, i) => {
        const place = chars.length - i; // keyed from the right, so units stay units when the figure grows
        return /\d/.test(char)
          ? <span key={place} className="digit" style={{ '--d': char, '--place': i }}>{char}</span>
          : <span key={`${place}-${char}`}>{char}</span>;
      })}
    </span>
  );
}

/** Painted delivery lorry, the hub's mark. */
export function Lorry({ className = '' }) {
  const wheel = x => (
    <g className="wheel">
      <circle cx={x} cy="50" r="8" fill="#12294D" />
      <circle cx={x} cy="50" r="3.5" fill="#F4FBFC" />
      <path d={`M${x} 43.5v13M${x - 6.5} 50h13`} stroke="#FFB71B" strokeWidth="1.5" />
    </g>
  );
  return (
    <svg className={`lorry ${className}`} viewBox="0 0 120 60" aria-hidden="true">
      <rect x="2" y="6" width="76" height="40" rx="2" fill="#FFB71B" />
      <path d="M2 12l6.33 6 6.33-6 6.33 6 6.33-6 6.34 6 6.33-6 6.33 6 6.34-6 6.33 6 6.33-6 6.34 6 6.34-6V6H2z" fill="#C4105A" />
      <circle cx="40" cy="30" r="9" fill="#F4FBFC" />
      <path d="M40 21l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="#C4105A" />
      <path d="M10 30l6-6 6 6-6 6zM58 30l6-6 6 6-6 6z" fill="#17408B" />
      <path d="M80 14h20l14 16v16H80z" fill="#C4105A" />
      <path d="M86 19h12l9 11H86z" fill="#BFE3EE" />
      <path d="M80 38h34" stroke="#FFB71B" strokeWidth="3" />
      <rect x="0" y="44" width="118" height="4" fill="#17408B" />
      {wheel(20)}{wheel(60)}{wheel(97)}
    </svg>
  );
}
