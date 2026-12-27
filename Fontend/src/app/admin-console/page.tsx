import { redirect } from "next/navigation";
import { ADMIN_APP_URL } from "@/lib/constants";

// qr4.food/admin-console → platform console in the admin app
export default function AdminConsoleRedirect() {
  redirect(`${ADMIN_APP_URL}/console`);
}
