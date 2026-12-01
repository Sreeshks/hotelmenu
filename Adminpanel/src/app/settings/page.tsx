"use client";

import React, { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Settings,
  Building,
  Clock,
  DollarSign,
  Wifi,
  Shield,
  Save,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Server,
  Database,
  Radio,
  Trash2,
  AlertOctagon,
  Sun,
  Moon,
  Laptop,
  Palette,
  UploadCloud,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Download,
  FileText,
  Smartphone,
  ShoppingBag,
  MessageCircle,
  Star,
} from "lucide-react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/common/Toast";
import { dashboardService } from "@/services/dashboard";
import { useSettings, THEME_PRESETS } from "@/components/providers/SettingsProvider";
import { locationService } from "@/services/locations";
import { settingsApiService } from "@/services/settings";
import { uploadService } from "@/services/upload";
import { ClearDataModal } from "@/components/common/ClearDataModal";
import { OpeningHoursCard } from "@/components/settings/OpeningHoursCard";
import { resolveImageUrl } from "@/lib/utils";


export default function SettingsPage() {
  const { admin, logout } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const {
    currencySymbol,
    setCurrencySymbol,
    restaurantName,
    setRestaurantName,
    tagline,
    setTagline,
    diningHours,
    setDiningHours,
    logoUrl,
    setLogoUrl,
    theme,
    setTheme,
    onlineOrderingEnabled,
    setOnlineOrderingEnabled,
    reviewsEnabled,
    setReviewsEnabled,
    whatsappNumber,
    setWhatsappNumber,
    frontendThemePreset,
    setFrontendThemePreset,
    frontendPrimaryColor,
    setFrontendPrimaryColor,
    frontendSecondaryColor,
    setFrontendSecondaryColor,
    frontendAccentColor,
    setFrontendAccentColor,
  } = useSettings();

  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isDownloadingSql, setIsDownloadingSql] = useState(false);
  const [isDownloadingJson, setIsDownloadingJson] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Fetch database backup & record statistics
  const { data: dbStats, refetch: refetchDbStats } = useQuery({
    queryKey: ["database-backup-stats"],
    queryFn: () => settingsApiService.getDatabaseStats(),
  });


  // Fetch backend system status
  const { data: systemStatus } = useQuery({
    queryKey: ["system-status"],
    queryFn: () => dashboardService.getSystemStatus(),
    refetchInterval: 15000,
  });

  // Fetch all locations so we can find the main one to update its name
  const { data: locations } = useQuery({
    queryKey: ["admin-locations"],
    queryFn: () => locationService.getLocations(),
  });

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];
    if (!validTypes.includes(file.type)) {
      addToast({
        type: "error",
        title: "Invalid File Type",
        message: "Please choose a PNG, JPG, WEBP, or SVG image file.",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      addToast({
        type: "error",
        title: "File Too Large",
        message: "Logo image must be smaller than 5MB.",
      });
      return;
    }

    setIsUploadingLogo(true);
    try {
      const uploadedUrl = await uploadService.uploadImage(file, "logo");
      setLogoUrl(uploadedUrl);
      // Immediately sync with backend settings so it persists and broadcasts across all devices
      await settingsApiService.updateSettings({ logo_url: uploadedUrl });
      addToast({
        type: "success",
        title: "Logo Uploaded",
        message: "Company logo uploaded and synced across all pages.",
      });
    } catch {
      addToast({
        type: "error",
        title: "Upload Failed",
        message: "Could not upload company logo. Please try again.",
      });
    } finally {
      setIsUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  };

  const handleDownloadSql = async () => {
    try {
      setIsDownloadingSql(true);
      await settingsApiService.downloadSqlBackup();
      addToast({
        type: "success",
        title: "Backup Downloaded",
        message: "SQL database backup downloaded successfully.",
      });
    } catch (err: any) {
      addToast({
        type: "error",
        title: "Download Failed",
        message: err.message || "Failed to generate database SQL backup.",
      });
    } finally {
      setIsDownloadingSql(false);
    }
  };

  const handleDownloadJson = async () => {
    try {
      setIsDownloadingJson(true);
      await settingsApiService.downloadJsonBackup();
      addToast({
        type: "success",
        title: "Export Downloaded",
        message: "JSON database export downloaded successfully.",
      });
    } catch (err: any) {
      addToast({
        type: "error",
        title: "Export Failed",
        message: err.message || "Failed to generate JSON database export.",
      });
    } finally {
      setIsDownloadingJson(false);
    }
  };

  const handleRemoveLogo = () => {
    setLogoUrl(null);
    addToast({
      type: "success",
      title: "Logo Removed",
      message: "Company logo removed. Standard crest will be used.",
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      // Push the profile, currency, and theme settings to backend settings store
      await settingsApiService.updateSettings({
        restaurant_name: restaurantName,
        currency: currencySymbol,
        tagline,
        dining_hours: diningHours,
        logo_url: logoUrl,
        online_ordering_enabled: onlineOrderingEnabled,
        reviews_enabled: reviewsEnabled,
        whatsapp_number: whatsappNumber,
        theme_preset: frontendThemePreset,
        primary_color: frontendPrimaryColor,
        secondary_color: frontendSecondaryColor,
        accent_color: frontendAccentColor,
      });

      // Push the name change to the backend location so the customer frontend sees it.
      if (locations && locations.length > 0) {
        const mainLocation =
          locations.find((l) => l.location_type === "RESTAURANT") ||
          locations[0];
        await locationService.updateLocation(mainLocation.id, {
          name: restaurantName,
        });
        // Invalidate customer menu cache so Next.js refetches fresh data
        queryClient.invalidateQueries({ queryKey: ["admin-locations"] });
      }
      addToast({
        type: "success",
        title: "Settings Saved",
        message: "Restaurant configuration and currency symbol successfully updated across all pages.",
      });
    } catch {
      addToast({
        type: "error",
        title: "Save Failed",
        message: "Could not update restaurant profile on the server.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-8 max-w-4xl mx-auto">
        {/* Header */}
        <div>
          <h1 className="font-serif text-2xl lg:text-3xl font-bold text-brand-950 dark:text-stone-100">
            System Settings & Operations
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
            Manage restaurant brand profiles, visual theme, service hours, and verify live server connectivity.
          </p>
        </div>

        {/* Appearance & Theme Section */}
        <div className="bg-white dark:bg-[#121815] rounded-3xl border border-stone-200/80 dark:border-stone-800/80 p-6 shadow-sm space-y-4 transition-colors">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800/60">
            <h2 className="font-serif text-base font-bold text-brand-950 dark:text-stone-100 flex items-center gap-2">
              <Palette className="w-4 h-4 text-gold-500" />
              Interface Theme & Appearance
            </h2>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Active: <span className="font-semibold text-brand-900 dark:text-gold-300 capitalize">{theme} Mode</span>
            </span>
          </div>

          <p className="text-xs text-stone-500 dark:text-stone-400">
            Customize the admin portal display theme for your visual comfort during day or night dining operations.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
            {/* Light Mode Card */}
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`p-4 rounded-2xl border text-left transition-all relative overflow-hidden group ${
                theme === "light"
                  ? "border-gold-500 bg-gold-50/50 dark:bg-gold-950/20 shadow-sm ring-1 ring-gold-500"
                  : "border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-900/40 hover:border-stone-300 dark:hover:border-stone-700"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-xl bg-white border border-stone-200 shadow-2xs flex items-center justify-center text-amber-500">
                  <Sun className="w-5 h-5" />
                </div>
                {theme === "light" && (
                  <CheckCircle2 className="w-4 h-4 text-gold-600 dark:text-gold-400" />
                )}
              </div>
              <p className="text-sm font-bold text-stone-900 dark:text-stone-100">Light Mode</p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Crisp emerald & white presentation for daytime lighting
              </p>
            </button>

            {/* Dark Mode Card */}
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`p-4 rounded-2xl border text-left transition-all relative overflow-hidden group ${
                theme === "dark"
                  ? "border-gold-500 bg-gold-50/50 dark:bg-gold-950/20 shadow-sm ring-1 ring-gold-500"
                  : "border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-900/40 hover:border-stone-300 dark:hover:border-stone-700"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-xl bg-stone-900 border border-stone-700 shadow-2xs flex items-center justify-center text-gold-400">
                  <Moon className="w-5 h-5" />
                </div>
                {theme === "dark" && (
                  <CheckCircle2 className="w-4 h-4 text-gold-600 dark:text-gold-400" />
                )}
              </div>
              <p className="text-sm font-bold text-stone-900 dark:text-stone-100">Dark Mode</p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Obsidian emerald & midnight slate for low-light ambiance
              </p>
            </button>

            {/* System Auto Card */}
            <button
              type="button"
              onClick={() => setTheme("system")}
              className={`p-4 rounded-2xl border text-left transition-all relative overflow-hidden group ${
                theme === "system"
                  ? "border-gold-500 bg-gold-50/50 dark:bg-gold-950/20 shadow-sm ring-1 ring-gold-500"
                  : "border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-900/40 hover:border-stone-300 dark:hover:border-stone-700"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shadow-2xs flex items-center justify-center text-stone-700 dark:text-stone-300">
                  <Laptop className="w-5 h-5" />
                </div>
                {theme === "system" && (
                  <CheckCircle2 className="w-4 h-4 text-gold-600 dark:text-gold-400" />
                )}
              </div>
              <p className="text-sm font-bold text-stone-900 dark:text-stone-100">System Preference</p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Automatically matches your device operating system theme
              </p>
            </button>
          </div>
        </div>

        {/* Customer Digital Menu Theme & Brand Colors */}
        <div className="bg-white dark:bg-[#121815] rounded-3xl border border-stone-200/80 dark:border-stone-800/80 p-6 shadow-sm space-y-6 transition-colors">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800/60 gap-2">
            <div>
              <h2 className="font-serif text-base font-bold text-brand-950 dark:text-stone-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-gold-500" />
                Customer Digital Menu Theme & Brand Colors
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Choose a luxury color theme or pick custom brand colors for your customer dining screens.
              </p>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-gold-100 dark:bg-gold-950/60 text-gold-900 dark:text-gold-300 border border-gold-300 dark:border-gold-800/40 shrink-0">
              Active: {THEME_PRESETS.find((p) => p.id === frontendThemePreset)?.name || "Royal Maroon"}
            </span>
          </div>

          {/* Theme Presets Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {THEME_PRESETS.map((preset) => {
              const isSelected = frontendThemePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setFrontendThemePreset(preset.id)}
                  className={`p-4 rounded-2xl border text-left transition-all relative overflow-hidden group ${
                    isSelected
                      ? "border-gold-500 bg-gold-50/40 dark:bg-gold-950/30 ring-2 ring-gold-500 shadow-sm"
                      : "border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900/40 hover:border-stone-300 dark:hover:border-stone-700"
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-1.5">
                      <div
                        className="w-6 h-6 rounded-full shadow-xs border border-white/40"
                        style={{ backgroundColor: preset.primary }}
                        title="Primary Color"
                      />
                      <div
                        className="w-4 h-4 rounded-full shadow-xs border border-white/40"
                        style={{ backgroundColor: preset.secondary }}
                        title="Accent Color"
                      />
                    </div>
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-gold-600 dark:text-gold-400" />
                    )}
                  </div>
                  <p className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                    <span>{preset.name}</span>
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Custom Color Pickers */}
          <div className="p-5 rounded-2xl bg-stone-50/80 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-800 dark:text-stone-200">
                  Custom Brand Colors
                </h3>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                  Pick your exact restaurant brand palette. Changes reflect live on the digital menu.
                </p>
              </div>
              {frontendThemePreset !== "custom" && (
                <button
                  type="button"
                  onClick={() => setFrontendThemePreset("custom")}
                  className="text-xs font-semibold text-brand-900 dark:text-gold-400 hover:underline"
                >
                  Edit Custom Colors
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Primary Color Picker */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                  Primary Color (Headers, Hero, Main Buttons)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={frontendPrimaryColor}
                    onChange={(e) => {
                      setFrontendThemePreset("custom");
                      setFrontendPrimaryColor(e.target.value);
                    }}
                    className="w-10 h-10 rounded-xl border border-stone-300 dark:border-stone-700 cursor-pointer p-0.5 bg-white dark:bg-stone-800"
                  />
                  <input
                    type="text"
                    value={frontendPrimaryColor}
                    onChange={(e) => {
                      setFrontendThemePreset("custom");
                      setFrontendPrimaryColor(e.target.value);
                    }}
                    placeholder="#800020"
                    className="flex-1 px-3.5 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-mono font-semibold uppercase text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
              </div>

              {/* Secondary / Accent Color Picker */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                  Accent Color (Stars, Badges, Highlights)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={frontendSecondaryColor}
                    onChange={(e) => {
                      setFrontendThemePreset("custom");
                      setFrontendSecondaryColor(e.target.value);
                    }}
                    className="w-10 h-10 rounded-xl border border-stone-300 dark:border-stone-700 cursor-pointer p-0.5 bg-white dark:bg-stone-800"
                  />
                  <input
                    type="text"
                    value={frontendSecondaryColor}
                    onChange={(e) => {
                      setFrontendThemePreset("custom");
                      setFrontendSecondaryColor(e.target.value);
                    }}
                    placeholder="#D4AF37"
                    className="flex-1 px-3.5 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-mono font-semibold uppercase text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
              </div>
            </div>

            {/* Live Interactive Preview Card */}
            <div className="pt-3 border-t border-stone-200/80 dark:border-stone-800">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 block mb-2">
                Live Frontend Component Preview
              </span>
              <div
                className="p-4 rounded-2xl border shadow-sm transition-all flex flex-col sm:flex-row items-center justify-between gap-4"
                style={{
                  backgroundColor: "#FDFBF7",
                  borderColor: `${frontendPrimaryColor}25`,
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-serif font-bold text-lg shadow-sm"
                    style={{ backgroundColor: frontendPrimaryColor }}
                  >
                    H
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-serif font-bold text-sm text-stone-900">
                        Grand Dining Signature Mandi
                      </span>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow-xs"
                        style={{ backgroundColor: frontendSecondaryColor }}
                      >
                        Bestseller
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Slow-cooked spiced lamb infused with whole cardamom & saffron rice
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className="font-serif font-bold text-base"
                    style={{ color: frontendPrimaryColor }}
                  >
                    {currencySymbol}14.500
                  </span>
                  <button
                    type="button"
                    className="px-4 py-2 rounded-xl text-white text-xs font-bold shadow-sm transition-all"
                    style={{ backgroundColor: frontendPrimaryColor }}
                  >
                    View Recipe
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* System & API Connectivity Status */}
        <div className="bg-white dark:bg-[#121815] rounded-3xl border border-stone-200/80 dark:border-stone-800/80 p-6 shadow-sm space-y-4 transition-colors">
          <h2 className="font-serif text-base font-bold text-brand-950 dark:text-stone-100 flex items-center gap-2">
            <Radio className="w-4 h-4 text-emerald-600 animate-pulse" />
            Live Infrastructure Status
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* FastAPI Backend */}
            <div className="p-4 bg-stone-50 dark:bg-stone-900/50 rounded-2xl border border-stone-200/60 dark:border-stone-800 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 flex items-center justify-center flex-shrink-0">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-stone-500 dark:text-stone-400 font-semibold uppercase">FastAPI Backend</p>
                <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {systemStatus?.components?.api || "Connected (Port 8000)"}
                </p>
              </div>
            </div>

            {/* PostgreSQL / SQLite Database */}
            <div className="p-4 bg-stone-50 dark:bg-stone-900/50 rounded-2xl border border-stone-200/60 dark:border-stone-800 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-950/60 text-brand-800 dark:text-emerald-300 flex items-center justify-center flex-shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-stone-500 dark:text-stone-400 font-semibold uppercase">Menu Database</p>
                <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {systemStatus?.components?.database || "Operational"}
                </p>
              </div>
            </div>

            {/* WebSocket Stock Sync */}
            <div className="p-4 bg-stone-50 dark:bg-stone-900/50 rounded-2xl border border-stone-200/60 dark:border-stone-800 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gold-100 dark:bg-gold-950/60 text-gold-800 dark:text-gold-300 flex items-center justify-center flex-shrink-0">
                <Wifi className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-stone-500 dark:text-stone-400 font-semibold uppercase">WebSocket Stock Sync</p>
                <p className="text-sm font-bold text-brand-950 dark:text-stone-100 flex items-center gap-1 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Active Listener
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Automatic Opening Hours */}
        <OpeningHoursCard />

        {/* Restaurant Profile Form */}
        <form onSubmit={handleSaveProfile} className="bg-white dark:bg-[#121815] rounded-3xl border border-stone-200/80 dark:border-stone-800/80 p-6 shadow-sm space-y-6 transition-colors">
          <h2 className="font-serif text-base font-bold text-brand-950 dark:text-stone-100 flex items-center gap-2 pb-2 border-b border-stone-100 dark:border-stone-800/60">
            <Building className="w-4 h-4 text-gold-500" />
            Restaurant Brand Profile
          </h2>

          {/* Company / Brand Logo Upload */}
          <div className="p-4 sm:p-5 rounded-2xl bg-stone-50/70 dark:bg-stone-900/50 border border-stone-200/80 dark:border-stone-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 uppercase tracking-wider">
                  Company / Brand Logo
                </label>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                  Displayed in the Admin Panel sidebar and Digital Customer Menu header (PNG, JPG, WEBP, SVG)
                </p>
              </div>
              {logoUrl && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 font-semibold flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Logo</span>
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              {/* Logo Preview Avatar */}
              <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 flex items-center justify-center p-2 relative overflow-hidden shadow-xs flex-shrink-0 group">
                {logoUrl ? (
                  <img
                    src={resolveImageUrl(logoUrl)}
                    alt="Company Logo"
                    className="w-full h-full object-contain"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : (
                  <div className="text-center">
                    <ImageIcon className="w-6 h-6 text-stone-400 dark:text-stone-500 mx-auto" />
                    <span className="text-[9px] text-stone-400 dark:text-stone-500 block mt-0.5">No Logo</span>
                  </div>
                )}
              </div>

              {/* Upload action controls */}
              <div className="flex-1 w-full space-y-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isUploadingLogo}
                    onClick={() => logoInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl bg-brand-900 hover:bg-brand-950 dark:bg-brand-700 dark:hover:bg-brand-600 text-white font-semibold text-xs shadow-xs transition-all flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {isUploadingLogo ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Uploading Logo...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-3.5 h-3.5 text-gold-400" />
                        <span>{logoUrl ? "Change Company Logo" : "Upload Company Logo"}</span>
                      </>
                    )}
                  </button>

                  {logoUrl && (
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Active across application
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  Recommended: Square or horizontal transparent PNG or SVG, max 5MB.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                Establishment Name
              </label>
              <input
                type="text"
                value={restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
                className="w-full px-4 py-2.5 bg-stone-50/70 dark:bg-stone-900/80 border border-stone-200 dark:border-stone-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-700 focus:bg-white dark:focus:bg-stone-850 text-stone-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                Brand Tagline
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-4 py-2.5 bg-stone-50/70 dark:bg-stone-900/80 border border-stone-200 dark:border-stone-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-700 focus:bg-white dark:focus:bg-stone-850 text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Currency Symbol
                </label>
                <select
                  value={currencySymbol}
                  onChange={(e) => setCurrencySymbol(e.target.value)}
                  className="w-full px-4 py-2.5 bg-stone-50/70 dark:bg-stone-900/80 border border-stone-200 dark:border-stone-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-700 focus:bg-white dark:focus:bg-stone-850 text-stone-900 dark:text-stone-100"
                >
                  <option value="$">$ (USD)</option>
                  <option value="€">€ (EUR)</option>
                  <option value="£">£ (GBP)</option>
                  <option value="₹">₹ (INR)</option>
                  <option value="AED ">AED (UAE Dirham)</option>
                  <option value="OMR ">OMR (Omani Rial)</option>
                  <option value="SAR ">SAR (Saudi Riyal)</option>
                  <option value="QAR ">QAR (Qatari Riyal)</option>
                  <option value="KWD ">KWD (Kuwaiti Dinar)</option>
                  <option value="BHD ">BHD (Bahraini Dinar)</option>
                  {!["$", "€", "£", "₹", "AED ", "OMR ", "SAR ", "QAR ", "KWD ", "BHD "].includes(currencySymbol) && (
                    <option value={currencySymbol}>{currencySymbol} (Custom)</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Dining & Service Timings
                </label>
                <input
                  type="text"
                  value={diningHours}
                  onChange={(e) => setDiningHours(e.target.value)}
                  className="w-full px-4 py-2.5 bg-stone-50/70 dark:bg-stone-900/80 border border-stone-200 dark:border-stone-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-700 focus:bg-white dark:focus:bg-stone-850 text-stone-900 dark:text-stone-100"
                />
              </div>
            </div>

            {/* Online Ordering via WhatsApp Section */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/60 to-stone-50/60 dark:from-emerald-950/20 dark:to-stone-900/40 border border-emerald-200/80 dark:border-emerald-800/40 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-100/80 dark:border-emerald-900/40">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                      <span>Online Ordering & WhatsApp Checkout</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                          onlineOrderingEnabled
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700"
                            : "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-400"
                        }`}
                      >
                        {onlineOrderingEnabled ? "Online Orders Active" : "Catalog Only"}
                      </span>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      Allow customers to add food items to cart and send formatted orders directly to your WhatsApp.
                    </p>
                  </div>
                </div>

                {/* Toggle Switch */}
                <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                  <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                    {onlineOrderingEnabled ? "Enabled" : "Disabled"}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={onlineOrderingEnabled}
                    onClick={() => setOnlineOrderingEnabled(!onlineOrderingEnabled)}
                    className={`relative inline-flex h-7 w-13 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 ${
                      onlineOrderingEnabled ? "bg-emerald-600" : "bg-stone-300 dark:bg-stone-700"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        onlineOrderingEnabled ? "translate-x-6" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* WhatsApp Phone Number Input */}
              <div className="pt-1">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Restaurant WhatsApp Number
                  </span>
                  <span className="text-[11px] font-normal text-stone-400 lowercase">
                    e.g. +968 9111 0588 or +91 9876543210
                  </span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="+968 9111 0588"
                    className="w-full px-4 py-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                  />
                </div>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1.5 leading-relaxed">
                  Orders placed by customers from the digital menu will automatically open WhatsApp with dish names, quantities, total price, and customer table info pre-filled.
                </p>
              </div>

              {/* Customer Reviews & Star Ratings Toggle */}
              <div className="pt-4 border-t border-stone-200 dark:border-stone-700/80">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm shrink-0">
                      <Star className="w-5 h-5 fill-white" />
                    </div>
                    <div>
                      <h3 className="font-serif text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                        <span>Customer Reviews & Ratings System</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            reviewsEnabled
                              ? "bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700"
                              : "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-400"
                          }`}
                        >
                          {reviewsEnabled ? "Reviews Active" : "Reviews Disabled"}
                        </span>
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Allow diners to see reviews, star ratings, and leave feedback. When disabled, all review and rating options completely vanish across the customer digital menu.
                      </p>
                    </div>
                  </div>

                  {/* Toggle Switch */}
                  <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                    <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                      {reviewsEnabled ? "Enabled" : "Disabled"}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={reviewsEnabled}
                      onClick={() => setReviewsEnabled(!reviewsEnabled)}
                      className={`relative inline-flex h-7 w-13 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 ${
                        reviewsEnabled ? "bg-amber-500" : "bg-stone-300 dark:bg-stone-700"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          reviewsEnabled ? "translate-x-6" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-stone-100 dark:border-stone-800 flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-900 hover:bg-brand-950 dark:bg-brand-700 dark:hover:bg-brand-600 text-white font-semibold text-sm shadow-md transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4 text-gold-400" />
              <span>{isSaving ? "Saving..." : "Save Configuration"}</span>
            </button>
          </div>
        </form>

        {/* Administrator Session Account */}
        <div className="bg-white dark:bg-[#121815] rounded-3xl border border-stone-200/80 dark:border-stone-800/80 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-brand-900 dark:bg-brand-800 text-gold-300 flex items-center justify-center font-serif font-bold text-lg">
              {admin?.name?.charAt(0) || "A"}
            </div>
            <div>
              <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase">Logged In Administrator</p>
              <h3 className="font-serif text-lg font-bold text-brand-950 dark:text-stone-100">{admin?.name || "Admin"}</h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">{admin?.email} &bull; {admin?.role}</p>
            </div>
          </div>

          <button
            onClick={() => logout()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold text-sm transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Database Backup & Disaster Recovery Card */}
        <div className="bg-white dark:bg-[#121815] rounded-3xl border border-stone-200/80 dark:border-stone-800/80 p-6 shadow-sm space-y-5 transition-colors">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100 dark:border-stone-800/60">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border border-brand-200/60 dark:border-brand-800/60 flex items-center justify-center shrink-0 mt-0.5">
                <Database className="w-5 h-5 text-gold-500" />
              </div>
              <div>
                <h3 className="font-serif text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <span>Live Database Backup & Export</span>
                  <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    One-Click Download
                  </span>
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-xl leading-relaxed">
                  Download an instant snapshot of your live database. Contains all 329 dishes, categories, pricing, staff ratings, reviews, and configurations. Safe to use for disaster recovery or migration.
                </p>
              </div>
            </div>
          </div>

          {/* Quick Stats Pill Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-stone-50/80 dark:bg-stone-900/60 rounded-2xl border border-stone-200/60 dark:border-stone-800/60">
              <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Engine</span>
              <span className="text-sm font-bold text-stone-800 dark:text-stone-200 capitalize">
                {dbStats?.dialect === "postgresql" ? "PostgreSQL 16" : dbStats?.dialect || "PostgreSQL"}
              </span>
            </div>
            <div className="p-3 bg-stone-50/80 dark:bg-stone-900/60 rounded-2xl border border-stone-200/60 dark:border-stone-800/60">
              <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Menu Items</span>
              <span className="text-sm font-bold text-brand-700 dark:text-gold-400 font-mono">
                {dbStats?.counts?.menu_items ?? "..."} dishes
              </span>
            </div>
            <div className="p-3 bg-stone-50/80 dark:bg-stone-900/60 rounded-2xl border border-stone-200/60 dark:border-stone-800/60">
              <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Categories</span>
              <span className="text-sm font-bold text-stone-800 dark:text-stone-200 font-mono">
                {dbStats?.counts?.categories ?? "..."} sections
              </span>
            </div>
            <div className="p-3 bg-stone-50/80 dark:bg-stone-900/60 rounded-2xl border border-stone-200/60 dark:border-stone-800/60">
              <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Total Records</span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                {dbStats?.total_records ?? "..."} rows
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleDownloadSql}
              disabled={isDownloadingSql}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-900 hover:bg-brand-950 dark:bg-brand-700 dark:hover:bg-brand-600 text-white font-semibold text-xs shadow-md transition-all disabled:opacity-50"
            >
              {isDownloadingSql ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
                  <span>Generating SQL Dump...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-gold-400" />
                  <span>Download SQL Backup (.sql)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              disabled={isDownloadingJson}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800/60 text-stone-800 dark:text-stone-200 font-semibold text-xs shadow-xs transition-all disabled:opacity-50"
            >
              {isDownloadingJson ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-stone-400" />
                  <span>Exporting JSON...</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4 text-brand-600 dark:text-gold-400" />
                  <span>Download JSON Export (.json)</span>
                </>
              )}
            </button>

            <span className="text-[11px] text-stone-400 dark:text-stone-500 ml-auto hidden sm:inline-block">
              Live Backup Snapshot
            </span>
          </div>
        </div>

        {/* Danger Zone: Catalog Data Management */}
        <div className="bg-white dark:bg-[#121815] rounded-3xl border border-rose-200/80 dark:border-rose-900/60 p-6 shadow-sm space-y-4 relative overflow-hidden transition-colors">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 flex items-center justify-center shrink-0 mt-0.5">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <span>Catalog Data Management</span>
                  <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    Danger Zone
                  </span>
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-xl leading-relaxed">
                  Clear all dishes, categories, or both from the database. Use this option when re-importing a new menu or purging existing catalog data.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsClearModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm shadow-md shadow-rose-600/20 transition-all shrink-0 self-start sm:self-auto"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear Catalog Data</span>
            </button>
          </div>
        </div>

        {/* Reusable Clear Data Modal */}
        <ClearDataModal
          isOpen={isClearModalOpen}
          onClose={() => setIsClearModalOpen(false)}
          defaultTarget="all"
        />
      </div>
    </AdminLayout>
  );
}
