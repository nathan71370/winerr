import { redirect } from "next/navigation";
import { auth } from "@/auth/session";

// Returns the acting user's id, or redirects to /login (which hands over to
// the sign-in service). Use in every server
// action / query that must be scoped to the current user.
export async function requireUserId(): Promise<string> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) redirect("/login");
  return id;
}
