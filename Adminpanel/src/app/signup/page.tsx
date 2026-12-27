"use client";

import { Mail, MessageCircle } from "lucide-react";
import { AuthShell, AuthFooterLink } from "@/components/auth/AuthShell";
import { CONTACT_EMAIL, LANDING_URL, PRODUCT_NAME } from "@/lib/constants";

// Public signup is closed: restaurant accounts are created from the platform console.
export default function SignupPage() {
  return (
    <AuthShell>
      <div className="bg-stone-900/90 backdrop-blur-md rounded-3xl p-5 sm:p-8 border border-stone-800 shadow-2xl space-y-5">
        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-100">Get your restaurant on {PRODUCT_NAME}</h1>
          <p className="text-sm text-stone-400 mt-1">
            Accounts are set up by our team. Contact us and we&apos;ll create your restaurant and send you the login details.
          </p>
        </div>
        <a
          href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`${PRODUCT_NAME} account for my restaurant`)}`}
          className="w-full py-3 px-4 rounded-xl font-semibold text-sm text-brand-950 bg-gradient-to-r from-gold-400 via-gold-500 to-gold-400 hover:from-gold-300 hover:to-gold-400 transition-all flex items-center justify-center gap-2"
        >
          <Mail className="w-4 h-4" /> Email {CONTACT_EMAIL}
        </a>
        <a
          href={`${LANDING_URL.replace(/\/$/, "")}/#contact`}
          className="w-full py-3 px-4 rounded-xl font-semibold text-sm text-stone-100 border border-stone-700 hover:bg-stone-800 transition-all flex items-center justify-center gap-2"
        >
          <MessageCircle className="w-4 h-4" /> Other ways to contact us
        </a>
        <AuthFooterLink text="Already have an account?" href="/login" label="Log in" />
      </div>
    </AuthShell>
  );
}
