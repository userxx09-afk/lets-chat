import type { Persona } from "@/lib/personas";

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const c = (v: number) => Math.max(0, Math.min(255, v + amt));
  const r = c(n >> 16), g = c((n >> 8) & 0xff), b = c(n & 0xff);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/** Illustrated placeholder portrait with a clean, consistent studio background.
 *  If the persona has a `photo`, the real image is shown instead. */
export default function Portrait({ persona, size = "100%" }: { persona: Persona; size?: string | number }) {
  if (persona.photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={persona.photo} alt={persona.name} style={{ width: size, aspectRatio: "5 / 6", objectFit: "cover", display: "block" }} />;
  }
  const { skin, hair, hairStyle, shirt, glasses, beard, gray } = persona.look;
  const skinDark = shade(skin, -28);
  const hairDark = shade(hair, -25);
  const id = `bg-${persona.id}`;

  return (
    <svg viewBox="0 0 200 240" style={{ width: size, display: "block" }} role="img" aria-label={`Portrait of ${persona.name}`}>
      <defs>
        <radialGradient id={id} cx="50%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#f6f7f9" />
          <stop offset="100%" stopColor="#dde3ea" />
        </radialGradient>
      </defs>
      <rect width="200" height="240" fill={`url(#${id})`} />

      {/* hair behind head */}
      {hairStyle === "long" && <path d="M52 100 Q50 40 100 38 Q150 40 148 100 L152 200 L48 200 Z" fill={hair} />}
      {hairStyle === "braids" && (
        <>
          <path d="M56 100 Q54 44 100 40 Q146 44 144 100 L140 150 L60 150 Z" fill={hair} />
          <rect x="54" y="120" width="12" height="80" rx="6" fill={hairDark} />
          <rect x="134" y="120" width="12" height="80" rx="6" fill={hairDark} />
        </>
      )}
      {hairStyle === "curly" && (
        <g fill={hair}>
          {[[62, 70], [78, 52], [100, 46], [122, 52], [138, 70], [146, 92], [54, 92], [58, 118], [142, 118]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="20" />
          ))}
        </g>
      )}
      {hairStyle === "headscarf" && <path d="M48 112 Q46 42 100 36 Q154 42 152 112 L160 200 L40 200 Z" fill={shade(shirt, 30)} />}

      {/* shoulders and neck */}
      <path d="M22 240 Q26 180 100 172 Q174 180 178 240 Z" fill={shirt} />
      <path d="M84 140 L84 176 Q100 188 116 176 L116 140 Z" fill={skinDark} />

      {/* head */}
      <ellipse cx="100" cy="106" rx="40" ry="48" fill={skin} />
      <ellipse cx="60" cy="110" rx="6" ry="10" fill={skinDark} />
      <ellipse cx="140" cy="110" rx="6" ry="10" fill={skinDark} />

      {/* hair on top */}
      {hairStyle === "short" && <path d="M60 96 Q58 56 100 54 Q142 56 140 96 Q130 74 100 72 Q70 74 60 96 Z" fill={hair} />}
      {hairStyle === "wavy" && <path d="M58 104 Q52 52 100 50 Q150 52 142 104 Q136 80 118 76 Q104 86 88 76 Q66 80 58 104 Z" fill={hair} />}
      {hairStyle === "long" && <path d="M60 100 Q60 58 100 56 Q140 58 140 100 Q128 72 100 70 Q72 72 60 100 Z" fill={hair} />}
      {hairStyle === "braids" && <path d="M62 96 Q62 60 100 58 Q138 60 138 96 Q126 74 100 72 Q74 74 62 96 Z" fill={hair} />}
      {hairStyle === "bun" && (
        <>
          <circle cx="100" cy="50" r="16" fill={hair} />
          <path d="M60 98 Q60 58 100 56 Q140 58 140 98 Q128 74 100 72 Q72 74 60 98 Z" fill={hair} />
        </>
      )}
      {hairStyle === "bald" && <path d="M60 104 Q58 92 62 86 L66 104 Z M140 104 Q142 92 138 86 L134 104 Z" fill={hair} />}
      {hairStyle === "headscarf" && <path d="M56 108 Q54 50 100 46 Q146 50 144 108 Q138 74 100 70 Q62 74 56 108 Z" fill={shade(shirt, 30)} />}

      {/* face */}
      <path d="M78 94 Q86 89 93 93" stroke={hairStyle === "bald" || gray ? "#9ca3af" : hairDark} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M107 93 Q114 89 122 94" stroke={hairStyle === "bald" || gray ? "#9ca3af" : hairDark} strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="86" cy="106" rx="4" ry="4.5" fill="#1f2937" />
      <ellipse cx="114" cy="106" rx="4" ry="4.5" fill="#1f2937" />
      <circle cx="87.5" cy="104.5" r="1.3" fill="#fff" />
      <circle cx="115.5" cy="104.5" r="1.3" fill="#fff" />
      <path d="M100 110 Q96 122 101 124" stroke={skinDark} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {beard && <path d="M66 118 Q70 160 100 162 Q130 160 134 118 Q124 146 100 146 Q76 146 66 118 Z" fill={gray ? "#d1d5db" : hair} />}
      <path d="M88 133 Q100 142 112 133" stroke="#7f1d1d" strokeWidth="3" fill="none" strokeLinecap="round" />
      {gray && (
        <g stroke={skinDark} strokeWidth="1.4" fill="none" strokeLinecap="round">
          <path d="M74 112 Q72 116 75 119" />
          <path d="M126 112 Q128 116 125 119" />
          <path d="M90 80 Q100 77 110 80" />
        </g>
      )}
      {glasses && (
        <g stroke="#111827" strokeWidth="2.5" fill="rgba(255,255,255,0.15)">
          <circle cx="86" cy="106" r="11" />
          <circle cx="114" cy="106" r="11" />
          <path d="M97 106 L103 106" />
        </g>
      )}
    </svg>
  );
}
