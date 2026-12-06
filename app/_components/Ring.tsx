import type { TodayStatus } from "@/lib/streak";

/**
 * A streak ring (borrowed from the Rings look): it closes in the tab's colour
 * once today has an entry, with the streak in the centre. Dashed amber means
 * at risk, dashed red means the streak was reset. Open days show the track.
 */
export function Ring({
  value,
  status,
  color,
  size = 88,
  stroke = 8,
  caption = "days",
  label,
}: {
  value: number;
  status: TodayStatus;
  color: string;
  size?: number;
  stroke?: number;
  caption?: string;
  label: string;
}) {
  const radius = (size - stroke) / 2;
  const center = size / 2;
  const tone =
    status === "done" ? color : status === "at_risk" ? "var(--risk)" : status === "lost" ? "var(--lost)" : null;
  const dashed = status === "at_risk" || status === "lost";
  const dash = Math.max(3, stroke * 0.6);
  return (
    <div className={`ring ring-${status}`} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        {tone ? (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={tone}
            strokeWidth={stroke}
            strokeDasharray={dashed ? `${dash} ${dash * 0.9}` : undefined}
            strokeLinecap={dashed ? "butt" : "round"}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </svg>
      <span className="ring-center" aria-hidden="true">
        <span className="ring-value" style={{ fontSize: Math.round(size * 0.3) }}>
          {value}
        </span>
        {caption ? <span className="ring-caption">{caption}</span> : null}
      </span>
    </div>
  );
}
