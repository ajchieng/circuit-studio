import {
  Braces,
  ChevronDown,
  CircleDot,
  CircleHelp,
  CircuitBoard,
  FilePlus2,
  FlipHorizontal2,
  FolderOpen,
  Hand,
  MousePointer2,
  Redo2,
  RotateCw,
  Save,
  Type,
  Undo2,
  Waypoints,
} from "lucide-react";
import type { Tool } from "./Canvas";
import { IconButton } from "./IconButton";

export function TitleBar({
  title,
  dirty,
  hasPath,
  onExamples,
  onHelp,
}: {
  title: string;
  dirty: boolean;
  hasPath: boolean;
  onExamples: () => void;
  onHelp: () => void;
}) {
  return (
    <header className="titlebar">
      <div className="brand">
        <CircuitBoard size={21} />
        <span>Circuit Studio</span>
      </div>
      <div className="document-name">
        <span className={dirty ? "dirty-dot" : "saved-dot"} />
        <span>{title}</span>
        <span className="document-state">
          {dirty ? "Edited" : hasPath ? "Saved" : "New project"}
        </span>
      </div>
      <button className="quiet-button" onClick={onExamples}>
        Examples <ChevronDown size={14} />
      </button>
      <IconButton title="Drawing guide" onClick={onHelp}>
        <CircleHelp size={18} />
      </IconButton>
    </header>
  );
}

const tools = [
  { tool: "select", title: "Select (V)", Icon: MousePointer2 },
  { tool: "wire", title: "Wire (W)", Icon: Waypoints },
  { tool: "junction", title: "Junction (J)", Icon: CircleDot },
  { tool: "label", title: "Label (T)", Icon: Type },
  { tool: "pan", title: "Pan (H)", Icon: Hand },
] as const;

export function Toolbar({
  tool,
  placing,
  busy,
  canUndo,
  canRedo,
  canOrient,
  onNew,
  onOpen,
  onSave,
  onUndo,
  onRedo,
  onTool,
  onRotate,
  onMirror,
  onExport,
}: {
  tool: Tool;
  placing: boolean;
  busy: boolean;
  canUndo: boolean;
  canRedo: boolean;
  canOrient: boolean;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onTool: (tool: Tool) => void;
  onRotate: () => void;
  onMirror: () => void;
  onExport: () => void;
}) {
  return (
    <div className="toolbar">
      <div className="toolbar-group">
        <IconButton title="New circuit (⌘N)" onClick={onNew}>
          <FilePlus2 />
        </IconButton>
        <IconButton title="Open project (⌘O)" disabled={busy} onClick={onOpen}>
          <FolderOpen />
        </IconButton>
        <IconButton title="Save project (⌘S)" disabled={busy} onClick={onSave}>
          <Save />
        </IconButton>
      </div>
      <span className="separator" />
      <div className="toolbar-group">
        <IconButton title="Undo (⌘Z)" disabled={!canUndo} onClick={onUndo}>
          <Undo2 />
        </IconButton>
        <IconButton title="Redo (⇧⌘Z)" disabled={!canRedo} onClick={onRedo}>
          <Redo2 />
        </IconButton>
      </div>
      <span className="separator" />
      <div className="toolbar-group tools">
        {tools.map(({ tool: next, title, Icon }) => (
          <IconButton
            key={next}
            title={title}
            active={tool === next && !placing}
            onClick={() => onTool(next)}
          >
            <Icon />
          </IconButton>
        ))}
      </div>
      <span className="separator" />
      <div className="toolbar-group">
        <IconButton
          title="Rotate 90° (R)"
          disabled={!canOrient}
          onClick={onRotate}
        >
          <RotateCw />
        </IconButton>
        <IconButton title="Mirror (M)" disabled={!canOrient} onClick={onMirror}>
          <FlipHorizontal2 />
        </IconButton>
      </div>
      <div className="toolbar-spacer" />
      <button className="primary-button export-button" onClick={onExport}>
        <Braces size={17} /> Export LaTeX <span className="shortcut">⌘E</span>
      </button>
    </div>
  );
}
