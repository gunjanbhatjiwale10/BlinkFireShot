import type { PlayModeId, WeaponId } from '../../config/types';

interface WeaponArtworkProps {
  weaponId: WeaponId;
  locked?: boolean;
  className?: string;
}

/**
 * Custom original cartoon-arcade vector artwork for all 6 BlinkFireShot v1.1 weapons.
 */
export function WeaponArtwork({ weaponId, locked = false, className = 'w-full h-16' }: WeaponArtworkProps) {
  const opacityClass = locked ? 'opacity-65 saturate-50' : 'opacity-100';

  return (
    <svg
      viewBox="0 0 220 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} ${opacityClass}`}
      aria-hidden="true"
    >
      {/* Subtle rail mounting base */}
      <rect x="24" y="56" width="84" height="10" rx="5" fill="#1E293B" stroke="#475569" strokeWidth="2" />
      <circle cx="42" cy="64" r="5" fill="#64748B" stroke="#0F172A" strokeWidth="2" />
      <circle cx="90" cy="64" r="5" fill="#64748B" stroke="#0F172A" strokeWidth="2" />

      {weaponId === 'basic-blaster' && (
        <g>
          <rect x="44" y="26" width="124" height="18" rx="6" fill="#E2E8F0" stroke="#0F172A" strokeWidth="3" />
          <rect x="52" y="31" width="96" height="8" rx="4" fill="#F59E0B" />
          <rect x="162" y="23" width="16" height="24" rx="4" fill="#334155" stroke="#0F172A" strokeWidth="3" />
          <rect x="36" y="22" width="54" height="34" rx="10" fill="#334155" stroke="#0F172A" strokeWidth="3" />
          <circle cx="64" cy="39" r="10" fill="#0F172A" stroke="#F59E0B" strokeWidth="3" />
          <circle cx="64" cy="39" r="4" fill="#FDE68A" />
          <path d="M186 35 L202 27 L196 35 L204 43 Z" fill="#FBBF24" opacity="0.85" />
        </g>
      )}

      {weaponId === 'double-barrel' && (
        <g>
          {/* Twin stacked barrels */}
          <rect x="48" y="18" width="124" height="13" rx="5" fill="#D6D3D1" stroke="#0F172A" strokeWidth="3" />
          <rect x="48" y="36" width="124" height="13" rx="5" fill="#A8A29E" stroke="#0F172A" strokeWidth="3" />
          <rect x="150" y="15" width="14" height="37" rx="4" fill="#F97316" stroke="#0F172A" strokeWidth="3" />
          <rect x="34" y="20" width="58" height="36" rx="10" fill="#44403C" stroke="#0F172A" strokeWidth="3" />
          <circle cx="63" cy="38" r="11" fill="#0F172A" stroke="#F97316" strokeWidth="3" />
          <circle cx="63" cy="38" r="4.5" fill="#FDBA74" />
          <path d="M180 24 L196 20 L189 27 Z" fill="#FB923C" />
          <path d="M180 43 L196 47 L189 40 Z" fill="#FDBA74" />
        </g>
      )}

      {weaponId === 'rapid-shooter' && (
        <g>
          {/* Vented arcade shroud + emerald core */}
          <rect x="44" y="20" width="114" height="28" rx="8" fill="#475569" stroke="#0F172A" strokeWidth="3" />
          <rect x="152" y="27" width="26" height="14" rx="4" fill="#10B981" stroke="#0F172A" strokeWidth="3" />
          {[76, 94, 112, 130].map((vx) => (
            <rect key={vx} x={vx} y="26" width="9" height="16" rx="3" fill="#0F172A" />
          ))}
          <rect x="74" y="32" width="76" height="4" rx="2" fill="#34D399" />
          <rect x="34" y="22" width="46" height="34" rx="10" fill="#1E293B" stroke="#0F172A" strokeWidth="3" />
          <circle cx="57" cy="39" r="10" fill="#0F172A" stroke="#10B981" strokeWidth="3" />
          <circle cx="57" cy="39" r="4" fill="#6EE7B7" />
          <rect x="184" y="31" width="12" height="6" rx="3" fill="#34D399" />
          <rect x="200" y="32" width="8" height="4" rx="2" fill="#A7F3D0" />
        </g>
      )}

      {weaponId === 'precision-blaster' && (
        <g>
          {/* Long-shroud cyan precision rail */}
          <rect x="52" y="29" width="138" height="11" rx="4" fill="#E2E8F0" stroke="#0F172A" strokeWidth="3" />
          <rect x="64" y="33" width="128" height="3.5" rx="1.5" fill="#38BDF8" />
          <rect x="86" y="16" width="52" height="10" rx="5" fill="#0EA5E9" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="106" y="24" width="10" height="8" fill="#334155" />
          <rect x="34" y="22" width="54" height="34" rx="10" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.5" />
          <circle cx="61" cy="39" r="10" fill="#020617" stroke="#38BDF8" strokeWidth="3" />
          <circle cx="61" cy="39" r="4" fill="#BAE6FD" />
          <polygon points="196,34.5 208,29 204,34.5 208,40" fill="#7DD3FC" />
        </g>
      )}

      {weaponId === 'advanced-blaster' && (
        <g>
          {/* Twin-fin violet plasma rails */}
          <path d="M58 17 L166 22 L158 31 L58 29 Z" fill="#A855F7" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M58 51 L166 46 L158 37 L58 39 Z" fill="#A855F7" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="56" y="28" width="122" height="12" rx="6" fill="#DDD6FE" stroke="#0F172A" strokeWidth="3" />
          <rect x="64" y="32" width="106" height="4" rx="2" fill="#7E22CE" />
          <rect x="32" y="20" width="54" height="36" rx="11" fill="#312E81" stroke="#0F172A" strokeWidth="3" />
          <circle cx="59" cy="38" r="11" fill="#0F172A" stroke="#C084FC" strokeWidth="3" />
          <circle cx="59" cy="38" r="5" fill="#F3E8FF" />
          <polygon points="186,34 196,24 194,32 208,34 194,36 196,44" fill="#D8B4FE" />
        </g>
      )}

      {weaponId === 'elite-blaster' && (
        <g>
          {/* Championship gilded rail cannon */}
          <path d="M56 15 L170 21 L162 30 L56 27 Z" fill="#FEF08A" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M56 53 L170 47 L162 38 L56 41 Z" fill="#FEF08A" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="54" y="26" width="128" height="16" rx="7" fill="#FACC15" stroke="#0F172A" strokeWidth="3" />
          <rect x="68" y="31" width="108" height="6" rx="3" fill="#422006" />
          <rect x="74" y="33" width="96" height="2" rx="1" fill="#FEF9C3" />
          <rect x="30" y="19" width="58" height="38" rx="12" fill="#422006" stroke="#FACC15" strokeWidth="3" />
          <circle cx="59" cy="38" r="11.5" fill="#0F172A" stroke="#FACC15" strokeWidth="3" />
          <polygon points="59,30 61.5,35.5 67,36 62.8,39.8 64,45.2 59,42.2 54,45.2 55.2,39.8 51,36 56.5,35.5" fill="#FEF08A" />
          <polygon points="188,34 198,21 196,31 212,34 196,37 198,47" fill="#FDE047" />
        </g>
      )}
    </svg>
  );
}

