import { cookies, headers } from "next/headers";
import { DICTS, LANG_COOKIE, pickLang, type Dict, type Lang } from "./dict";

export async function getLang(): Promise<Lang> {
  return pickLang((await cookies()).get(LANG_COOKIE)?.value, (await headers()).get("accept-language"));
}

export async function getT(): Promise<Dict> {
  return DICTS[await getLang()];
}
