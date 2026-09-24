import { redirect } from "next/navigation";
import { auth } from "@/auth/session";

export default async function Home() {
  const session = await auth();
  redirect(session ? "/cellar" : "/login");
}
