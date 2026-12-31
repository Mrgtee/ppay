"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type ThemePreference = "system" | "light" | "dark";
type ResolvedTheme = "light" | "dark";
const storageKey = "ppay-theme";
const ThemeContext = createContext<{
  preference: ThemePreference;
  resolved: ResolvedTheme;
  setPreference: (value: ThemePreference) => void;
}>({
  preference: "system",
  resolved: "light",
  setPreference: () => {},
});

function valid(value: string | null): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>("system");
  const [resolved, setResolved] = useState<ResolvedTheme>("light");

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function sync() {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(storageKey);
      } catch {}
      const choice = valid(saved) ? saved : "system";
      const appearance =
        choice === "system" ? (media.matches ? "dark" : "light") : choice;
      document.documentElement.dataset.theme = appearance;
      document.documentElement.dataset.themePreference = choice;
      setPreference(choice);
      setResolved(appearance);
    }
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("storage", sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  function change(choice: ThemePreference) {
    const appearance =
      choice === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : choice;
    try {
      localStorage.setItem(storageKey, choice);
    } catch {}
    document.documentElement.dataset.theme = appearance;
    document.documentElement.dataset.themePreference = choice;
    setPreference(choice);
    setResolved(appearance);
  }

  return (
    <ThemeContext.Provider
      value={{ preference, resolved, setPreference: change }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeSelect() {
  const { preference, setPreference } = useTheme();
  return (
    <label className="theme-control">
      <span className="sr-only">Appearance</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      >
        <circle cx="12" cy="12" r="4" />
        <path
          d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"
          strokeLinecap="round"
        />
      </svg>
      <select
        aria-label="Appearance"
        value={preference}
        onChange={(event) => {
          if (valid(event.target.value)) setPreference(event.target.value);
        }}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
