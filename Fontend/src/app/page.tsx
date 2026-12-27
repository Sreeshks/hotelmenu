import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LandingPage } from "@/components/landing/LandingPage";
import { PRODUCT_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `${PRODUCT_NAME} — Digital QR Menu for Restaurants`,
  description: "Create a beautiful QR menu, update dishes and stock live, set timings, and give your staff their own logins.",
};

interface RootPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function RootPage({ searchParams }: RootPageProps) {
  const params = await searchParams;
  // Old printed QR codes pointing at /?token=... keep opening their menu
  if (params?.token) redirect(`/menu/${params.token}`);
  return <LandingPage />;
}
