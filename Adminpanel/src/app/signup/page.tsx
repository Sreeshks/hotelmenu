"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { AlertCircle, Loader2, Lock, Mail, Phone, Rocket, Store, User } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/common/Toast";
import { AuthShell, AuthFooterLink, authInputCls } from "@/components/auth/AuthShell";

const signupSchema = z
  .object({
    restaurant_name: z.string().min(2, "Enter your restaurant or café name"),
    name: z.string().min(2, "Enter your name"),
    email: z.string().email("Please enter a valid email address"),
    phone: z.string().max(50).optional(),
    password: z.string().min(6, "At least 6 characters"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Passwords don't match", path: ["confirm"] });

type SignupFormData = z.infer<typeof signupSchema>;

const FIELDS: { key: keyof SignupFormData; label: string; type: string; placeholder: string; icon: React.ElementType; auto?: string }[] = [
  { key: "restaurant_name", label: "Restaurant name", type: "text", placeholder: "e.g. Spice Garden", icon: Store, auto: "organization" },
  { key: "name", label: "Your name", type: "text", placeholder: "Full name", icon: User, auto: "name" },
  { key: "email", label: "Email", type: "email", placeholder: "you@restaurant.com", icon: Mail, auto: "email" },
  { key: "phone", label: "Phone / WhatsApp (optional)", type: "tel", placeholder: "+968 …", icon: Phone, auto: "tel" },
  { key: "password", label: "Password", type: "password", placeholder: "At least 6 characters", icon: Lock, auto: "new-password" },
  { key: "confirm", label: "Confirm password", type: "password", placeholder: "Repeat password", icon: Lock, auto: "new-password" },
];

export default function SignupPage() {
  const router = useRouter();
  const { signup, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const { addToast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormData>({ resolver: zodResolver(signupSchema) });

  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) router.replace("/dashboard");
  }, [isAuthenticated, isAuthLoading, router]);

  const onSubmit = async ({ confirm: _confirm, phone, ...data }: SignupFormData) => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await signup({ ...data, phone: phone || undefined });
      addToast({ type: "success", title: "Account created", message: "Your restaurant is ready. Add your first dishes!" });
    } catch (err: any) {
      const detail = err.response?.data?.message || err.response?.data?.detail || "Could not create the account.";
      setErrorMessage(typeof detail === "string" ? detail : "Please check the form and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <div className="bg-stone-900/90 backdrop-blur-md rounded-3xl p-5 sm:p-8 border border-stone-800 shadow-2xl space-y-5 sm:space-y-6">
        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-100">Create your restaurant account</h1>
          <p className="text-sm text-stone-400 mt-1">Free to start. Your first QR menu is ready the moment you sign up.</p>
        </div>

        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800/70 text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
          {FIELDS.map(({ key, label, type, placeholder, icon: Icon, auto }) => (
            <div key={key}>
              <label className="block text-xs font-semibold text-stone-300 uppercase tracking-wider mb-1.5">{label}</label>
              <div className="relative">
                <Icon className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input type={type} autoComplete={auto} {...register(key)} placeholder={placeholder} className={authInputCls} />
              </div>
              {errors[key] && <p className="text-xs text-rose-400 mt-1">{errors[key]?.message}</p>}
            </div>
          ))}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-2 py-3 px-4 rounded-xl font-semibold text-sm text-brand-950 bg-gradient-to-r from-gold-400 via-gold-500 to-gold-400 hover:from-gold-300 hover:to-gold-400 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
            {isSubmitting ? "Creating account…" : "Create account"}
          </button>
        </form>

        <AuthFooterLink text="Already have an account?" href="/login" label="Log in" />
      </div>
    </AuthShell>
  );
}
