"use client";

import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlarmClock, Loader2, Save } from "lucide-react";
import { settingsApiService } from "@/services/settings";
import { useToast } from "@/components/common/Toast";
import { TimeSlotsEditor, describeSlots } from "@/components/common/TimeSlotsEditor";
import { TimeSlot } from "@/types";

/**
 * Restaurant opening hours. When enabled, the customer menu marks every dish
 * unavailable outside these hours, and dishes with their own serving timings
 * switch on/off by those windows — no manual toggling needed.
 */
export function OpeningHoursCard() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useQuery({
    queryKey: ["restaurant-settings-schedule"],
    queryFn: () => settingsApiService.getSettings(),
  });

  const [enabled, setEnabled] = useState(false);
  const [hours, setHours] = useState<TimeSlot[]>([]);
  const [timezone, setTimezone] = useState("Asia/Muscat");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setEnabled(Boolean(settings.auto_schedule_enabled));
    setHours(settings.opening_hours?.length ? settings.opening_hours : [{ start: "08:00", end: "00:00" }]);
    setTimezone(settings.timezone || "Asia/Muscat");
  }, [settings]);

  const handleSave = async () => {
    if (enabled && hours.length === 0) {
      addToast({ type: "error", title: "Add opening hours", message: "Add at least one time slot or turn automatic hours off." });
      return;
    }
    setIsSaving(true);
    try {
      await settingsApiService.updateSettings({
        auto_schedule_enabled: enabled,
        opening_hours: hours,
        timezone: timezone.trim() || "Asia/Muscat",
      });
      queryClient.invalidateQueries({ queryKey: ["restaurant-settings-schedule"] });
      addToast({
        type: "success",
        title: "Opening Hours Saved",
        message: enabled
          ? `Menu opens automatically: ${describeSlots(hours)}`
          : "Automatic opening hours turned off. Dishes follow only the manual stock switch.",
      });
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string; message?: string } } })?.response?.data;
      addToast({
        type: "error",
        title: "Save Failed",
        message: detail?.detail || detail?.message || "Could not save opening hours.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#121815] rounded-3xl border border-stone-200/80 dark:border-stone-800/80 p-6 shadow-sm space-y-4 transition-colors">
      <div className="flex items-start justify-between gap-4 pb-2 border-b border-stone-100 dark:border-stone-800/60">
        <div>
          <h2 className="font-serif text-base font-bold text-brand-950 dark:text-stone-100 flex items-center gap-2">
            <AlarmClock className="w-4 h-4 text-gold-500" />
            Automatic Opening Hours
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-xl">
            Outside these hours every dish shows as unavailable on the customer menu, and turns back on when you open.
            Dishes with their own serving timings (set on the dish) only show inside those windows.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
          <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">{enabled ? "On" : "Off"}</span>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="w-5 h-5 accent-emerald-600"
            aria-label="Enable automatic opening hours"
          />
        </label>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-stone-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading…
        </div>
      ) : (
        <div className={`space-y-4 ${enabled ? "" : "opacity-60"}`}>
          <div>
            <p className="text-xs font-semibold text-stone-700 dark:text-stone-300 tracking-wide uppercase mb-2">
              Opening hours (every day)
            </p>
            <TimeSlotsEditor
              value={hours}
              onChange={setHours}
              emptyHint="No opening hours — add a slot."
              presets={[{ label: "8 AM – 12 AM", slot: { start: "08:00", end: "00:00" } }]}
            />
          </div>

          <div className="max-w-xs">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 tracking-wide uppercase mb-1.5">
              Time zone
            </label>
            <input
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="Asia/Muscat"
              className="w-full px-4 py-2.5 bg-stone-50/60 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-700 text-stone-900 dark:text-stone-100"
            />
            <p className="text-[11px] text-stone-500 mt-1">Oman is Asia/Muscat.</p>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving || isLoading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-900 hover:bg-brand-800 text-white text-sm font-semibold disabled:opacity-50 transition-colors"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Opening Hours
        </button>
      </div>
    </div>
  );
}
