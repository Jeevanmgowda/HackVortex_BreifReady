"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import type { ThemePreference } from "@/lib/theme";
import { cn } from "@/lib/utils";

const THEME_OPTIONS: readonly {
  id: ThemePreference;
  label: string;
  Icon: typeof Sun;
}[] = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "system", label: "System", Icon: Monitor },
];

export function ThemeToggle() {
  const { preference, mounted, setPreference } = useTheme();
  const activePref = mounted ? preference : "system";

  return (
    <div
      role="radiogroup"
      aria-label="Theme preference"
      data-testid="theme-toggle"
      className="inline-flex rounded-lg border border-border bg-surface-secondary p-1"
    >
      {THEME_OPTIONS.map(({ id, label, Icon }) => {
        const isSelected = activePref === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={`${label} theme`}
            title={`${label} theme`}
            data-testid={`theme-${id}`}
            onClick={() => setPreference(id)}
            className={cn(
              "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors sm:px-3 sm:text-sm",
              isSelected
                ? "bg-primary text-primary-fg shadow-sm"
                : "text-text-main hover:bg-surface/80",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
