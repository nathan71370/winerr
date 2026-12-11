"use client";

import { useState, useTransition } from "react";
import { createMcpTokenAction, revokeMcpTokenAction } from "@/mcp/actions";
import { useT } from "@/i18n/client";

export function McpToken({ url, exists, createdAt, lastUsedAt }: { url: string; exists: boolean; createdAt: string | null; lastUsedAt: string | null }) {
  const t = useT();
  const s = t.settings;
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  const create = () => {
    if (exists && !window.confirm(s.mcpConfirmRenew)) return;
    start(async () => { setCopied(false); setToken((await createMcpTokenAction()).token); });
  };
  const revoke = () => {
    if (!window.confirm(s.mcpConfirmRevoke)) return;
    start(async () => { await revokeMcpTokenAction(); setToken(null); });
  };

  return (
    <section className="surface-block" style={{ display: "grid", gap: 12 }}>
      <p className="small muted">{s.mcpHint}</p>
      <p className="small"><span className="muted">{s.mcpUrl} : </span><code>{url}</code></p>
      {token && (
        <>
          <code className="token">{token}</code>
          <div className="row-between">
            <span className="small" style={{ fontWeight: 600 }}>{s.mcpOnce}</span>
            <button type="button" className="btn btn-sm" onClick={() => navigator.clipboard.writeText(token).then(() => setCopied(true))}>{copied ? s.copied : s.copy}</button>
          </div>
        </>
      )}
      <p className="small muted">
        {exists && createdAt ? `${s.mcpCreated(createdAt)} ${lastUsedAt ? s.mcpUsed(lastUsedAt) : s.mcpNeverUsed}` : s.mcpNone}
      </p>
      <div className="row-between">
        <button type="button" className={exists ? "btn btn-quiet" : "btn"} disabled={pending} onClick={create}>{exists ? s.mcpRenew : s.mcpCreate}</button>
        {exists && <button type="button" className="link danger" disabled={pending} onClick={revoke}>{s.mcpRevoke}</button>}
      </div>
    </section>
  );
}
