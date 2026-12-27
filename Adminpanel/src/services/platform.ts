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
