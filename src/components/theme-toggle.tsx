"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("recall-theme", next ? "dark" : "light");
    } catch {
      /* storage can be blocked */
    }
    setDark(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="btn btn-secondary"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      {dark ? <Sun size={16} /> : <Moon size={16} />}
      {compact ? null : <span>{dark ? "Light" : "Dark"}</span>}
    </button>
  );
}
