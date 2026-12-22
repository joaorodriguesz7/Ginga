import type { PeladaFormat } from "@ginga/contracts";

// O sexto jogador de linha entra pelo meio. O goleiro permanece na pequena área.
const positions = {
  "5+1": [[42, 112], [106, 62], [106, 162], [187, 112], [247, 64], [247, 160], [188, 112]],
  "6+1": [[42, 112], [102, 62], [102, 162], [169, 112], [211, 48], [211, 176], [269, 112]],
} as const;

export function MatchFormatPreview({ format }: { format: PeladaFormat }) {
  return (
    <div className="ginga-formation" aria-hidden="true">
      <svg viewBox="0 0 336 224" fill="none">
        <g stroke="currentColor" opacity=".62" strokeWidth="1.25">
          <path d="M14 14H322V210H14ZM168 14V210M14 55H66V169H14M322 55H270V169H322M14 88H32V136H14M322 88H304V136H322" />
          <circle cx="168" cy="112" r="29" />
          <path d="M66 92Q85 112 66 132M270 92Q251 112 270 132M14 24Q24 24 24 14M312 14Q312 24 322 24M322 200Q312 200 312 210M14 200Q24 200 24 210" />
        </g>
        {positions[format].map(([x, y], index) => (
          <g
            className="ginga-player"
            key={index}
            style={{
              transform: `translate(${x}px, ${y}px)`,
              opacity: format === "5+1" && index === 6 ? 0 : 1,
            }}
          >
            <circle r="14" fill={index === 0 ? "#F6CE4B" : "#F4F1E8"} />
            <text textAnchor="middle" y="4.3" fontSize="12" fontWeight="700" fill="#121412">
              {index + 1}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
