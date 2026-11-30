import React from "react";
import { BrainCircuit, CloudRain, CloudLightning, Waves, Thermometer, ShieldCheck, Lightbulb } from "lucide-react";

const TONE = {
  Low: { bar: "bg-emerald-400", text: "text-emerald-300" },
  Moderate: { bar: "bg-amber-400", text: "text-amber-300" },
  High: { bar: "bg-rose-500", text: "text-rose-300" },
};

function RiskRow({ icon: Icon, label, pct, level }) {
  const tone = TONE[level];
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="flex items-center gap-1.5 font-bold text-slate-200">
          <Icon className="w-3.5 h-3.5 text-sky-300" /> {label}
        </span>
        <span className={`font-black ${tone.text}`}>{pct}% · {level}</span>
      </div>
      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div className={`h-full rounded-full ${tone.bar} transition-all duration-700`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function AIPredictionCard({ data }) {
  const { prediction: p, recommendations, tempUnit, feelsLike } = data;
  const confTone = p.confidenceScore >= 75 ? "text-emerald-300" : p.confidenceScore >= 60 ? "text-amber-300" : "text-rose-300";

  return (
    <div className="glass-card rounded-3xl p-4 select-none">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-4 h-4 text-sky-300" />
          <h3 className="text-sm font-black text-white tracking-tight">AI Predictive Analytics</h3>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-slate-300">Next 24 h</span>
      </div>

      <div className="space-y-3">
        <RiskRow icon={CloudRain} label="Rain Prediction" pct={p.rainProbability} level={p.rainLevel} />
        <RiskRow icon={CloudLightning} label="Storm Prediction" pct={p.stormProbability} level={p.stormLevel} />
        <RiskRow icon={Waves} label="Flood Risk" pct={p.floodRisk} level={p.floodLevel} />
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-bold text-slate-200">
            <Thermometer className="w-3.5 h-3.5 text-amber-300" /> Heat Index Prediction
          </span>
          <span className="font-black text-amber-300">{feelsLike}{tempUnit} · {data.heatCheck.level}</span>
        </div>
      </div>

      {/* Confidence indicator */}
      <div className="mt-4 p-3 rounded-2xl bg-black/25 border border-white/10">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="flex items-center gap-1.5 font-bold text-slate-200">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-300" /> Confidence Score
          </span>
          <span className={`font-black ${confTone}`}>{p.confidenceScore}% · {p.confidenceLabel}</span>
        </div>
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div className="h-full rounded-full bg-sky-400 transition-all duration-700" style={{ width: `${p.confidenceScore}%` }} />
        </div>
        <p className="text-[10px] text-slate-400 mt-1.5 leading-snug">Basis: {p.basis}.</p>
      </div>

      {/* Recommendations */}
      <div className="mt-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200 mb-1.5">
          <Lightbulb className="w-3.5 h-3.5 text-amber-300" /> AI Recommendations
        </div>
        <div className="flex flex-wrap gap-1.5">
          {recommendations.map((r) => (
            <span key={r} className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-slate-100">
              {r}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
