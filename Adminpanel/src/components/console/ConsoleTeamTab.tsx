"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crown, Loader2, Pencil, Plus, Trash2, UserCog, X } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/common/Toast";
import { consoleTeamService, PLATFORM_PERMISSION_LABELS, ROLE_PRESETS } from "@/services/platform";
import { Admin } from "@/types";

type Draft = { id?: number; name: string; email: string; password: string; role: "sales" | "technical"; permissions: string[]; is_active: boolean };

const inputCls =
  "w-full px-3 py-2 bg-black border border-stone-800 rounded-xl text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/50";

function errMsg(err: unknown, fallback: string) {
  const d = (err as { response?: { data?: { message?: string } } })?.response?.data;
  return d?.message || fallback;
}

export function ConsoleTeamTab() {
  const { admin: me } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const { data: users = [], isLoading } = useQuery({ queryKey: ["platform-team"], queryFn: consoleTeamService.list });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const setRole = (role: Draft["role"]) => draft && setDraft({ ...draft, role, permissions: [...ROLE_PRESETS[role]] });
  const toggle = (p: string) =>
    draft && setDraft({ ...draft, permissions: draft.permissions.includes(p) ? draft.permissions.filter((x) => x !== p) : [...draft.permissions, p] });

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      if (draft.id) {
        await consoleTeamService.update(draft.id, {
          name: draft.name,
          role: draft.role,
          permissions: draft.permissions,
          is_active: draft.is_active,
          ...(draft.password ? { password: draft.password } : {}),
        });
      } else {
        await consoleTeamService.create({ name: draft.name, email: draft.email, password: draft.password, role: draft.role, permissions: draft.permissions });
      }
      addToast({ type: "success", title: "Saved", message: `${draft.name} can log in at /console.` });
      setDraft(null);
      queryClient.invalidateQueries({ queryKey: ["platform-team"] });
    } catch (err) {
      addToast({ type: "error", title: "Could not save", message: errMsg(err, "Check the details.") });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (u: Admin) => {
    if (!window.confirm(`Remove ${u.name}'s console login?`)) return;
    try {
      await consoleTeamService.remove(u.id);
      queryClient.invalidateQueries({ queryKey: ["platform-team"] });
    } catch (err) {
      addToast({ type: "error", title: "Could not remove", message: errMsg(err, "Try again.") });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-stone-400">People from your company who use this console.</p>
        <button
          onClick={() => setDraft({ name: "", email: "", password: "", role: "sales", permissions: [...ROLE_PRESETS.sales], is_active: true })}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold shrink-0"
        >
          <Plus className="w-4 h-4" /> Add user
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-stone-400">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading…
        </div>
      ) : (
        <ul className="space-y-2">
          {users.map((u) => {
            const isMain = u.role === "super_admin";
            return (
              <li key={u.id} className="rounded-2xl border border-stone-800 bg-stone-900/60 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isMain ? "bg-amber-500/15 text-amber-300" : "bg-stone-800 text-stone-300"}`}>
                    {isMain ? <Crown className="w-5 h-5" /> : <UserCog className="w-5 h-5" />}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-stone-100 truncate">
                      {u.name} <span className="text-[11px] text-stone-500 capitalize">· {isMain ? "main admin" : u.role}</span>
                      {!u.is_active && <span className="ml-2 text-[11px] text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded-md">Disabled</span>}
                    </p>
                    <p className="text-xs text-stone-500 truncate">{u.email}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 sm:max-w-sm">
                  {(isMain ? ["Everything"] : (u.platform_permissions || []).map((p) => PLATFORM_PERMISSION_LABELS[p]?.label || p)).map((t) => (
                    <span key={t} className="text-[11px] px-2 py-0.5 rounded-md bg-stone-800 text-stone-300">
                      {t}
                    </span>
                  ))}
                </div>
                {!isMain && (
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={() =>
                        setDraft({ id: u.id, name: u.name, email: u.email, password: "", role: u.role === "technical" ? "technical" : "sales", permissions: u.platform_permissions || [], is_active: u.is_active })
                      }
                      className="p-2 rounded-lg hover:bg-stone-800 text-stone-400"
                      aria-label={`Edit ${u.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {u.id !== me?.id && (
                      <button onClick={() => remove(u)} className="p-2 rounded-lg hover:bg-rose-950 text-stone-500 hover:text-rose-300" aria-label={`Remove ${u.name}`}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {draft && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" onClick={() => setDraft(null)}>
          <div className="w-full sm:max-w-md bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-3xl p-6 space-y-4 max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Console user">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-stone-100">{draft.id ? "Edit console user" : "Add console user"}</h2>
              <button onClick={() => setDraft(null)} className="p-2 rounded-lg hover:bg-stone-800" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="block text-xs font-semibold text-stone-300">Name</span>
              <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={inputCls} />
            </label>
            <label className="block space-y-1">
              <span className="block text-xs font-semibold text-stone-300">Email (login)</span>
              <input type="email" disabled={!!draft.id} value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} className={inputCls} />
            </label>
            <label className="block space-y-1">
              <span className="block text-xs font-semibold text-stone-300">{draft.id ? "New password (optional)" : "Password (min 6)"}</span>
              <input type="text" autoComplete="new-password" value={draft.password} onChange={(e) => setDraft({ ...draft, password: e.target.value })} className={inputCls} />
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              {(["sales", "technical"] as const).map((r) => (
                <button key={r} onClick={() => setRole(r)} className={`px-3 py-2 rounded-xl border capitalize ${draft.role === r ? "bg-emerald-500 text-black border-emerald-500" : "border-stone-700 text-stone-300"}`}>
                  {r} person
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-stone-300">Rights</p>
              {Object.entries(PLATFORM_PERMISSION_LABELS).map(([p, { label, hint }]) => (
                <label key={p} className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer ${draft.permissions.includes(p) ? "border-emerald-600 bg-emerald-950/30" : "border-stone-800"}`}>
                  <input type="checkbox" checked={draft.permissions.includes(p)} onChange={() => toggle(p)} className="mt-0.5 accent-emerald-500" />
                  <span>
                    <span className="block text-sm text-stone-100">{label}</span>
                    <span className="block text-[11px] text-stone-500">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
            {draft.id && (
              <label className="flex items-center gap-2 text-sm text-stone-300">
                <input type="checkbox" checked={draft.is_active} onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })} className="accent-emerald-500" />
                Login enabled
              </label>
            )}
            <button
              onClick={save}
              disabled={saving || !draft.name || (!draft.id && (!draft.email.includes("@") || draft.password.length < 6))}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
