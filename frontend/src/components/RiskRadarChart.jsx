import { useMemo } from "react";

/**
 * Interactive SVG Multi-Dimensional Risk Radar Chart.
 * Renders baseline dimensions and (when simulating fixes) an overlay polygon.
 */
const RiskRadarChart = ({ dimensions = [], baselineDimensions = null }) => {
  const size = 320;
  const center = size / 2;
  const maxRadius = 108;

  const items = useMemo(() => {
    if (!dimensions || dimensions.length === 0) return [];
    // Ensure at least 3 axes for a valid polygon
    if (dimensions.length < 3) {
      return [
        ...dimensions,
        { label: "Transparency", score: 35 },
        { label: "Consumer Flexibility", score: 45 },
      ].slice(0, 4);
    }
    return dimensions;
  }, [dimensions]);

  const pointsFor = (dims) => {
    const count = dims.length;
    return dims
      .map((d, idx) => {
        const angle = -Math.PI / 2 + (idx / count) * 2 * Math.PI;
        const r = ((d.score || 0) / 100) * maxRadius;
        const x = center + r * Math.cos(angle);
        const y = center + r * Math.sin(angle);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  };

  if (items.length === 0) return null;

  const count = items.length;
  const rings = [25, 50, 75, 100];

  const baselineAligned =
    baselineDimensions && baselineDimensions.length === count
      ? baselineDimensions
      : null;

  return (
    <div className="glass-panel rounded-3xl p-5 sm:p-6 flex flex-col items-center justify-between">
      <div className="w-full flex items-center justify-between mb-2">
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base tracking-tight">
            MCISF Risk Radar
          </h3>
          <p className="text-slate-400 text-[11px]">
            Multi-dimensional vulnerability footprint
          </p>
        </div>
        {baselineAligned && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            Mitigated Overlay
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[300px] h-auto select-none overflow-visible"
      >
        <defs>
          <radialGradient id="radarAmberFill" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0.22" />
          </radialGradient>
          <radialGradient id="radarEmeraldFill" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#059669" stopOpacity="0.18" />
          </radialGradient>
        </defs>

        {/* Concentric grid polygons */}
        {rings.map((ring) => {
          const r = (ring / 100) * maxRadius;
          const ringPts = items
            .map((_, idx) => {
              const angle = -Math.PI / 2 + (idx / count) * 2 * Math.PI;
              return `${(center + r * Math.cos(angle)).toFixed(1)},${(center + r * Math.sin(angle)).toFixed(1)}`;
            })
            .join(" ");
          return (
            <polygon
              key={ring}
              points={ringPts}
              fill="none"
              stroke="#334155"
              strokeWidth="1"
              strokeDasharray={ring === 100 ? "none" : "3,3"}
              opacity={ring === 100 ? 0.7 : 0.45}
            />
          );
        })}

        {/* Axis spokes & labels */}
        {items.map((d, idx) => {
          const angle = -Math.PI / 2 + (idx / count) * 2 * Math.PI;
          const x2 = center + maxRadius * Math.cos(angle);
          const y2 = center + maxRadius * Math.sin(angle);
          const lx = center + (maxRadius + 24) * Math.cos(angle);
          const ly = center + (maxRadius + 24) * Math.sin(angle);
          const shortLabel = d.label.replace(" Risk", "");

          return (
            <g key={d.label}>
              <line
                x1={center}
                y1={center}
                x2={x2}
                y2={y2}
                stroke="#334155"
                strokeWidth="1"
                opacity="0.55"
              />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#cbd5e1"
                fontSize="10"
                fontWeight="700"
              >
                {shortLabel}
              </text>
              <text
                x={lx}
                y={ly + 11}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#fbbf24"
                fontSize="9"
                fontWeight="800"
              >
                {d.score}
              </text>
            </g>
          );
        })}

        {/* Baseline polygon when comparing mitigated simulation */}
        {baselineAligned && (
          <polygon
            points={pointsFor(baselineAligned)}
            fill="none"
            stroke="#f87171"
            strokeWidth="1.5"
            strokeDasharray="4,3"
            opacity="0.7"
          />
        )}

        {/* Active Risk Polygon */}
        <polygon
          points={pointsFor(items)}
          fill={baselineAligned ? "url(#radarEmeraldFill)" : "url(#radarAmberFill)"}
          stroke={baselineAligned ? "#34d399" : "#f59e0b"}
          strokeWidth="2.2"
          className="transition-all duration-500"
        />

        {/* Vertex Dots */}
        {items.map((d, idx) => {
          const angle = -Math.PI / 2 + (idx / count) * 2 * Math.PI;
          const r = ((d.score || 0) / 100) * maxRadius;
          const x = center + r * Math.cos(angle);
          const y = center + r * Math.sin(angle);
          return (
            <circle
              key={`pt-${d.label}`}
              cx={x}
              cy={y}
              r="4"
              fill={baselineAligned ? "#34d399" : "#fbbf24"}
              stroke="#0f172a"
              strokeWidth="1.5"
            />
          );
        })}
      </svg>

      <div className="w-full flex items-center justify-center gap-4 text-[11px] text-slate-400 pt-2 border-t border-slate-800/60">
        <span className="flex items-center gap-1.5">
          <span className={`w-2.5 h-2.5 rounded-full ${baselineAligned ? "bg-emerald-400" : "bg-amber-400"}`} />
          {baselineAligned ? "Simulated Risk" : "Current Exposure"}
        </span>
        {baselineAligned && (
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-rose-400" />
            Original Baseline
          </span>
        )}
      </div>
    </div>
  );
};

export default RiskRadarChart;
