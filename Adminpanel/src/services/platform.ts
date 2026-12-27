import api from "@/lib/api";
import { Admin, ApiResponse } from "@/types";

export interface RestaurantUsage {
  products: number;
  categories: number;
  banners: number;
  team: number;
}

export interface PlatformRestaurant {
  id: number;
  name: string;
  slug: string;
  phone?: string | null;
  is_active: boolean;
  created_at: string;
  owner_name?: string | null;
  owner_email?: string | null;
  usage: RestaurantUsage;
  max_products: number | null;
  max_categories: number | null;
  max_banners: number | null;
  max_team_members: number | null;
}

export interface PlatformStats {
  restaurants: number;
  active_restaurants: number;
  blocked_restaurants: number;
  logins: number;
  dishes: number;
}

export type RestaurantPatch = Partial<
  Pick<PlatformRestaurant, "is_active" | "max_products" | "max_categories" | "max_banners" | "max_team_members">
>;

export const platformService = {
  async stats(): Promise<PlatformStats> {
    return (await api.get<ApiResponse<PlatformStats>>("/platform/stats")).data.data;
  },
  async restaurants(q?: string): Promise<PlatformRestaurant[]> {
    return (await api.get<ApiResponse<PlatformRestaurant[]>>("/platform/restaurants", { params: q ? { q } : {} })).data.data;
  },
  async create(data: { restaurant_name: string; name: string; email: string; password: string; phone?: string }): Promise<PlatformRestaurant> {
    return (await api.post<ApiResponse<PlatformRestaurant>>("/platform/restaurants", data)).data.data;
  },
  async update(id: number, patch: RestaurantPatch): Promise<PlatformRestaurant> {
    return (await api.patch<ApiResponse<PlatformRestaurant>>(`/platform/restaurants/${id}`, patch)).data.data;
  },
  async users(id: number): Promise<Admin[]> {
    return (await api.get<ApiResponse<Admin[]>>(`/platform/restaurants/${id}/users`)).data.data;
  },
  async setUserActive(id: number, is_active: boolean): Promise<Admin> {
    return (await api.patch<ApiResponse<Admin>>(`/platform/users/${id}`, { is_active })).data.data;
  },
};

export interface RequestComment {
  id: number;
  body: string;
  author_name?: string | null;
  created_at: string;
}

export interface PlatformRequest {
  id: number;
  kind: "new_account" | "requirement";
  status: "pending" | "approved" | "rejected" | "done";
  title?: string | null;
  restaurant_name?: string | null;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  notes?: string | null;
  restaurant_id?: number | null;
  created_by_name?: string | null;
  created_by_id?: number | null;
  reviewed_by_name?: string | null;
  review_note?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  comments: RequestComment[];
  temporary_password?: string | null;
}

export interface RequestInput {
  kind: "new_account" | "requirement";
  title?: string;
  restaurant_name?: string;
  contact_name?: string;
  contact_email?: string;
  contact_phone?: string;
  notes?: string;
  restaurant_id?: number;
}

export const requestService = {
  async list(status?: string): Promise<PlatformRequest[]> {
    return (await api.get<ApiResponse<PlatformRequest[]>>("/platform/requests", { params: status ? { status } : {} })).data.data;
  },
  async summary(): Promise<{ pending: number }> {
    return (await api.get<ApiResponse<{ pending: number }>>("/platform/requests/summary")).data.data;
  },
  async create(data: RequestInput): Promise<PlatformRequest> {
    return (await api.post<ApiResponse<PlatformRequest>>("/platform/requests", data)).data.data;
  },
  async comment(id: number, body: string): Promise<PlatformRequest> {
    return (await api.post<ApiResponse<PlatformRequest>>(`/platform/requests/${id}/comments`, { body })).data.data;
  },
  async review(id: number, action: "approve" | "reject" | "done", note?: string): Promise<PlatformRequest> {
    return (await api.post<ApiResponse<PlatformRequest>>(`/platform/requests/${id}/review`, { action, note })).data.data;
  },
  async restaurantOptions(): Promise<{ id: number; name: string }[]> {
    return (await api.get<ApiResponse<{ id: number; name: string }[]>>("/platform/restaurants/options")).data.data;
  },
};

export interface ConsoleUserInput {
  name: string;
  email: string;
  password: string;
  role: "sales" | "technical";
  permissions: string[];
}

export const consoleTeamService = {
  async list(): Promise<Admin[]> {
    return (await api.get<ApiResponse<Admin[]>>("/platform/team")).data.data;
  },
  async create(data: ConsoleUserInput): Promise<Admin> {
    return (await api.post<ApiResponse<Admin>>("/platform/team", data)).data.data;
  },
  async update(id: number, data: Partial<ConsoleUserInput> & { is_active?: boolean }): Promise<Admin> {
    return (await api.put<ApiResponse<Admin>>(`/platform/team/${id}`, data)).data.data;
  },
  async remove(id: number): Promise<void> {
    await api.delete(`/platform/team/${id}`);
  },
};

export const PLATFORM_PERMISSION_LABELS: Record<string, { label: string; hint: string }> = {
  "requests.create": { label: "Raise requests", hint: "New accounts and requirements" },
  "requests.view": { label: "See all requests", hint: "Otherwise only their own" },
  "requests.approve": { label: "Approve requests", hint: "Approve, reject, mark done" },
  "restaurants.manage": { label: "Manage restaurants", hint: "Create, block, set limits" },
  "users.manage": { label: "Manage console team", hint: "Add sales / technical users" },
};

export const ROLE_PRESETS: Record<"sales" | "technical", string[]> = {
  sales: ["requests.create"],
  technical: ["requests.view", "requests.approve", "restaurants.manage"],
};
