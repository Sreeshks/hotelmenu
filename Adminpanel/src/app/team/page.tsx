"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crown, KeyRound, Loader2, Pencil, Plus, Trash2, UserCog, X } from "lucide-react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/common/Toast";
import { teamService } from "@/services/team";
import { ALL_PERMISSIONS, PERMISSION_LABELS, Permission, isOwner } from "@/lib/permissions";
import { Admin } from "@/types";

type Draft = {
  id?: number;
  name: string;
  email: string;
  password: string;
  role: "owner" | "staff";
  permissions: Permission[];
  is_active: boolean;
};

const EMPTY: Draft = { name: "", email: "", password: "", role: "staff", permissions: ["dashboard", "menu"], is_active: true };

const inputCls =
  "w-full px-4 py-2.5 bg-stone-50/60 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-700 text-stone-900 dark:text-stone-100";

function errMsg(err: unknown, fallback: string) {
  const d = (err as { response?: { data?: { message?: string; detail?: unknown } } })?.response?.data;
  return (typeof d?.message === "string" && d.message) || (typeof d?.detail === "string" && d.detail) || fallback;
}

export default function TeamPage() {
  const { admin: me } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const { data: members = [], isLoading } = useQuery({ queryKey: ["team"], queryFn: teamService.list });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const openNew = () => setDraft({ ...EMPTY });
  const openEdit = (m: Admin) =>
    setDraft({
      id: m.id,
      name: m.name,
      email: m.email,
      password: "",
      role: isOwner(m) ? "owner" : "staff",
      permissions: (m.permissions || []) as Permission[],
      is_active: m.is_active,
    });

  const togglePerm = (p: Permission) =>
    setDraft((d) =>
      d ? { ...d, permissions: d.permissions.includes(p) ? d.permissions.filter((x) => x !== p) : [...d.permissions, p] } : d
    );

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      if (draft.id) {
        await teamService.update(draft.id, {
          name: draft.name,
          role: draft.role,
          permissions: draft.permissions,
          is_active: draft.is_active,
          ...(draft.password ? { password: draft.password } : {}),
        });
        addToast({ type: "success", title: "Saved", message: `${draft.name}'s access updated.` });
      } else {
        await teamService.create({
          name: draft.name,
          email: draft.email,
          password: draft.password,
          role: draft.role,
          permissions: draft.permissions,
        });
        addToast({
          type: "success",
          title: "Login created",
          message: `${draft.name} can now log in with ${draft.email}.`,
        });
      }
      setDraft(null);
      queryClient.invalidateQueries({ queryKey: ["team"] });
    } catch (err) {
      addToast({ type: "error", title: "Could not save", message: errMsg(err, "Please check the details.") });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (m: Admin) => {
    if (!window.confirm(`Remove ${m.name}'s login? They will be logged out.`)) return;
    try {
      await teamService.remove(m.id);
      queryClient.invalidateQueries({ queryKey: ["team"] });
      addToast({ type: "success", title: "Removed", message: `${m.name} no longer has access.` });
    } catch (err) {
      addToast({ type: "error", title: "Could not remove", message: errMsg(err, "Try again.") });
    }
  };

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-brand-950 dark:text-stone-100">Team Logins</h1>
          <p className="text-sm text-stone-500 mt-1">Give your staff their own login and choose what each person can manage.</p>
        </div>
        <button onClick={openNew} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-900 hover:bg-brand-800 text-white text-sm font-semibold shrink-0">
          <Plus className="w-4 h-4" /> Add login
        </button>
      </div>
      <div className="bg-white dark:bg-[#121815] rounded-3xl border border-stone-200/80 dark:border-stone-800/80 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-8 flex items-center gap-2 text-sm text-stone-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading team…
          </div>
        ) : (
          <ul className="divide-y divide-stone-100 dark:divide-stone-800">
            {members.map((m) => {
              const owner = isOwner(m);
              return (
                <li key={m.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${owner ? "bg-gold-100 text-gold-700" : "bg-stone-100 text-stone-600"}`}>
                      {owner ? <Crown className="w-5 h-5" /> : <UserCog className="w-5 h-5" />}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {m.name} {m.id === me?.id && <span className="text-xs text-stone-400">(you)</span>}
                        {!m.is_active && <span className="ml-2 text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-lg">Disabled</span>}
                      </p>
                      <p className="text-xs text-stone-500 truncate">{m.email}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 sm:max-w-md">
                    {owner ? (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-gold-50 text-gold-700 border border-gold-200">Owner · full access</span>
                    ) : (m.permissions || []).length ? (
                      (m.permissions || []).map((p) => (
                        <span key={p} className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                          {PERMISSION_LABELS[p as Permission]?.label || p}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-stone-400">No sections</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => openEdit(m)} className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800" aria-label={`Edit ${m.name}`}>
                      <Pencil className="w-4 h-4" />
                    </button>
                    {m.id !== me?.id && (
                      <button onClick={() => remove(m)} className="p-2 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50" aria-label={`Remove ${m.name}`}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="text-xs text-stone-500 mt-4 flex items-center gap-1.5">
        <KeyRound className="w-3.5 h-3.5" /> Staff log in on the same login page with the email and password you set here.
      </p>

      {draft && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setDraft(null)}>
          <div
            className="bg-white dark:bg-[#121815] w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={draft.id ? "Edit login" : "Add login"}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-brand-950 dark:text-stone-100">{draft.id ? "Edit login" : "Add a login"}</h2>
              <button onClick={() => setDraft(null)} className="p-2 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 uppercase mb-1">Name</label>
                <input className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 uppercase mb-1">Email</label>
                <input
                  type="email"
                  className={inputCls}
                  value={draft.email}
                  disabled={!!draft.id}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 uppercase mb-1">
                  {draft.id ? "New password (leave empty to keep)" : "Password"}
                </label>
                <input
                  type="text"
                  autoComplete="new-password"
                  className={inputCls}
                  value={draft.password}
                  placeholder="At least 6 characters"
                  onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                />
              </div>
            </div>

            {isOwner(me) && (
              <div className="flex gap-2">
                {(["staff", "owner"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setDraft({ ...draft, role: r })}
                    className={`flex-1 px-3 py-2 rounded-xl text-sm font-semibold border ${
                      draft.role === r ? "bg-brand-900 text-white border-brand-900" : "border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300"
                    }`}
                  >
                    {r === "staff" ? "Staff (limited)" : "Owner (full access)"}
                  </button>
                ))}
              </div>
            )}

            {draft.role === "staff" && (
              <div>
                <p className="text-xs font-semibold text-stone-600 dark:text-stone-300 uppercase mb-2">Can manage</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALL_PERMISSIONS.map((p) => (
                    <label
                      key={p}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer ${
                        draft.permissions.includes(p) ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30" : "border-stone-200 dark:border-stone-700"
                      }`}
                    >
                      <input type="checkbox" checked={draft.permissions.includes(p)} onChange={() => togglePerm(p)} className="mt-0.5 accent-emerald-600" />
                      <span>
                        <span className="block text-sm font-semibold text-stone-800 dark:text-stone-100">{PERMISSION_LABELS[p].label}</span>
                        <span className="block text-[11px] text-stone-500">{PERMISSION_LABELS[p].hint}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {draft.id && draft.id !== me?.id && (
              <label className="flex items-center gap-2 text-sm text-stone-700 dark:text-stone-300">
                <input type="checkbox" checked={draft.is_active} onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })} className="accent-emerald-600" />
                Login enabled
              </label>
            )}

            <button
              onClick={save}
              disabled={saving || !draft.name || (!draft.id && (!draft.email || draft.password.length < 6))}
              className="w-full py-3 rounded-xl bg-brand-900 hover:bg-brand-800 text-white text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {draft.id ? "Save changes" : "Create login"}
            </button>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
