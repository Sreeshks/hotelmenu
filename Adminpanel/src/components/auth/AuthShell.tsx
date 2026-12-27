"use client";

import React from "react";
import Link from "next/link";
import { QrCode, Check } from "lucide-react";
import { PRODUCT_NAME, LANDING_URL } from "@/lib/constants";

const POINTS = [
  "Your menu live on every table in minutes",
  "Change prices & stock from your phone",
  "Timings: breakfast, lunch, dinner switch automatically",
  "Give staff their own login with limited access",
];

/** Two-column frame shared by the login and signup pages */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 grid lg:grid-cols-2">
      <div className="hidden lg:flex relative overflow-hidden flex-col justify-between p-12 bg-gradient-to-br from-brand-950 via-stone-950 to-black">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl" />
        <div className="absolute bottom-0 right-0 w-[28rem] h-[28rem] rounded-full bg-emerald-500/10 blur-3xl" />
        <a href={LANDING_URL} className="relative flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-gold-400 to-gold-600 text-brand-950 flex items-center justify-center shadow-lg">
            <QrCode className="w-6 h-6" />
          </span>
          <span className="font-serif text-2xl font-bold tracking-tight">{PRODUCT_NAME}</span>
        </a>
        <div className="relative space-y-6 max-w-md">
          <h2 className="font-serif text-4xl font-bold leading-tight">
            The digital menu your guests will <span className="text-gold-400">love to scan.</span>
          </h2>
          <ul className="space-y-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-3 text-stone-300">
                <span className="mt-0.5 w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-stone-500">© {new Date().getFullYear()} {PRODUCT_NAME}</p>
      </div>

      <div className="flex flex-col justify-center items-center px-4 py-8 sm:p-8">
        <a href={LANDING_URL} className="lg:hidden mb-6 flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 text-brand-950 flex items-center justify-center">
            <QrCode className="w-5 h-5" />
          </span>
          <span className="font-serif text-xl font-bold">{PRODUCT_NAME}</span>
        </a>
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}

export const authInputCls =
  "w-full pl-10 pr-4 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-gold-500/50 focus:border-gold-500 transition-all placeholder-stone-600";

export function AuthFooterLink({ text, href, label }: { text: string; href: string; label: string }) {
  return (
    <p className="text-center text-sm text-stone-400">
      {text}{" "}
      <Link href={href} className="font-semibold text-gold-400 hover:text-gold-300">
        {label}
      </Link>
    </p>
  );
}
