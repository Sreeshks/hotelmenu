"use client";

import React from "react";
import { Clock, Plus, Trash2 } from "lucide-react";
import { TimeSlot } from "@/types";

interface TimeSlotsEditorProps {
  value: TimeSlot[];
  onChange: (slots: TimeSlot[]) => void;
  /** Quick-add buttons, e.g. Breakfast 08:00–11:00 */
  presets?: { label: string; slot: TimeSlot }[];
  emptyHint?: string;
}

/** "HH:MM" (24h) → "8:00 AM"; "00:00"/"24:00" → "12:00 AM (midnight)" */
export function formatSlotTime(t: string): string {
  if (t === "24:00" || t === "00:00") return "12:00 AM";
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function describeSlots(slots: TimeSlot[]): string {
  return slots.map((s) => `${formatSlotTime(s.start)} – ${formatSlotTime(s.end)}`).join(", ");
}

const inputCls =
  "px-3 py-2 bg-stone-50/60 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-700 dark:focus:ring-emerald-500 text-stone-900 dark:text-stone-100";

export function TimeSlotsEditor({ value, onChange, presets = [], emptyHint }: TimeSlotsEditorProps) {
  const update = (idx: number, patch: Partial<TimeSlot>) =>
    onChange(value.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  const remove = (idx: number) => onChange(value.filter((_, i) => i !== idx));
  const add = (slot: TimeSlot) => onChange([...value, slot]);

  return (
    <div className="space-y-2.5">
      {value.length === 0 && emptyHint && (
        <p className="text-xs text-stone-500 dark:text-stone-400 italic">{emptyHint}</p>
      )}

      {value.map((slot, idx) => {
        const overnight = slot.end !== "00:00" && slot.end !== "24:00" && slot.end <= slot.start;
        return (
          <div key={idx} className="flex flex-wrap items-center gap-2">
            <Clock className="w-4 h-4 text-gold-600 shrink-0" />
            <input
              type="time"
              value={slot.start}
              onChange={(e) => update(idx, { start: e.target.value })}
              className={inputCls}
              aria-label={`Slot ${idx + 1} start time`}
              required
            />
            <span className="text-xs text-stone-500">to</span>
            <input
              type="time"
              value={slot.end === "24:00" ? "00:00" : slot.end}
              onChange={(e) => update(idx, { end: e.target.value })}
              className={inputCls}
              aria-label={`Slot ${idx + 1} end time`}
              required
            />
            {overnight && (
              <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                ends next day
              </span>
            )}
            <button
              type="button"
              onClick={() => remove(idx)}
              className="p-2 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
              aria-label={`Remove slot ${idx + 1}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <button
          type="button"
          onClick={() => add({ start: "08:00", end: "11:00" })}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-brand-900 text-white hover:bg-brand-800 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Add time slot
        </button>
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => add(p.slot)}
            className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-white dark:bg-stone-800 hover:bg-gold-50 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 transition-colors"
          >
            + {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
