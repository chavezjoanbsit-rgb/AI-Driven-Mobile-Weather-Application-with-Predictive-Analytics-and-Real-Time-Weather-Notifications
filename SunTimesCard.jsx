import React from "react";
import { Sunrise, Sunset } from "lucide-react";

export default function SunTimesCard({ data }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 select-none">
      <div className="glass-card rounded-2xl p-3">
        <div className="flex items-center gap-1.5 text-slate-400 mb-1">
          <Sunrise className="w-3.5 h-3.5 text-amber-300" />
          <span className="text-[10px] font-bold uppercase tracking-wider">Sunrise</span>
        </div>
        <div className="text-xl font-black text-white">{data.sunrise}</div>
      </div>
      <div className="glass-card rounded-2xl p-3">
        <div className="flex items-center gap-1.5 text-slate-400 mb-1">
          <Sunset className="w-3.5 h-3.5 text-orange-300" />
          <span className="text-[10px] font-bold uppercase tracking-wider">Sunset</span>
        </div>
        <div className="text-xl font-black text-white">{data.sunset}</div>
      </div>
    </div>
  );
}
