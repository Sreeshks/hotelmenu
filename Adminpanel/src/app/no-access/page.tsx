"use client";

import { ShieldOff } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";

export default function NoAccessPage() {
  const { logout } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-950 p-4">
      <div className="max-w-md text-center bg-stone-900 rounded-3xl border border-stone-800 p-8 space-y-3 text-stone-100">
        <ShieldOff className="w-10 h-10 mx-auto text-stone-400" />
        <h1 className="font-serif text-xl font-bold">No sections assigned yet</h1>
        <p className="text-sm text-stone-400">Your login works, but the owner hasn&apos;t given it access to any section. Ask them to update your access.</p>
        <button onClick={logout} className="mt-2 px-4 py-2 rounded-xl bg-gold-500 text-brand-950 text-sm font-semibold">
          Log out
        </button>
      </div>
    </div>
  );
}
