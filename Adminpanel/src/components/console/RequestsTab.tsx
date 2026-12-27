"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, ClipboardList, Copy, KeyRound, Loader2, MessageSquare, Plus, Send, Store, X, XCircle } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/common/Toast";
import { PlatformRequest, RequestInput, requestService } from "@/services/platform";

const STATUS_STYLE: Record<PlatformRequest["status"], string> = {
  pending: "text-amber-300 bg-amber-500/10",
  approved: "text-emerald-300 bg-emerald-500/10",
  rejected: "text-rose-300 bg-rose-500/10",
  done: "text-sky-300 bg-sky-500/10",
};

const inputCls =
  "w-full px-3 py-2 bg-black border border-stone-800 rounded-xl text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/50";

function errMsg(err: unknown, fallback: string) {
  const d = (err as { response?: { data?: { message?: string } } })?.response?.data;
  return d?.message || fallback;
}

function NewRequestModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { addToast } = useToast();
  const [kind, setKind] = useState<RequestInput["kind"]>("new_account");
  const [form, setForm] = useState({ restaurant_name: "", contact_name: "", contact_email: "", contact_phone: "", title: "", notes: "" });
  const [restaurantId, setRestaurantId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const { data: options = [] } = useQuery({
    queryKey: ["platform-restaurant-options"],
    queryFn: requestService.restaurantOptions,
    enabled: kind === "requirement",
  });

  const valid =
    kind === "new_account"
      ? form.restaurant_name.trim() && form.contact_name.trim() && form.contact_email.includes("@")
      : restaurantId && (form.title.trim() || form.notes.trim());

  const save = async () => {
    setSaving(true);
    try {
      const payload: RequestInput =
        kind === "new_account"
          ? {
              kind,
              restaurant_name: form.restaurant_name,
              contact_name: form.contact_name,
              contact_email: form.contact_email,
              contact_phone: form.contact_phone || undefined,
              notes: form.notes || undefined,
            }
          : { kind, restaurant_id: Number(restaurantId), title: form.title || undefined, notes: form.notes || undefined };
      await requestService.create(payload);
      addToast({ type: "success", title: "Request sent", message: "It will show for approval." });
      onCreated();
    } catch (err) {
      addToast({ type: "error", title: "Could not send", message: errMsg(err, "Check the details.") });
    } finally {
      setSaving(false);
    }
  };

  const field = (key: keyof typeof form, label: string, type = "text") => (
    <label className="block space-y-1">
      <span className="block text-xs font-semibold text-stone-300">{label}</span>
      <input type={type} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputCls} />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full sm:max-w-md bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-3xl p-6 space-y-4 max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="New request">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-stone-100">New request</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-stone-800" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
          {(
            [
              ["new_account", "New restaurant account"],
              ["requirement", "Requirement / update"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} onClick={() => setKind(k)} className={`px-3 py-2 rounded-xl border ${kind === k ? "bg-emerald-500 text-black border-emerald-500" : "border-stone-700 text-stone-300"}`}>
              {label}
            </button>
          ))}
        </div>
        {kind === "new_account" ? (
          <div className="space-y-3">
            {field("restaurant_name", "Restaurant / hotel name")}
            {field("contact_name", "Contact person (becomes the owner login)")}
            {field("contact_email", "Contact email (login)", "email")}
            {field("contact_phone", "Phone / WhatsApp (optional)", "tel")}
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="block text-xs font-semibold text-stone-300">Restaurant</span>
              <select value={restaurantId} onChange={(e) => setRestaurantId(e.target.value)} className={inputCls}>
                <option value="">Choose…</option>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            {field("title", "What do they need? (short)")}
          </div>
        )}
        <label className="block space-y-1">
          <span className="block text-xs font-semibold text-stone-300">Notes for the team</span>
          <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={`${inputCls} resize-none`} />
        </label>
        <button onClick={save} disabled={!valid || saving} className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50">
          {saving && <Loader2 className="w-4 h-4 animate-spin" />} Send for approval
        </button>
      </div>
    </div>
  );
}

