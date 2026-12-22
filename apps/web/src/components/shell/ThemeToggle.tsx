"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { THEME_KEY } from "@/lib/theme";

const themeEvent = "ginga:theme";

function isDark() {
  return document.documentElement.dataset.theme === "dark";
}

function updatePage(dark: boolean) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  window.dispatchEvent(new Event(themeEvent));
}

function subscribe(notify: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_KEY || event.key === null) {
      updatePage(event.newValue === "dark");
    }
  };
  window.addEventListener(themeEvent, notify);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(themeEvent, notify);
    window.removeEventListener("storage", onStorage);
  };
}

function toggle() {
  const dark = !isDark();
  updatePage(dark);
  try {
    window.localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  } catch {
    // Com o armazenamento bloqueado, o tema permanece até recarregar a página.
  }
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  return (
    <button
      className="ginga-theme"
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Modo escuro"
      title={dark ? "Usar tema claro" : "Usar tema escuro"}
      onClick={toggle}
    >
      <Moon size={19} strokeWidth={1.8} aria-hidden="true" />
      <Sun size={20} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}
