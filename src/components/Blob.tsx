/** La mascotte : une tache d'encre aux grands yeux, qui tient un pion. Dessin original. */
export function InkBlob({ size = 160, letter = 'M', mood = 'happy', className = '' }: { size?: number; letter?: string; mood?: 'happy' | 'curious'; className?: string }) {
  const look = mood === 'curious' ? 3 : 0;
  return (
    <svg width={size} height={size} viewBox="0 0 160 160" aria-hidden focusable="false" className={`mdl-blob ${className}`}>
      {/* flaque */}
      <ellipse cx="78" cy="150" rx="54" ry="6" fill="var(--c-night)" opacity="0.18" />
      {/* corps et coulures */}
      <path
        fill="var(--blob-body, var(--c-night))"
        d="M78 16c32 0 54 22 55 52 .5 13-2.5 22-1.5 32 .8 8 5 12 5 19a7.5 7.5 0 0 1-15 0c0-5-3-7-6.5-4-3.5 3.6-2 11-2 16a7.5 7.5 0 0 1-15 0c0-7 1-13-4-15-4.6-1.8-7.5 3.4-7.5 9v5a7.5 7.5 0 0 1-15 0c0-9-2-15-7.5-16.6-5.2-1.6-10.6 2-15 0-6.5-3-4.6-12.4-2.6-22 2.7-12.6 1.6-20.4 2-32C25.7 36.2 46.4 16 78 16z"
      />
      {/* gouttes détachées */}
      <path fill="var(--blob-body, var(--c-night))" d="M141 132c3 4 5 7 5 9.5a5 5 0 0 1-10 0c0-2.5 2-5.5 5-9.5z" />
      <circle cx="22" cy="128" r="4" fill="var(--blob-body, var(--c-night))" />
      {/* yeux */}
      <g>
        <ellipse cx="62" cy="62" rx="17" ry="19" fill="#fff" />
        <ellipse cx="98" cy="62" rx="17" ry="19" fill="#fff" />
        <circle cx={64 + look} cy="66" r="9" fill="var(--c-night)" />
        <circle cx={100 + look} cy="66" r="9" fill="var(--c-night)" />
        <circle cx={67 + look} cy="62" r="3" fill="#fff" />
        <circle cx={103 + look} cy="62" r="3" fill="#fff" />
      </g>
      {/* joues */}
      <ellipse cx="48" cy="88" rx="7" ry="4" fill="var(--c-peach)" opacity="0.9" />
      <ellipse cx="112" cy="88" rx="7" ry="4" fill="var(--c-peach)" opacity="0.9" />
      {/* sourire */}
      <path d="M72 90q8 7 16 0" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
      {/* pion tenu */}
      <g transform="rotate(-10 120 104)">
        <rect x="104" y="86" width="34" height="34" rx="6" fill="var(--tile-bg)" stroke="var(--c-night)" strokeWidth="3" />
        <text x="121" y="110" textAnchor="middle" fontFamily="var(--font-tile)" fontWeight="800" fontSize="20" fill="var(--tile-ink)">
          {letter}
        </text>
      </g>
      {/* petite main */}
      <path d="M100 104c4-4 9-3 10 1" fill="none" stroke="var(--blob-body, var(--c-night))" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}
