import { Nav } from "@/components/Nav";
import { HomeUrlProvider } from "@/components/TopTools";
import { homeUrl } from "@/home-url";

/** The signed-in shell: side menu (bottom tab bar on phones) and the scrolling page. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <Nav />
      {/* HOME_URL is read here, on the server at request time, for the header tools of every page. */}
      <HomeUrlProvider href={homeUrl()}>
        <main className="main">{children}</main>
      </HomeUrlProvider>
    </div>
  );
}
