export const riskBadgeClasses = (level) => {
  const l = (level || "").toLowerCase();
  if (l === "high") return "bg-rose-500/15 text-rose-400 border-rose-500/30";
  if (l === "medium") return "bg-amber-500/15 text-amber-400 border-amber-500/30";
  if (l === "low") return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
  return "bg-slate-700/40 text-slate-400 border-slate-700";
};

export const riskDotColor = (level) => {
  const l = (level || "").toLowerCase();
  if (l === "high") return "bg-rose-400";
  if (l === "medium") return "bg-amber-400";
  if (l === "low") return "bg-emerald-400";
  return "bg-slate-500";
};

export const scoreBarColor = (score) => {
  if (score >= 65) return "bg-rose-500";
  if (score >= 40) return "bg-amber-500";
  return "bg-emerald-500";
};

export const scoreTextColor = (score) => {
  if (score >= 65) return "text-rose-400";
  if (score >= 40) return "text-amber-400";
  return "text-emerald-400";
};
