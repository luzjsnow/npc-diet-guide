import type { TextureLevel } from '../types.ts';

interface Props {
  texture: TextureLevel;
  size?: number;
}

/** 4 档食物质地的极简线性图示，方便照护家属一眼区分形态 */
export function TextureIcon({ texture, size = 34 }: Props) {
  if (texture === 'normal') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
        <path d="M6 19h24c0 6.5-5 11-12 11S6 25.5 6 19z" fill="#EAF2EF" stroke="#2F6B60" strokeWidth="1.8" />
        <rect x="11" y="13" width="5" height="5" rx="1.2" fill="#B8743B" opacity="0.85" />
        <rect x="19" y="12" width="6" height="6" rx="1.5" fill="#2F6B60" opacity="0.75" />
        <circle cx="15.5" cy="11" r="2.1" fill="#527B72" opacity="0.6" />
      </svg>
    );
  }
  if (texture === 'soft') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
        <path d="M6 19h24c0 6.5-5 11-12 11S6 25.5 6 19z" fill="#EAF2EF" stroke="#2F6B60" strokeWidth="1.8" />
        <ellipse cx="14" cy="16" rx="4.2" ry="2.2" fill="#B8743B" opacity="0.7" />
        <ellipse cx="22" cy="15.5" rx="4.5" ry="2.3" fill="#2F6B60" opacity="0.65" />
        <ellipse cx="18" cy="13.2" rx="3.4" ry="1.8" fill="#527B72" opacity="0.45" />
      </svg>
    );
  }
  if (texture === 'semi_liquid') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
        <path d="M6 19h24c0 6.5-5 11-12 11S6 25.5 6 19z" fill="#EAF2EF" stroke="#2F6B60" strokeWidth="1.8" />
        <path d="M9 17.5c2.2-1.8 4.4 1.8 6.6 0s4.4 1.8 6.6 0 4.4 1.8 4.8 0" fill="none" stroke="#2F6B60" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M12 14h12" stroke="#B8743B" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 3" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      <path d="M6 19h24c0 6.5-5 11-12 11S6 25.5 6 19z" fill="#EAF2EF" stroke="#2F6B60" strokeWidth="1.8" />
      <path d="M8.5 18.5c3.2-2.2 6.4 0 9.5 0s6.3-2.2 9.5 0" fill="none" stroke="#2F6B60" strokeWidth="2.1" strokeLinecap="round" />
      <line x1="22" y1="8" x2="18.5" y2="16" stroke="#B8743B" strokeWidth="2" strokeLinecap="round" />
      <circle cx="22.8" cy="7.5" r="2.2" fill="#B8743B" />
    </svg>
  );
}
