"use client";

import { useActionState } from "react";
import { saveSettingsAction } from "@/settings/actions";
import { useT } from "@/i18n/client";

type SettingsState = { provider: "claude" | "mistral" | "gemini"; hasAnthropic: boolean; hasMistral: boolean; hasGemini: boolean; hasTavily: boolean };

export function SettingsForm({ state: initial }: { state: SettingsState }) {
  const t = useT();
  const s = t.settings;
  const [state, action, pending] = useActionState(saveSettingsAction, null);
  const keys = [
    { name: "anthropicApiKey", clear: "clearAnthropic", label: s.anthropicKey, has: initial.hasAnthropic, hint: s.anthropicHint, placeholder: "sk-ant-…" },
    { name: "mistralApiKey", clear: "clearMistral", label: s.mistralKey, has: initial.hasMistral, hint: "", placeholder: "…" },
    { name: "geminiApiKey", clear: "clearGemini", label: s.geminiKey, has: initial.hasGemini, hint: "", placeholder: "AIza…" },
    { name: "tavilyApiKey", clear: "clearTavily", label: s.tavilyKey, has: initial.hasTavily, hint: s.tavilyHint, placeholder: "tvly-…" },
  ];

  return (
    <form action={action} className="surface-block form">
      <p className="small muted">{s.aiHint}</p>
      <fieldset>
        <legend>{s.provider}</legend>
        <label className="radio"><input type="radio" name="aiProvider" value="claude" defaultChecked={initial.provider === "claude"} />{s.claude}</label>
        <label className="radio"><input type="radio" name="aiProvider" value="mistral" defaultChecked={initial.provider === "mistral"} />{s.mistral}</label>
        <label className="radio"><input type="radio" name="aiProvider" value="gemini" defaultChecked={initial.provider === "gemini"} />{s.gemini}</label>
      </fieldset>
      {keys.map((k) => (
        <div key={k.name} style={{ display: "grid", gap: 6 }}>
          <label><span>{k.label}</span>
            <input name={k.name} type="password" autoComplete="off" className="field" style={{ background: "var(--paper)" }} placeholder={k.has ? s.kept : k.placeholder} />
          </label>
          {k.hint && <span className="small muted">{k.hint}</span>}
          {k.has && <label className="check" style={{ display: "inline-flex" }}><input type="checkbox" name={k.clear} value="on" />{s.clear}</label>}
        </div>
      ))}
      {state && "error" in state && state.error && <p className="form-error" role="alert">{t.errors[state.error] ?? state.error}</p>}
      <div className="form-actions">
        <span className="ok" aria-live="polite">{state && "ok" in state && state.ok ? s.saved : ""}</span>
        <button className="btn" disabled={pending}>{pending ? "…" : s.save}</button>
      </div>
    </form>
  );
}
