/**
 * `HOME_URL` is the address of a start page listing the apps: the header gets
 * a home button leading there. No button without it. Anything but an http(s)
 * address is refused when the server starts.
 */
export function homeUrlFrom(env: Record<string, string | undefined>): string | null {
  const url = env.HOME_URL?.trim();
  if (!url) return null;
  if (!/^https?:\/\//i.test(url)) throw new Error(`HOME_URL=${url} is not an http(s) address`);
  return url;
}

export const homeUrl = (): string | null => homeUrlFrom(process.env);
