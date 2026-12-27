"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  UtensilsCrossed,
  Tags,
  Image as ImageIcon,
  Users,
  Star,
  QrCode,
  Settings,
  LogOut,
  ExternalLink,
  Crown,
  Gift,
  UserCog,
  Terminal,
} from "lucide-react";
import { hasPermission, permissionForPath } from "@/lib/permissions";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLiveUpdates } from "@/components/providers/WebSocketProvider";
import { useSettings } from "@/components/providers/SettingsProvider";
import { CUSTOMER_MENU_URL } from "@/lib/constants";
import { cn, resolveImageUrl } from "@/lib/utils";

interface SidebarProps {
  onCloseMobile?: () => void;
}

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Menu Items", href: "/menu", icon: UtensilsCrossed },
  { label: "Offers & Combos", href: "/offers", icon: Gift },
  { label: "Categories", href: "/categories", icon: Tags },
  { label: "Banners", href: "/banners", icon: ImageIcon },
  { label: "Staff", href: "/staff", icon: Users },
  { label: "Reviews", href: "/reviews", icon: Star },
  { label: "Menu QR Code", href: "/locations", icon: QrCode },
  { label: "Team Logins", href: "/team", icon: UserCog },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar({ onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const { admin, logout } = useAuth();
  const { isConnected } = useLiveUpdates();
  const { restaurantName, logoUrl } = useSettings();

  return (
    <aside className="w-64 bg-brand-900 dark:bg-[#070a0e] text-stone-100 flex flex-col h-full border-r border-brand-850 dark:border-white/[0.08] shadow-xl select-none transition-colors duration-200">
      {/* Brand Header */}
      <div className="p-6 border-b border-brand-850/80 dark:border-white/[0.08] flex items-center justify-between">
        <Link
          href="/dashboard"
          onClick={onCloseMobile}
          className="flex items-center gap-3 group"
        >
          {logoUrl ? (
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-white/10 dark:bg-white/[0.05] border border-white/20 flex items-center justify-center p-1 shadow-md flex-shrink-0">
              <img
                src={resolveImageUrl(logoUrl)}
                alt={restaurantName}
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center text-brand-900 shadow-gold shadow-md flex-shrink-0">
              <Crown className="w-5 h-5 fill-current" />
            </div>
          )}
          <div>
            <span className="font-serif text-lg font-bold tracking-tight text-white block leading-tight">
              {restaurantName}
            </span>
            <span className="text-[10px] tracking-widest uppercase text-gold-400 font-semibold block">
              Admin Panel
            </span>
          </div>
        </Link>
      </div>

      {/* Live Sync Status Banner */}
      <div className="px-5 py-2.5 bg-brand-850/50 dark:bg-white/[0.02] border-b border-brand-850/60 dark:border-white/[0.08] flex items-center justify-between text-[11px]">
        <span className="text-stone-300 dark:text-stone-400 font-medium">Real-Time Sync</span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span
            className={cn(
              "w-2 h-2 rounded-full",
              isConnected
                ? "bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                : "bg-amber-400"
            )}
          />
          <span className={isConnected ? "text-emerald-300 dark:text-emerald-400" : "text-amber-300"}>
            {isConnected ? "Live Active" : "Connecting..."}
          </span>
        </span>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.filter((item) => { const perm = permissionForPath(item.href); return !perm || hasPermission(admin, perm); }).map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={cn(
                "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group",
                isActive
                  ? "bg-brand-700/80 dark:bg-emerald-500/15 text-white dark:text-emerald-300 shadow-sm border-l-4 border-gold-400 dark:border-emerald-400 font-semibold dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
                  : "text-stone-300 dark:text-stone-400 hover:text-white dark:hover:text-stone-100 hover:bg-brand-850/60 dark:hover:bg-white/[0.05]"
              )}
            >
              <Icon
                className={cn(
                  "w-4 h-4 transition-transform group-hover:scale-110",
                  isActive ? "text-gold-400 dark:text-emerald-400" : "text-stone-400 group-hover:text-stone-200 dark:text-stone-500 dark:group-hover:text-stone-300"
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}

        {/* View Customer Menu link */}
        <div className="pt-4 mt-4 border-t border-brand-850/60 dark:border-white/[0.08] px-1">
          <a
            href={CUSTOMER_MENU_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold text-gold-300 bg-brand-850/80 dark:bg-white/[0.03] hover:bg-brand-800 dark:hover:bg-white/[0.07] border border-gold-500/20 dark:border-gold-500/30 transition-all hover:scale-[1.01]"
          >
            <span className="flex items-center gap-2">
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview Live Menu</span>
            </span>
            <span className="text-[10px] bg-gold-500/20 text-gold-300 px-1.5 py-0.5 rounded font-mono">
              3000
            </span>
          </a>
        </div>
      </nav>

      {admin?.role === "super_admin" && (
        <Link
          href="/console"
          onClick={onCloseMobile}
          className="mx-4 mb-3 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-200 bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20"
        >
          <Terminal className="w-4 h-4" /> Platform Console
        </Link>
      )}

      {/* Bottom Profile & Logout */}
      <div className="p-4 border-t border-brand-850 dark:border-white/[0.08] bg-brand-900/90 dark:bg-[#070a0e] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-700 to-brand-600 dark:from-emerald-800 dark:to-emerald-600 border border-brand-500/30 flex items-center justify-center font-bold text-xs text-gold-300 uppercase shrink-0">
            {admin?.name?.charAt(0) || "A"}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">{admin?.name || "Administrator"}</p>
            <p className="text-[10px] text-stone-400 truncate capitalize">{admin?.role || "Admin"}</p>
          </div>
        </div>

        <button
          onClick={logout}
          className="p-2 text-stone-400 hover:text-rose-400 hover:bg-brand-800 dark:hover:bg-white/[0.05] rounded-lg transition-colors shrink-0"
          title="Sign Out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
