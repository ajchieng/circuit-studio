import { isTauri } from "@tauri-apps/api/core";
import { version } from "../package.json";
export const native = isTauri();
const mac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
/** A shortcut as the platform writes it: ⇧⌘Z on a Mac, Ctrl+Shift+Z elsewhere. */
export function shortcut(key: string, shift = false) {
  return mac
    ? `${shift ? "⇧" : ""}⌘${key}`
    : `Ctrl+${shift ? "Shift+" : ""}${key}`;
}
/** The Shift key's name, for hints such as "Shift + click". */
export const shiftKey = mac ? "⇧" : "Shift";
/**
 * Browsers keep ⌘N / Ctrl+N (a new window) for themselves, so the web app
 * advertises its New shortcut only on the desktop.
 */
export const newShortcut = native ? shortcut("N") : null;
const projectFilters = [
  { name: "Circuit Studio project", extensions: ["json"] },
];
export async function openProject(): Promise<{
  text: string;
  path: string;
} | null> {
  if (native) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const { readTextFile } = await import("@tauri-apps/plugin-fs");
    const path = await open({
      multiple: false,
      directory: false,
      filters: projectFilters,
    });
    return path ? { text: await readTextFile(path), path } : null;
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async () => {
      const file = input.files?.[0];
      resolve(file ? { text: await file.text(), path: file.name } : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}
export async function saveText(
  text: string,
  suggested: string,
  path: string | null,
  project: boolean,
): Promise<string | null> {
  if (native) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeTextFile } = await import("@tauri-apps/plugin-fs");
    if (path)
      try {
        await writeTextFile(path, text);
        return path;
      } catch {
        // The app can write only where the user picked a file in this
        // session, so a drawing recovered from an earlier session (or a
        // file that has moved) needs the Save dialog.
      }
    const target = await save({
      defaultPath: path ?? suggested,
      filters: project
        ? projectFilters
        : [{ name: "LaTeX document", extensions: ["tex"] }],
    });
    if (!target) return null;
    await writeTextFile(target, text);
    return target;
  }
  const blob = new Blob([text], {
    type: project ? "application/json" : "text/plain",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = suggested;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return suggested;
}
/** Save an exported image: a Save dialog on the desktop, a download on the web. */
export async function saveBinary(
  data: Uint8Array,
  suggested: string,
  format: { name: string; extension: string; type: string },
): Promise<string | null> {
  if (native) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeFile } = await import("@tauri-apps/plugin-fs");
    const target = await save({
      defaultPath: suggested,
      filters: [{ name: format.name, extensions: [format.extension] }],
    });
    if (!target) return null;
    await writeFile(target, data);
    return target;
  }
  const url = URL.createObjectURL(
    new Blob([data as Uint8Array<ArrayBuffer>], { type: format.type }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = suggested;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return suggested;
}
export async function copyText(text: string) {
  if (native) {
    const { writeText } = await import("@tauri-apps/plugin-clipboard-manager");
    await writeText(text);
  } else await navigator.clipboard.writeText(text);
}
export async function readText(): Promise<string> {
  if (native) {
    const { readText } = await import("@tauri-apps/plugin-clipboard-manager");
    return readText();
  }
  return navigator.clipboard.readText();
}
export async function setupNativeMenu(
  action: (name: string) => void,
): Promise<() => void> {
  if (!native) return () => {};
  const { Menu } = await import("@tauri-apps/api/menu");
  const item = (id: string, text: string, accelerator?: string) => ({
    id,
    text,
    accelerator,
    action: () => action(id),
  });
  const menu = await Menu.new({
    items: [
      {
        text: "Circuit Studio",
        items: [
          {
            item: {
              About: {
                name: "Circuit Studio",
                version,
                comments: "Draw circuits. Export LaTeX.",
              },
            },
            text: "About Circuit Studio",
          },
          { item: "Separator" },
          { item: "Hide" },
          { item: "HideOthers" },
          { item: "ShowAll" },
          { item: "Separator" },
          item("quit", "Quit Circuit Studio", "CmdOrCtrl+Q"),
        ],
      },
      {
        text: "File",
        items: [
          item("new", "New Circuit", "CmdOrCtrl+N"),
          item("open", "Open…", "CmdOrCtrl+O"),
          { item: "Separator" },
          item("save", "Save", "CmdOrCtrl+S"),
          item("saveAs", "Save As…", "CmdOrCtrl+Shift+S"),
          { item: "Separator" },
          item("export", "Export LaTeX…", "CmdOrCtrl+E"),
          item("close", "Close Window", "CmdOrCtrl+W"),
        ],
      },
      {
        text: "Edit",
        items: [
          item("undo", "Undo", "CmdOrCtrl+Z"),
          item("redo", "Redo", "CmdOrCtrl+Shift+Z"),
          { item: "Separator" },
          // The built-in items keep text fields working; on the canvas they
          // reach the page as copy/cut/paste events.
          { item: "Cut" },
          { item: "Copy" },
          { item: "Paste" },
          item("selectAll", "Select All", "CmdOrCtrl+A"),
          { item: "Separator" },
          item("duplicate", "Duplicate Selection", "CmdOrCtrl+D"),
          item("rotate", "Rotate Component"),
          item("mirror", "Mirror Component"),
          item("delete", "Delete Selection"),
        ],
      },
      {
        text: "View",
        items: [
          item("fit", "Fit Circuit", "CmdOrCtrl+0"),
          item("zoomIn", "Zoom In"),
          item("zoomOut", "Zoom Out"),
        ],
      },
      {
        text: "Help",
        items: [
          item("help", "Drawing Guide"),
          item("examples", "Example Circuits"),
        ],
      },
    ],
  });
  await menu.setAsAppMenu();
  return () => {
    void menu.close();
  };
}
