import { Nav } from "@/components/Nav";

/** The signed-in shell: side menu (bottom tab bar on phones) and the scrolling page. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <Nav />
      <main className="main">{children}</main>
    </div>
  );
}
