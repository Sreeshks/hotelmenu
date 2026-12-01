import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

export function resolveImageUrl(url?: string | null): string {
  if (!url) return "/placeholder-dish.jpg";
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  // Remove leading slash if both have it
  const cleanPath = url.startsWith("/") ? url : `/${url}`;
  return `${BACKEND_URL}${cleanPath}`;
}

export function formatPrice(amount: number, currency?: string): string {
  const curr = currency || "OMR ";
  const is3Decimals = curr.trim() === "OMR" || curr.trim() === "BHD" || curr.trim() === "KWD";
  const formattedNum = Number(amount).toFixed(is3Decimals ? 3 : 2);
  const cleanCurrency = curr.endsWith(" ") || curr.length === 1 ? curr : `${curr} `;
  return `${cleanCurrency}${formattedNum}`;
}

export const formatCurrency = formatPrice;

export function formatDate(dateString: string): string {
  try {
    const d = new Date(dateString);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateString;
  }
}

/**
 * Returns or generates a persistent anonymous customer identifier for review submissions
 */
export function getCustomerIdentifier(): string {
  if (typeof window === "undefined") return "guest-web-client";
  const KEY = "hotel_menu_customer_uid";
  let uid = localStorage.getItem(KEY);
  if (!uid) {
    uid = `guest_${Math.random().toString(36).substring(2, 10)}_${Date.now().toString(36)}`;
    localStorage.setItem(KEY, uid);
  }
  return uid;
}


/** "15:00" → "3:00 PM"; "00:00"/"24:00" → "12:00 AM" */
export function formatClock(hhmm?: string | null): string {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h)) return hhmm;
  const hour = h % 24;
  const suffix = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${suffix}` : `${h12} ${suffix}`;
}

/** Overlay text for an unavailable dish: timing reason if any, else sold out. */
export function unavailableLabel(
  item: { schedule_status?: string | null; available_from?: string | null },
  short = false
): string {
  if (item.schedule_status === "closed") {
    return item.available_from ? `Opens ${formatClock(item.available_from)}` : "Closed now";
  }
  if (item.schedule_status === "outside_hours") {
    return item.available_from ? `From ${formatClock(item.available_from)}` : "Not served now";
  }
  return short ? "Sold Out" : "Sold Out Today";
}
