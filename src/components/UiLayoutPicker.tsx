import { Check, Layers } from "lucide-react";
import { UI_LAYOUT_OPTIONS, type UiLayoutId } from "../lib/uiLayout";

interface UiLayoutPickerProps {
  value: UiLayoutId;
  onChange: (next: UiLayoutId) => void;
}

function MiniWireframe({ layout, active }: { layout: UiLayoutId; active: boolean }) {
  const accent = active ? "bg-cyan-400" : "bg-sky-400/70";
  const bar = "bg-slate-400/35";

  if (layout === "classic") {
    return (
      <div className="flex h-14 w-full flex-col justify-between rounded-xl border border-white/15 bg-gradient-to-br from-cyan-500/10 via-slate-900/50 to-indigo-500/10 p-2">
        <div className="flex items-center justify-between">
          <span className={`h-2 w-10 rounded-full ${accent}`} />
          <span className="h-2 w-5 rounded-full bg-white/20" />
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <div className="h-5 rounded-lg border border-white/15 bg-white/10" />
          <div className="h-5 rounded-lg border border-white/15 bg-white/10" />
          <div className="h-5 rounded-lg border border-white/15 bg-white/10" />
        </div>
      </div>
    );
  }

  if (layout === "vault-pro") {
    return (
      <div className="flex h-14 w-full flex-col justify-between rounded-xl border border-slate-600/40 bg-slate-900/80 p-2">
        <div className="h-3 w-full rounded-md bg-slate-800/90 border border-slate-700/60" />
        <div className="grid grid-cols-2 gap-1.5">
          <span className={`h-4 rounded-md ${accent}`} />
          <span className="h-4 rounded-md border border-slate-600/60 bg-slate-800/80" />
        </div>
      </div>
    );
  }

  if (layout === "touch-bento") {
    return (
      <div className="grid h-14 w-full grid-cols-2 gap-1.5 rounded-xl border border-slate-600/40 bg-slate-900/75 p-1.5">
        <div className="flex flex-col justify-between rounded-lg border border-cyan-400/35 bg-cyan-500/15 p-1.5">
          <span className={`h-2 w-2 rounded-md ${accent}`} />
          <span className={`h-2 w-10 rounded-full ${accent}`} />
        </div>
        <div className="grid grid-rows-2 gap-1">
          <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className={`h-1.5 w-7 rounded-full ${bar}`} />
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-1.5">
            <span className="h-2 w-2 rounded-full bg-violet-400" />
            <span className={`h-1.5 w-7 rounded-full ${bar}`} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-14 w-full flex-col justify-between rounded-xl border border-white/15 bg-gradient-to-b from-slate-800/80 to-slate-950/90 p-2">
      <div className="h-3 w-full rounded-xl border border-white/15 bg-white/10" />
      <div className="grid grid-cols-2 gap-1.5">
        <span className={`h-3.5 rounded-full ${accent}`} />
        <span className="h-3.5 rounded-full border border-white/15 bg-white/10" />
      </div>
    </div>
  );
}

export function UiLayoutPicker({ value, onChange }: UiLayoutPickerProps) {
  return (
    <div className="space-y-3">
      <div>
        <h3 className="flex items-center gap-2 text-xs font-bold">
          <Layers className="h-4 w-4" style={{ color: "var(--accent)" }} />
          Interfaz de CipherGenX (Synced with CipherOne v1.6.0)
        </h3>
        <p className="mt-0.5 text-[11px] text-slate-400">
          Elige entre Base Original (intacta), Bitwarden Pro, Touch Pro Bento XL (botones grandes) o
          Neo Studio sin perder tus temas.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {UI_LAYOUT_OPTIONS.map((opt) => {
          const selected = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`flex flex-col gap-2 rounded-2xl border p-3 text-left transition active:scale-[0.985] ${
                selected
                  ? "border-cyan-400 bg-cyan-500/15 shadow-[0_0_16px_rgba(6,182,212,0.2)]"
                  : "cyber-elevated hover:border-cyan-400/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">{opt.name}</span>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="rounded-full border border-current/20 px-1.5 py-0.5 font-mono text-[9px] font-bold opacity-80">
                    {opt.badge}
                  </span>
                  {selected && (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>
              </div>

              <MiniWireframe layout={opt.id} active={selected} />

              <p className="text-[10px] leading-snug text-slate-400">{opt.description}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