function RequestCard({ r, canApprove, onChanged, onCredentials }: { r: PlatformRequest; canApprove: boolean; onChanged: () => void; onCredentials: (c: { name: string; email: string; password: string }) => void }) {
  const { addToast } = useToast();
  const [comment, setComment] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [showThread, setShowThread] = useState(r.status === "pending");

  const act = async (action: "approve" | "reject" | "done") => {
    if (action === "reject" && !window.confirm("Reject this request?")) return;
    setBusy(action);
    try {
      const res = await requestService.review(r.id, action, note || undefined);
      if (res.temporary_password) onCredentials({ name: r.restaurant_name || "", email: r.contact_email || "", password: res.temporary_password });
      addToast({ type: "success", title: `Request ${res.status}`, message: r.restaurant_name || r.title || "" });
      setNote("");
      onChanged();
    } catch (err) {
      addToast({ type: "error", title: "Could not update", message: errMsg(err, "Try again.") });
    } finally {
      setBusy(null);
    }
  };

  const send = async () => {
    if (!comment.trim()) return;
    setBusy("comment");
    try {
      await requestService.comment(r.id, comment.trim());
      setComment("");
      onChanged();
    } catch (err) {
      addToast({ type: "error", title: "Could not post", message: errMsg(err, "Try again.") });
    } finally {
      setBusy(null);
    }
  };

  return (
    <li className="rounded-2xl border border-stone-800 bg-stone-900/60 p-4 space-y-3">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-stone-800 text-stone-300 flex items-center justify-center shrink-0">
          {r.kind === "new_account" ? <Store className="w-5 h-5" /> : <ClipboardList className="w-5 h-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-stone-100 truncate">{r.kind === "new_account" ? r.restaurant_name : r.title || "Requirement"}</p>
            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md capitalize ${STATUS_STYLE[r.status]}`}>{r.status}</span>
            <span className="text-[11px] text-stone-500">{r.kind === "new_account" ? "New account" : `Requirement · ${r.restaurant_name || ""}`}</span>
          </div>
          {r.kind === "new_account" && (
            <p className="text-xs text-stone-400 truncate">
              {r.contact_name} · {r.contact_email}
              {r.contact_phone ? ` · ${r.contact_phone}` : ""}
            </p>
          )}
          <p className="text-[11px] text-stone-500 mt-0.5">
            by {r.created_by_name || "—"} · {new Date(r.created_at).toLocaleString()}
            {r.reviewed_by_name && ` · ${r.status} by ${r.reviewed_by_name}`}
          </p>
        </div>
      </div>

      {r.notes && <p className="text-sm text-stone-300 whitespace-pre-wrap bg-black/30 rounded-xl p-3">{r.notes}</p>}
      {r.review_note && <p className="text-xs text-stone-400">Reviewer note: {r.review_note}</p>}


      {canApprove && (r.status === "pending" || (r.status === "approved" && r.kind === "requirement")) && (
        <div className="space-y-2">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className={inputCls} />
          <div className="flex flex-wrap gap-2">
            {r.status === "pending" && (
              <>
                <button onClick={() => act("approve")} disabled={!!busy} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-emerald-500 text-black disabled:opacity-50">
                  {busy === "approve" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  {r.kind === "new_account" ? "Approve & create account" : "Approve"}
                </button>
                <button onClick={() => act("reject")} disabled={!!busy} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-rose-900 text-rose-300 disabled:opacity-50">
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </button>
              </>
            )}
            {r.kind === "requirement" && (
              <button onClick={() => act("done")} disabled={!!busy} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-sky-800 text-sky-300 disabled:opacity-50">
                <Check className="w-3.5 h-3.5" /> Mark done
              </button>
            )}
          </div>
        </div>
      )}

      <div>
        <button onClick={() => setShowThread(!showThread)} className="text-xs text-stone-400 hover:text-stone-200 inline-flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5" /> Updates ({r.comments.length})
        </button>
        {showThread && (
          <div className="mt-2 space-y-2">
            {r.comments.map((c) => (
              <div key={c.id} className="text-sm bg-black/30 rounded-xl p-2.5">
                <p className="text-stone-200 whitespace-pre-wrap">{c.body}</p>
                <p className="text-[11px] text-stone-500 mt-1">
                  {c.author_name || "—"} · {new Date(c.created_at).toLocaleString()}
                </p>
              </div>
            ))}
            <div className="flex gap-2">
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && send()}
                placeholder="Add an update…"
                className={inputCls}
              />
              <button onClick={send} disabled={!comment.trim() || busy === "comment"} className="px-3 rounded-xl bg-stone-700 hover:bg-stone-600 disabled:opacity-50" aria-label="Post update">
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

export function RequestsTab() {
  const { admin } = useAuth();
  const queryClient = useQueryClient();
  const perms = admin?.platform_permissions || [];
  const canCreate = perms.includes("requests.create");
  const canApprove = perms.includes("requests.approve");
  const [status, setStatus] = useState<string>("pending");
  const [creating, setCreating] = useState(false);
  const [credentials, setCredentials] = useState<{ name: string; email: string; password: string } | null>(null);
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["platform-requests", status],
    queryFn: () => requestService.list(status === "all" ? undefined : status),
    refetchInterval: 30000,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["platform-requests"] });
    queryClient.invalidateQueries({ queryKey: ["platform-requests-summary"] });
    queryClient.invalidateQueries({ queryKey: ["platform-restaurants"] });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="flex rounded-xl border border-stone-800 p-1 bg-stone-900/70 text-xs font-semibold overflow-x-auto">
          {["pending", "approved", "done", "rejected", "all"].map((s) => (
            <button key={s} onClick={() => setStatus(s)} className={`px-3 py-1.5 rounded-lg capitalize whitespace-nowrap ${status === s ? "bg-stone-700 text-white" : "text-stone-400"}`}>
              {s}
            </button>
          ))}
        </div>
        {canCreate && (
          <button onClick={() => setCreating(true)} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold">
            <Plus className="w-4 h-4" /> New request
          </button>
        )}
      </div>
      {credentials && (
        <div className="rounded-2xl border border-emerald-700 bg-emerald-950/40 p-4 text-sm text-emerald-100 space-y-1.5" role="status">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold flex items-center gap-1.5">
              <KeyRound className="w-4 h-4" /> {credentials.name} account created — share with the owner (shown only once)
            </p>
            <button onClick={() => setCredentials(null)} className="p-1 rounded hover:bg-emerald-900" aria-label="Dismiss">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p>
            Login page: <span className="font-mono">{typeof window !== "undefined" ? `${window.location.origin}/login` : "/login"}</span>
          </p>
          <p>
            Email: <span className="font-mono">{credentials.email}</span>
          </p>
          <p className="flex items-center gap-2">
            Password: <span className="font-mono">{credentials.password}</span>
            <button
              onClick={() => navigator.clipboard.writeText(`Login: ${window.location.origin}/login\nEmail: ${credentials.email}\nPassword: ${credentials.password}`)}
              className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-emerald-700 hover:bg-emerald-900"
            >
              <Copy className="w-3.5 h-3.5" /> Copy details
            </button>
          </p>
        </div>
      )}
      {!canApprove && <p className="text-xs text-stone-500">You see the requests you raised. An approver creates the account after approval.</p>}

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-stone-400">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading requests…
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-stone-500">No {status === "all" ? "" : status} requests.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <RequestCard key={`${r.id}-${r.status}-${r.comments.length}`} r={r} canApprove={canApprove} onChanged={refresh} onCredentials={setCredentials} />
          ))}
        </ul>
      )}

      {creating && (
        <NewRequestModal
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            refresh();
          }}
        />
      )}
    </div>
  );
}
