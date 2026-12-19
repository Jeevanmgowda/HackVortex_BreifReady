"use client";

import { useEffect, useId, useRef, useState } from "react";

// Chrome/Edge only; not in the DOM types yet.
type InstallPrompt = Event & { prompt: () => Promise<void> };
import type { Settings, Theme } from "@/lib/settings";

const THEMES: { value: Theme; label: string }[] = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "system", label: "Match my device" },
];
const TONES: { value: Settings["tone"]; label: string }[] = [
  { value: "friendly", label: "Friendly" },
  { value: "formal", label: "Formal" },
  { value: "whatsapp", label: "WhatsApp" },
];

function Choice<T extends string>({
  legend,
  hint,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  hint: string;
  name: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-ink">{legend}</legend>
      <p className="text-xs text-muted">{hint}</p>
      <div className="flex flex-wrap gap-1 rounded-full border border-line bg-canvas/60 p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-full px-3 text-sm font-semibold whitespace-nowrap has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-cyan ${value === o.value ? "bg-primary text-white" : "text-muted hover:text-ink"}`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              data-testid={`setting-${name}-${o.value}`}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Gear button plus a modal <dialog>: Esc closes it and focus stays inside while it is open. */
export default function SettingsDialog({
  settings,
  onChange,
  onClearAll,
}: {
  settings: Settings;
  onChange: (s: Settings) => void;
  onClearAll: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const keepId = useId();
  // Offered only where the browser supports installing; once installed, Android lists BriefReady in the share sheet.
  const [install, setInstall] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    const keep = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallPrompt);
    };
    const done = () => setInstall(null);
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        data-testid="settings-button"
        aria-label="Settings"
        title="Settings"
        onClick={() => ref.current?.showModal()}
        className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-canvas"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>

      <dialog
        ref={ref}
        aria-labelledby={titleId}
        data-testid="settings-dialog"
        onClick={(e) => e.target === ref.current && ref.current?.close()}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-[24px] border border-line bg-surface p-0 text-ink shadow-lift backdrop:bg-black/60"
      >
        <div className="space-y-6 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id={titleId} className="text-xl font-bold">Settings</h2>
              <p className="mt-1 text-sm text-muted">Saved in this browser only.</p>
            </div>
            <button
              type="button"
              data-testid="settings-close"
              onClick={() => ref.current?.close()}
              className="-mr-2 -mt-1 inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink"
              aria-label="Close settings"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" className="size-5" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <Choice
            legend="Theme"
            hint="Match my device follows your phone or computer's light or dark setting."
            name="theme"
            options={THEMES}
            value={settings.theme}
            onChange={(theme) => onChange({ ...settings, theme })}
          />

          <Choice
            legend="Default message tone"
            hint="Used first for the questions you send and for change requests. You can still switch per message."
            name="tone"
            options={TONES}
            value={settings.tone}
            onChange={(tone) => onChange({ ...settings, tone })}
          />

          <div className="flex items-start justify-between gap-4">
            <div>
              <label htmlFor={keepId} className="text-sm font-semibold text-ink">Keep my last request in this browser</label>
              <p className="text-xs text-muted">
                Lets you restore it after a refresh. Turn off on a shared computer: nothing is saved and the saved request is removed.
              </p>
            </div>
            <input
              id={keepId}
              type="checkbox"
              role="switch"
              data-testid="setting-keep-draft"
              checked={settings.keepDraft}
              onChange={(e) => onChange({ ...settings, keepDraft: e.target.checked })}
              className="mt-1 size-5 shrink-0 cursor-pointer accent-primary"
            />
          </div>

          {install && (
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-ink">Install app</p>
                <p className="text-xs text-muted">Then share a WhatsApp message to BriefReady.</p>
              </div>
              <button
                type="button"
                data-testid="settings-install"
                onClick={() => void install.prompt().finally(() => setInstall(null))}
                className="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border border-line px-5 text-sm font-semibold hover:bg-canvas"
              >
                Install
              </button>
            </div>
          )}

          <div className="space-y-2 border-t border-line pt-5">
            <p className="text-sm font-semibold text-ink">Clear this device</p>
            <p className="text-xs text-muted">
              Removes the saved request and these settings from this browser. Client links you created stay until you delete them or they expire.
            </p>
            <button
              type="button"
              data-testid="settings-clear"
              onClick={() => {
                if (window.confirm("Remove the saved request and your settings from this browser?")) onClearAll();
              }}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-bad/60 px-5 text-sm font-semibold text-bad hover:bg-bad-bg"
            >
              Clear everything saved here
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
