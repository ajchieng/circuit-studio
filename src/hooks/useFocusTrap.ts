import { useEffect } from "react";

/**
 * While `key` is non-null, keep Tab focus inside the topmost open dialog and
 * restore the previously focused element when it closes. Change `key` when a
 * different dialog opens on top.
 */
export function useFocusTrap(key: string | null) {
  useEffect(() => {
    if (!key) return;
    const prior = document.activeElement as HTMLElement | null;
    const containers = document.querySelectorAll<HTMLElement>(
      '[role="dialog"], [role="alertdialog"]',
    );
    const container = containers[containers.length - 1];
    if (!container) return;
    const controls = () => [
      ...container.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input, select, textarea, [tabindex="0"]',
      ),
    ];
    controls()[0]?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = controls(),
        first = items[0],
        last = items.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    container.addEventListener("keydown", trap);
    return () => {
      container.removeEventListener("keydown", trap);
      prior?.focus();
    };
  }, [key]);
}