interface ModeBannerArtworkProps {
  modeId: PlayModeId;
  className?: string;
}

/**
 * Illustrated 2.5D cartoon arcade world banners for Campaign Worlds and Survival Rush.
 */
export function ModeBannerArtwork({ modeId, className = 'w-full h-24' }: ModeBannerArtworkProps) {
  if (modeId === 'survival-rush') {
    return (
      <svg
        viewBox="0 0 360 110"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="srSky" x1="0" y1="0" x2="360" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#31102F" />
            <stop offset="52%" stopColor="#C2410C" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <rect width="360" height="110" fill="url(#srSky)" />
        <circle cx="285" cy="40" r="32" fill="#FDE68A" opacity="0.22" />
        <circle cx="285" cy="40" r="19" fill="#FEF3C7" opacity="0.72" />
        <path d="M0 84 Q90 56 180 78 T360 66 L360 110 L0 110 Z" fill="#7C2D12" opacity="0.82" />
        <path d="M0 95 Q130 74 250 92 T360 82 L360 110 L0 110 Z" fill="#29120A" />
        {/* Mixed Lion + Apple + Stopwatch arcade emblem */}
        <g transform="translate(238, 48)">
          <circle cx="18" cy="18" r="14" fill="#F59E0B" stroke="#451A03" strokeWidth="2.5" />
          <circle cx="14" cy="16" r="1.8" fill="#1E293B" />
          <circle cx="22" cy="16" r="1.8" fill="#1E293B" />
          <polygon points="16,20 20,20 18,23" fill="#78350F" />
        </g>
        <g transform="translate(278, 52)">
          <circle cx="16" cy="18" r="13" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2.2" />
          <ellipse cx="20" cy="6" rx="5" ry="3" transform="rotate(-25 20 6)" fill="#4ADE80" />
        </g>
        <g transform="translate(314, 46)">
          <circle cx="16" cy="20" r="12" fill="#0F172A" stroke="#FDBA74" strokeWidth="2.5" />
          <line x1="16" y1="20" x2="16" y2="13" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
          <line x1="16" y1="20" x2="21" y2="20" stroke="#FDBA74" strokeWidth="2" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (modeId === 'endless-marathon') {
    return (
      <svg
        viewBox="0 0 360 110"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="emSky" x1="0" y1="0" x2="360" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#090D24" />
            <stop offset="55%" stopColor="#312E81" />
            <stop offset="100%" stopColor="#7E22CE" />
          </linearGradient>
        </defs>
        <rect width="360" height="110" fill="url(#emSky)" />
        <circle cx="72" cy="34" r="28" fill="#C4B5FD" opacity="0.2" />
        <circle cx="72" cy="34" r="15" fill="#EDE9FE" opacity="0.72" />
        <circle cx="140" cy="22" r="1.5" fill="#FFFFFF" opacity="0.75" />
        <circle cx="210" cy="28" r="2" fill="#DDD6FE" opacity="0.8" />
        <circle cx="265" cy="18" r="1.5" fill="#FFFFFF" opacity="0.7" />
        {/* Twilight Coliseum silhouette arches */}
        <path d="M0 78 L360 78 L360 110 L0 110 Z" fill="#1E1B4B" opacity="0.85" />
        {[40, 100, 160, 220, 280].map((ax) => (
          <rect
            key={ax}
            x={ax}
            y="82"
            width="28"
            height="28"
            rx="14"
            fill="#0F172A"
            stroke="#8B5CF6"
            strokeWidth="1.5"
            opacity="0.85"
          />
        ))}
        {/* Mixed Wolf, Strawberry & Infinity Shield emblems */}
        <g transform="translate(242, 46)">
          <circle cx="16" cy="18" r="13" fill="#64748B" stroke="#0F172A" strokeWidth="2.5" />
          <polygon points="8,10 12,2 16,10" fill="#94A3B8" />
          <polygon points="16,10 20,2 24,10" fill="#94A3B8" />
          <circle cx="12" cy="17" r="1.8" fill="#FEF08A" />
          <circle cx="20" cy="17" r="1.8" fill="#FEF08A" />
        </g>
        <g transform="translate(282, 50)">
          <circle cx="14" cy="16" r="12" fill="#22C55E" stroke="#14532D" strokeWidth="2.2" />
          <circle cx="10" cy="15" r="1.8" fill="#0F172A" />
          <circle cx="18" cy="15" r="1.8" fill="#0F172A" />
        </g>
        <g transform="translate(314, 44)">
          <circle cx="16" cy="18" r="13" fill="#1E1B4B" stroke="#C4B5FD" strokeWidth="2.5" />
          <path
            d="M10 18 C10 14, 15 14, 16 18 C17 22, 22 22, 22 18 C22 14, 17 14, 16 18 C15 22, 10 22, 10 18 Z"
            stroke="#DDD6FE"
            strokeWidth="2"
          />
        </g>
      </svg>
    );
  }

  if (modeId === 'animal-kingdom') {
    return (
      <svg
        viewBox="0 0 360 110"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="akSky" x1="0" y1="0" x2="360" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#064E3B" />
            <stop offset="55%" stopColor="#0F766E" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>
        <rect width="360" height="110" fill="url(#akSky)" />
        {/* Radiant savannah/forest sun */}
        <circle cx="290" cy="34" r="28" fill="#FDE68A" opacity="0.22" />
        <circle cx="290" cy="34" r="16" fill="#FEF3C7" opacity="0.7" />
        {/* Layered hills & arctic peaks */}
        <path d="M0 82 Q70 50 150 74 T360 66 L360 110 L0 110 Z" fill="#115E59" opacity="0.75" />
        <path d="M0 94 Q110 68 220 88 T360 80 L360 110 L0 110 Z" fill="#064E3B" />
        {/* Pine trees & savannah acacia */}
        <polygon points="36,88 20,110 52,110" fill="#134E4A" />
        <polygon points="36,72 24,96 48,96" fill="#0F766E" />
        <rect x="255" y="64" width="5" height="32" fill="#78350F" />
        <ellipse cx="257" cy="62" rx="28" ry="8" fill="#15803D" />
        {/* Cartoon animal emblems: Lion & Eagle silhouettes */}
        <g transform="translate(278, 52)">
          <circle cx="20" cy="20" r="18" fill="#D97706" stroke="#451A03" strokeWidth="2.5" />
          <circle cx="20" cy="20" r="12" fill="#FBBF24" />
          <circle cx="15" cy="18" r="2" fill="#1E293B" />
          <circle cx="25" cy="18" r="2" fill="#1E293B" />
          <polygon points="17,22 23,22 20,25" fill="#78350F" />
        </g>
        <g transform="translate(205, 18)">
          <path d="M2 16 Q16 2 28 14 Q40 2 54 16 Q40 16 28 22 Q16 16 2 16 Z" fill="#FEF3C7" opacity="0.88" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 360 110"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fvSky" x1="0" y1="0" x2="360" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0369A1" />
          <stop offset="55%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#22C55E" />
        </linearGradient>
      </defs>
      <rect width="360" height="110" fill="url(#fvSky)" />
      {/* Bright orchard sun & fluffy cloud */}
      <circle cx="295" cy="30" r="26" fill="#FDE047" opacity="0.26" />
      <circle cx="295" cy="30" r="15" fill="#FEF08A" opacity="0.85" />
      <ellipse cx="195" cy="26" rx="28" ry="10" fill="#FFFFFF" opacity="0.22" />
      <ellipse cx="215" cy="22" rx="18" ry="8" fill="#FFFFFF" opacity="0.22" />
      {/* Rolling orchard & farm terraces */}
      <path d="M0 80 Q95 52 195 76 T360 66 L360 110 L0 110 Z" fill="#15803D" opacity="0.82" />
      <path d="M0 94 Q120 72 245 90 T360 82 L360 110 L0 110 Z" fill="#14532D" />
      {/* Cartoon Apple, Watermelon & Carrot emblems */}
      <g transform="translate(268, 48)">
        <circle cx="18" cy="22" r="15" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2.5" />
        <ellipse cx="23" cy="8" rx="6" ry="3.5" transform="rotate(-25 23 8)" fill="#4ADE80" />
        <circle cx="13" cy="20" r="2" fill="#0F172A" />
        <circle cx="22" cy="20" r="2" fill="#0F172A" />
        <path d="M14 26 Q18 29 22 26" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g transform="translate(308, 56)">
        <polygon points="10,4 22,4 16,32" fill="#F97316" stroke="#7C2D12" strokeWidth="2" />
        <path d="M10 4 Q16 -4 22 4" stroke="#22C55E" strokeWidth="3.5" strokeLinecap="round" />
      </g>
      <g transform="translate(226, 60)">
        <circle cx="14" cy="14" r="12" fill="#FACC15" stroke="#854D0E" strokeWidth="2" />
        <circle cx="10" cy="12" r="1.8" fill="#0F172A" />
        <circle cx="18" cy="12" r="1.8" fill="#0F172A" />
      </g>
    </svg>
  );
}
