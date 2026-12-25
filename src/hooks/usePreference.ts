import { useState } from "react";

/**
 * A yes/no setting kept in this browser or app between sessions. It is a
 * preference, not part of any drawing, so it never marks a file as edited.
 */
export function usePreference(name: string, fallback: boolean) {
  const key = `circuit-studio:${name}`;
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored === null ? fallback : stored === "true";
    } catch {
      return fallback;
    }
  });
  const update = (next: boolean) => {
    setValue(next);
    try {
      localStorage.setItem(key, String(next));
    } catch {
      // Storage can be full or blocked; the choice still holds this session.
    }
  };
  return [value, update] as const;
}
