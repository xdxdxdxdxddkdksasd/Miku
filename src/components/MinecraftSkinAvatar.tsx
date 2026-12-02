interface MinecraftSkinAvatarProps {
  callsign: string;
  sizeClass?: string;
  accent?: 'mint' | 'sakura' | 'amber' | 'sky';
}

const ACCENT_COLORS = {
  mint: { hair: '#39C5BB', hairShade: '#269B93', tie: '#EA74AE', headset: '#5CD6CD' },
  sakura: { hair: '#E367A3', hairShade: '#B9457F', tie: '#5CD6CD', headset: '#F29BC3' },
  amber: { hair: '#38B2A6', hairShade: '#247F76', tie: '#F59E0B', headset: '#7DE0D8' },
  sky: { hair: '#4EA5D9', hairShade: '#2F79A8', tie: '#EA74AE', headset: '#7CC8E0' },
};

export function MinecraftSkinAvatar({
  callsign,
  sizeClass = 'w-14 h-14',
  accent = 'mint',
}: MinecraftSkinAvatarProps) {
  const clean = (callsign.trim() || 'MIKU').toUpperCase();
  const hash = clean.split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 11), 37);

  const palette = ACCENT_COLORS[accent];
  const skinTones = ['#FDE3D2', '#F8D4BE', '#ECC1A6'];
  const skin = skinTones[hash % skinTones.length];
  const eyeColors = ['#1E8A84', '#B93E78', '#2563EB', '#2F4858'];
  const eye = eyeColors[(hash >> 2) % eyeColors.length];
  const fringeStyle = hash % 3;

  return (
    <svg
      viewBox="0 0 64 64"
      className={`${sizeClass} rounded-xl bg-[#EAF9F8] dark:bg-[#13252A] border border-[#BEE7E3] dark:border-[#2C4E54] p-1 shrink-0 shadow-sm`}
      aria-hidden="true"
    >
      {/* Miku Twin-tail / Headset Silhouette */}
      <rect x="4" y="18" width="6" height="32" rx="2" fill={palette.hairShade} />
      <rect x="54" y="18" width="6" height="32" rx="2" fill={palette.hairShade} />
      <rect x="3" y="20" width="5" height="6" rx="1.5" fill={palette.tie} />
      <rect x="56" y="20" width="5" height="6" rx="1.5" fill={palette.tie} />

      {/* Minecraft 8x8 Face Block (centered 40x40 at x=12, y=12) */}
      <rect x="12" y="12" width="40" height="40" rx="4" fill={skin} />

      {/* Top Hair Cap */}
      <rect x="12" y="12" width="40" height="12" rx="3" fill={palette.hair} />
      <rect x="12" y="20" width="6" height="10" fill={palette.hair} />
      <rect x="46" y="20" width="6" height="10" fill={palette.hair} />
      {fringeStyle === 0 && (
        <>
          <rect x="20" y="22" width="8" height="4" fill={palette.hairShade} />
          <rect x="34" y="22" width="8" height="4" fill={palette.hairShade} />
        </>
      )}
      {fringeStyle === 1 && (
        <rect x="22" y="21" width="18" height="5" fill={palette.hairShade} />
      )}
      {fringeStyle === 2 && (
        <>
          <rect x="18" y="21" width="10" height="5" fill={palette.hairShade} />
          <rect x="38" y="21" width="8" height="4" fill={palette.hair} />
        </>
      )}

      {/* Pixel Eyes */}
      <rect x="18" y="31" width="8" height="6" rx="1" fill="#FFFFFF" />
      <rect x="38" y="31" width="8" height="6" rx="1" fill="#FFFFFF" />
      <rect x="21" y="32" width="4" height="5" rx="0.5" fill={eye} />
      <rect x="39" y="32" width="4" height="5" rx="0.5" fill={eye} />

      {/* Soft Blush + Smile */}
      <rect x="16" y="39" width="5" height="3" rx="1" fill="#F4A5C7" opacity="0.7" />
      <rect x="43" y="39" width="5" height="3" rx="1" fill="#F4A5C7" opacity="0.7" />
      <rect x="28" y="42" width="8" height="3" rx="1" fill="#C97A7E" />

      {/* Vocaloid Headset Mic */}
      <rect x="9" y="27" width="4" height="12" rx="1.5" fill="#2A4045" />
      <rect x="51" y="27" width="4" height="12" rx="1.5" fill="#2A4045" />
      <rect x="10" y="37" width="10" height="2.5" rx="1" fill={palette.headset} />
    </svg>
  );
}
