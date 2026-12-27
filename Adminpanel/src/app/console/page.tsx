"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  ChevronDown,
  Loader2,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Terminal,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/common/Toast";
import { authService } from "@/services/auth";
import { platformService, PlatformRestaurant, RestaurantPatch, requestService } from "@/services/platform";
import { RequestsTab } from "@/components/console/RequestsTab";
import { ConsoleTeamTab } from "@/components/console/ConsoleTeamTab";
import { PRODUCT_NAME } from "@/lib/constants";

const LIMITS: { key: keyof RestaurantPatch & `max_${string}`; usage: keyof PlatformRestaurant["usage"]; label: string }[] = [
  { key: "max_products", usage: "products", label: "Dishes" },
  { key: "max_categories", usage: "categories", label: "Categories" },
  { key: "max_banners", usage: "banners", label: "Banners" },
  { key: "max_team_members", usage: "team", label: "Team logins" },
];

function errMsg(err: unknown, fallback: string) {
  const d = (err as { response?: { data?: { message?: string } } })?.response?.data;
  return d?.message || fallback;
}

/* ---------------- login gate ---------------- */
function ConsoleLogin() {
  const { refreshProfile } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await authService.login(email, password);
      await refreshProfile();
    } catch (err) {
      setError(errMsg(err, "Incorrect email or password."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090c] text-stone-100 flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-stone-900/80 border border-stone-800 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center">
            <Terminal className="w-5 h-5" />
          </span>
          <div>
            <h1 className="font-semibold">{PRODUCT_NAME} Console</h1>
            <p className="text-xs text-stone-400">Platform administrators only</p>
          </div>
        </div>
        {error && <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-900 rounded-xl p-3">{error}</p>}
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-4 py-2.5 bg-black border border-stone-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
        />
        <input
          type="password"
          required
          autoComplete="current-password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-4 py-2.5 bg-black border border-stone-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
        />
        <button disabled={busy} className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Log in to console
        </button>
      </form>
    </div>
  );
}

/* ---------------- limits modal ---------------- */
function LimitsModal({ r, onClose, onSaved }: { r: PlatformRestaurant; onClose: () => void; onSaved: () => void }) {
  const { addToast } = useToast();
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(LIMITS.map((l) => [l.key, r[l.key] == null ? "" : String(r[l.key])]))
  );
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const patch: RestaurantPatch = {};
      for (const l of LIMITS) {
        const v = values[l.key].trim();
        (patch as Record<string, number | null>)[l.key] = v === "" ? null : Math.max(0, parseInt(v, 10) || 0);
      }
      await platformService.update(r.id, patch);
      addToast({ type: "success", title: "Limits saved", message: `${r.name} updated.` });
      onSaved();
    } catch (err) {
      addToast({ type: "error", title: "Could not save", message: errMsg(err, "Try again.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full sm:max-w-md bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-3xl p-6 space-y-4" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Usage limits">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-stone-100">Limits · {r.name}</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-stone-800" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-stone-400">Leave empty for unlimited. Existing items are kept; only new ones are blocked past the limit.</p>
        <div className="grid grid-cols-2 gap-3">
          {LIMITS.map((l) => (
            <label key={l.key} className="space-y-1">
              <span className="block text-xs font-semibold text-stone-300">
                {l.label} <span className="text-stone-500 font-normal">(using {r.usage[l.usage]})</span>
              </span>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                placeholder="Unlimited"
                value={values[l.key]}
                onChange={(e) => setValues({ ...values, [l.key]: e.target.value })}
                className="w-full px-3 py-2 bg-black border border-stone-800 rounded-xl text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
            </label>
          ))}
        </div>
        <button onClick={save} disabled={saving} className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50">
          {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save limits
        </button>
      </div>
    </div>
  );
}

/* ---------------- create account ---------------- */
function CreateRestaurantModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { addToast } = useToast();
  const [form, setForm] = useState({ restaurant_name: "", name: "", email: "", phone: "", password: "" });
  const [saving, setSaving] = useState(false);
  const valid = form.restaurant_name.trim().length >= 2 && form.name.trim().length >= 2 && form.email.includes("@") && form.password.length >= 6;

  const save = async () => {
    setSaving(true);
    try {
      await platformService.create({ ...form, phone: form.phone || undefined });
      addToast({
        type: "success",
        title: "Account created",
        message: `${form.restaurant_name}: owner can log in with ${form.email}.`,
      });
      onCreated();
    } catch (err) {
      addToast({ type: "error", title: "Could not create", message: errMsg(err, "Check the details.") });
    } finally {
      setSaving(false);
    }
  };

  const fields: [keyof typeof form, string, string][] = [
    ["restaurant_name", "Restaurant name", "text"],
    ["name", "Owner name", "text"],
    ["email", "Owner email (login)", "email"],
    ["phone", "Phone / WhatsApp (optional)", "tel"],
    ["password", "Temporary password (min 6)", "text"],
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full sm:max-w-md bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-3xl p-6 space-y-4" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="New restaurant">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-stone-100">New restaurant account</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-stone-800" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-3">
          {fields.map(([key, label, type]) => (
            <label key={key} className="block space-y-1">
              <span className="block text-xs font-semibold text-stone-300">{label}</span>
              <input
                type={type}
                autoComplete="off"
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="w-full px-3 py-2 bg-black border border-stone-800 rounded-xl text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
            </label>
          ))}
        </div>
        <p className="text-xs text-stone-500">A first QR menu is created automatically. Share the email and password with the owner.</p>
        <button onClick={save} disabled={!valid || saving} className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50">
          {saving && <Loader2 className="w-4 h-4 animate-spin" />} Create account
        </button>
      </div>
    </div>
  );
}

/* ---------------- logins list ---------------- */
function Logins({ rid }: { rid: number }) {
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const { data: users, isLoading } = useQuery({ queryKey: ["platform-users", rid], queryFn: () => platformService.users(rid) });

  const toggle = async (id: number, active: boolean) => {
    try {
      await platformService.setUserActive(id, active);
      queryClient.invalidateQueries({ queryKey: ["platform-users", rid] });
    } catch (err) {
      addToast({ type: "error", title: "Could not update", message: errMsg(err, "Try again.") });
    }
  };

  if (isLoading) return <p className="text-xs text-stone-500 px-1 py-2">Loading logins…</p>;
  return (
    <ul className="divide-y divide-stone-800 border-t border-stone-800 mt-3">
      {(users || []).map((u) => (
        <li key={u.id} className="flex items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <p className="text-sm text-stone-200 truncate">
              {u.name} <span className="text-[11px] text-stone-500">· {u.role}</span>
            </p>
            <p className="text-xs text-stone-500 truncate">{u.email}</p>
          </div>
          <button
            onClick={() => toggle(u.id, !u.is_active)}
            className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border ${
              u.is_active ? "border-stone-700 text-stone-300 hover:border-rose-700 hover:text-rose-300" : "border-rose-800 text-rose-300 bg-rose-950/40"
            }`}
          >
            {u.is_active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
            {u.is_active ? "Disable" : "Enable"}
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ---------------- console ---------------- */
function RestaurantsTab() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "blocked">("all");
  const [editing, setEditing] = useState<PlatformRestaurant | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  const { data: stats } = useQuery({ queryKey: ["platform-stats"], queryFn: platformService.stats });
  const { data: rows = [], isLoading } = useQuery({ queryKey: ["platform-restaurants", q], queryFn: () => platformService.restaurants(q) });
  const visible = rows.filter((r) => (filter === "all" ? true : filter === "active" ? r.is_active : !r.is_active));

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["platform-restaurants"] });
    queryClient.invalidateQueries({ queryKey: ["platform-stats"] });
  };

  const setBlocked = async (r: PlatformRestaurant, block: boolean) => {
    if (block && !window.confirm(`Block ${r.name}? Their logins stop working and their QR menu goes offline.`)) return;
    try {
      await platformService.update(r.id, { is_active: !block });
      addToast({ type: "success", title: block ? "Blocked" : "Unblocked", message: r.name });
      refresh();
    } catch (err) {
      addToast({ type: "error", title: "Could not update", message: errMsg(err, "Try again.") });
    }
  };

  return (
    <div className="min-h-screen bg-[#07090c] text-stone-100">

      <div className="space-y-5">
        <section className="grid grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3">
          {[
            ["Restaurants", stats?.restaurants],
            ["Active", stats?.active_restaurants],
            ["Blocked", stats?.blocked_restaurants],
            ["Logins", stats?.logins],
            ["Dishes", stats?.dishes],
          ].map(([label, value]) => (
            <div key={label as string} className="rounded-2xl bg-stone-900/70 border border-stone-800 p-3 sm:p-4">
              <p className="text-xs text-stone-400">{label}</p>
              <p className="text-xl sm:text-2xl font-semibold mt-1 tabular-nums">{value ?? "–"}</p>
            </div>
          ))}
        </section>

        <section className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => setCreating(true)}
            className="sm:order-last inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" /> New restaurant
          </button>
          <label className="relative flex-1">
            <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search restaurant or owner email"
              className="w-full pl-9 pr-3 py-2.5 bg-stone-900/70 border border-stone-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </label>
          <div className="flex rounded-xl border border-stone-800 p-1 bg-stone-900/70 text-xs font-semibold">
            {(["all", "active", "blocked"] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`flex-1 px-3 py-1.5 rounded-lg capitalize ${filter === f ? "bg-stone-700 text-white" : "text-stone-400"}`}>
                {f}
              </button>
            ))}
          </div>
        </section>

        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-stone-400">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading restaurants…
          </div>
        ) : visible.length === 0 ? (
          <p className="text-sm text-stone-500">No restaurants match.</p>
        ) : (
          <ul className="space-y-3">
            {visible.map((r) => (
              <li key={r.id} className={`rounded-2xl border p-4 ${r.is_active ? "bg-stone-900/60 border-stone-800" : "bg-rose-950/20 border-rose-900/60"}`}>
                <div className="flex flex-col md:flex-row md:items-center gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="w-10 h-10 rounded-xl bg-stone-800 text-stone-300 flex items-center justify-center shrink-0">
                      <Store className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">
                        {r.name}{" "}
                        {r.is_active ? (
                          <span className="ml-1 text-[11px] font-semibold text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-md">Active</span>
                        ) : (
                          <span className="ml-1 text-[11px] font-semibold text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded-md">Blocked</span>
                        )}
                      </p>
                      <p className="text-xs text-stone-400 truncate">
                        {r.owner_email || "no owner"} · joined {new Date(r.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center md:w-80">
                    {LIMITS.map((l) => (
                      <div key={l.key} className="rounded-lg bg-black/40 px-1.5 py-1.5">
                        <p className="text-[10px] text-stone-500 truncate">{l.label}</p>
                        <p className={`text-xs font-semibold tabular-nums ${r[l.key] != null && r.usage[l.usage] >= (r[l.key] as number) ? "text-amber-300" : "text-stone-200"}`}>
                          {r.usage[l.usage]}/{r[l.key] ?? "∞"}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => setEditing(r)} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-stone-700 hover:bg-stone-800">
                      <SlidersHorizontal className="w-3.5 h-3.5" /> Limits
                    </button>
                    {r.is_active ? (
                      <button onClick={() => setBlocked(r, true)} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-rose-900 text-rose-300 hover:bg-rose-950/60">
                        <Ban className="w-3.5 h-3.5" /> Block
                      </button>
                    ) : (
                      <button onClick={() => setBlocked(r, false)} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-emerald-800 text-emerald-300 hover:bg-emerald-950/60">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Unblock
                      </button>
                    )}
                    <button
                      onClick={() => setOpen(open === r.id ? null : r.id)}
                      className="p-2 rounded-lg border border-stone-700 hover:bg-stone-800"
                      aria-label={`Show logins of ${r.name}`}
                      aria-expanded={open === r.id}
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform ${open === r.id ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                </div>
                {open === r.id && <Logins rid={r.id} />}
              </li>
            ))}
          </ul>
        )}
      </div>

      {creating && (
        <CreateRestaurantModal
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            refresh();
          }}
        />
      )}

      {editing && (
        <LimitsModal
          r={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
    </div>
  );
}

export default function ConsolePage() {
  const { admin, isLoading, logout } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#07090c] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
      </div>
    );
  }
  if (!admin) return <ConsoleLogin />;
  if (!(admin.platform_permissions || []).length && admin.role !== "super_admin") {
    return (
      <div className="min-h-screen bg-[#07090c] text-stone-100 flex items-center justify-center p-4">
        <div className="max-w-sm text-center space-y-3">
          <ShieldCheck className="w-10 h-10 mx-auto text-stone-500" />
          <h1 className="font-semibold">Console team only</h1>
          <p className="text-sm text-stone-400">You are logged in as {admin.email}, which is not a console login.</p>
          <button onClick={logout} className="px-4 py-2 rounded-xl bg-emerald-500 text-black text-sm font-semibold">
            Log in with another account
          </button>
        </div>
      </div>
    );
  }
  return <Console />;
}

/* ---------------- shell with tabs ---------------- */
type Tab = "requests" | "restaurants" | "team";

function Console() {
  const { admin, logout } = useAuth();
  const perms = admin?.platform_permissions || [];
  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: "requests", label: "Requests", show: perms.some((p) => p.startsWith("requests.")) },
    { id: "restaurants", label: "Restaurants", show: perms.includes("restaurants.manage") },
    { id: "team", label: "Console team", show: perms.includes("users.manage") },
  ];
  const visible = tabs.filter((t) => t.show);
  const [tab, setTab] = useState<Tab>(visible[0]?.id || "requests");
  const { data: summary } = useQuery({
    queryKey: ["platform-requests-summary"],
    queryFn: requestService.summary,
    enabled: perms.some((p) => p.startsWith("requests.")),
    refetchInterval: 30000,
  });

  return (
    <div className="min-h-screen bg-[#07090c] text-stone-100">
      <header className="sticky top-0 z-30 bg-[#07090c]/90 backdrop-blur border-b border-stone-800">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Terminal className="w-5 h-5 text-emerald-400 shrink-0" />
            <span className="font-semibold truncate">{PRODUCT_NAME} Console</span>
          </div>
          <div className="flex items-center gap-3 min-w-0">
            <span className="hidden sm:inline text-xs text-stone-400 truncate">
              {admin?.email} · {admin?.role === "super_admin" ? "main admin" : admin?.role}
            </span>
            <button onClick={logout} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-stone-700 hover:bg-stone-800">
              <LogOut className="w-3.5 h-3.5" /> Log out
            </button>
          </div>
        </div>
        <nav className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto">
          {visible.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative px-3 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 ${tab === t.id ? "border-emerald-400 text-white" : "border-transparent text-stone-400 hover:text-stone-200"}`}
            >
              {t.label}
              {t.id === "requests" && !!summary?.pending && (
                <span className="ml-1.5 text-[10px] font-bold bg-amber-400 text-black rounded-full px-1.5 py-0.5">{summary.pending}</span>
              )}
            </button>
          ))}
        </nav>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">
        {tab === "requests" && <RequestsTab />}
        {tab === "restaurants" && <RestaurantsTab />}
        {tab === "team" && <ConsoleTeamTab />}
      </main>
    </div>
  );
}
