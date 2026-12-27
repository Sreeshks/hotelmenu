import { Admin } from "@/types";

export type Permission =
  | "dashboard"
  | "menu"
  | "categories"
  | "banners"
  | "offers"
  | "locations"
  | "staff"
  | "reviews"
  | "settings"
  | "team";

export const PERMISSION_LABELS: Record<Permission, { label: string; hint: string }> = {
  dashboard: { label: "Dashboard", hint: "Overview & stats" },
  menu: { label: "Menu Items", hint: "Add, edit dishes and stock" },
  categories: { label: "Categories", hint: "Create and order categories" },
  banners: { label: "Banners", hint: "Promotional banners" },
  offers: { label: "Offers & Combos", hint: "Daily offers and combos" },
  locations: { label: "QR Codes", hint: "Tables and QR menus" },
  staff: { label: "Waiters", hint: "Serving staff for reviews" },
  reviews: { label: "Reviews", hint: "Approve and hide reviews" },
  settings: { label: "Settings", hint: "Profile, theme, opening hours" },
  team: { label: "Team Logins", hint: "Add and manage logins" },
};

export const ALL_PERMISSIONS = Object.keys(PERMISSION_LABELS) as Permission[];

/** Which section each admin route belongs to */
const ROUTE_PERMISSIONS: [string, Permission][] = [
  ["/dashboard", "dashboard"],
  ["/menu", "menu"],
  ["/offers", "offers"],
  ["/categories", "categories"],
  ["/banners", "banners"],
  ["/staff", "staff"],
  ["/reviews", "reviews"],
  ["/locations", "locations"],
  ["/settings", "settings"],
  ["/team", "team"],
];

export function isOwner(admin: Admin | null | undefined): boolean {
  return !!admin && ["owner", "super_admin", "admin"].includes(admin.role);
}

export function hasPermission(admin: Admin | null | undefined, perm: Permission): boolean {
  if (!admin) return false;
  if (isOwner(admin)) return true;
  return (admin.permissions || []).includes(perm);
}

export function permissionForPath(pathname: string): Permission | null {
  const hit = ROUTE_PERMISSIONS.find(([prefix]) => pathname === prefix || pathname.startsWith(prefix + "/"));
  return hit ? hit[1] : null;
}

/** Where to land after login: the first section this member can open */
export function firstAllowedRoute(admin: Admin | null | undefined): string {
  if (admin && (admin.role === "sales" || admin.role === "technical")) return "/console";
  const hit = ROUTE_PERMISSIONS.find(([, perm]) => hasPermission(admin, perm));
  return hit ? hit[0] : "/no-access";
}
