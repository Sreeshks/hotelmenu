import api from "@/lib/api";
import { Admin, ApiResponse } from "@/types";

export interface TeamMemberInput {
  name: string;
  email: string;
  password: string;
  role: "owner" | "staff";
  permissions: string[];
}

export interface TeamMemberUpdate {
  name?: string;
  role?: "owner" | "staff";
  permissions?: string[];
  is_active?: boolean;
  password?: string;
}

export const teamService = {
  async list(): Promise<Admin[]> {
    return (await api.get<ApiResponse<Admin[]>>("/admin/team")).data.data;
  },
  async create(data: TeamMemberInput): Promise<Admin> {
    return (await api.post<ApiResponse<Admin>>("/admin/team", data)).data.data;
  },
  async update(id: number, data: TeamMemberUpdate): Promise<Admin> {
    return (await api.put<ApiResponse<Admin>>(`/admin/team/${id}`, data)).data.data;
  },
  async remove(id: number): Promise<void> {
    await api.delete(`/admin/team/${id}`);
  },
};
