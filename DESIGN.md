---
name: Circuit Studio
description: A precise, light desktop workbench for drawing circuits and preparing LaTeX.
colors:
  accent: "#245bce"
  accent-soft: "#e9effb"
  ink: "#263244"
  secondary: "#5c6a7e"
  paper: "#fff"
  surface: "#f6f7f9"
  inspector: "#fafbfc"
  line: "#dfe3ea"
typography:
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "13px"
    fontWeight: 400
  title:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "12px"
    fontWeight: 650
  label:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "12px"
    fontWeight: 550
  metadata:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "11px"
    fontWeight: 400
rounded:
  control: "5px"
  inset: "4px"
spacing:
  tight: "4px"
  compact: "8px"
  regular: "12px"
  panel-inline: "17px"
  section: "18px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  button-secondary-active:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
  button-quiet:
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 9px"
  tool-button:
    rounded: "{rounded.control}"
    width: "32px"
    height: "32px"
  tool-button-active:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
  property-field:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "9px 10px"
  library-option:
    rounded: "{rounded.control}"
    padding: "2px 9px 2px 5px"
  keyboard-key:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.inset}"
    padding: "1px 5px"
---

# Design System: Circuit Studio

## Overview

**Creative North Star: "The Precise Circuit Workbench"**

Circuit Studio is a quiet desktop instrument for manipulating a schematic. Its paper-white drawing plane holds graphite geometry; pale rails carry the library and properties; restrained blue identifies an action or the current selection. The drawing remains the largest and clearest part of the workspace.

The user-approved Mac system typography and familiar drawing-tool structure establish the character. Compact controls, visible field labels, fine separators, and modest corner rounding support sustained work. This is a desktop application: its smaller-window treatment preserves the workbench rather than introducing a phone layout.

**Key Characteristics:**
- White drawing plane and lightly toned surrounding controls.
- Compact system typography with a separate monospace code surface.
- Blue shared by primary actions, focus, and selection.
- Flat panel construction with elevation reserved for overlays and inset state.
- A dark appearance that follows the system setting, with exports that always stay light.

## Colors

The palette is cool and restrained, with one blue accent against white and graphite neutrals. The frontmatter owns the reusable values; component-specific state values remain in the sidecar snippets.

### Primary
- **Workbench Blue** (`accent`): primary actions, active tools, selected schematic objects, keyboard focus, and wire previews.
- **Selection Wash** (`accent-soft`): backgrounds beneath selected controls and snap feedback.

### Neutral
- **Graphite Ink** (`ink`): default interface text and schematic strokes.
- **Slate Detail** (`secondary`): supporting text, notes, and document state.
- **Drawing Paper** (`paper`): canvas, toolbar, text fields, and button surfaces.
- **Rail Gray** (`surface`): title bar and component library.
- **Inspector Mist** (`inspector`): properties and export rails.
- **Divider Gray** (`line`): structural panel edges and separators.

### Named Rules
**The State Blue Rule.** Use blue to identify an available primary action, keyboard focus, or an active editing state; schematic content at rest stays graphite.

**The Light Export Rule.** The dark appearance changes only the workspace. LaTeX, SVG, PNG, and PDF exports always draw black lines on a transparent or white page, and the image preview shows that page on white.

### Tokens and the dark appearance

`src/style.css` defines every interface color as a custom property on `:root`; a `prefers-color-scheme: dark` block redefines them. Components use only the tokens, never literal colors. The exception is the image preview's page, which is white in both themes. The macOS window and the browser follow the system appearance; there is no in-app switch.

| Token | Role | Light | Dark |
| --- | --- | --- | --- |
| `paper` | Canvas, toolbar, fields, secondary buttons | `#fff` | `#14171c` |
| `surface` | Title bar, library, status bar | `#f6f7f9` | `#1b1f25` |
| `inspector` | Properties and export rails | `#fafbfc` | `#181b21` |
| `raised` | Dialogs, selected segment | `#fff` | `#232831` |
| `hover` / `hover-soft` | Hover backgrounds | `#e9edf3` / `#f0f3f8` | `#262b34` / `#1f242b` |
| `track` | Segmented-control track | `#e9edf3` | `#101318` |
| `line` / `line-soft` | Dividers | `#dfe3ea` / `#edf0f4` | `#2b313a` / `#232830` |
| `field-line` / `field-line-hover` | Field and button borders | `#d9e0e9` / `#b7c2d3` | `#3a414d` / `#4f5867` |
| `heading` | Headings, selected segment text | `#263b5a` | `#e6eaf0` |
| `ink` | Body text, schematic strokes | `#263244` | `#d9dee6` |
| `text` | Library names, dialog headings | `#3d4b60` | `#c2c9d3` |
| `muted` | Field labels, tool icons | `#536176` | `#a8b1bd` |
| `secondary` | Notes, hints, status text | `#5c6a7e` | `#959faf` |
| `faint` / `faintest` | Icons, placeholders, dots | `#768298` / `#b4bdca` | `#7b8594` / `#4a525e` |
| `accent` | Selection, focus, links, active tools | `#245bce` | `#7aa2f7` |
| `accent-fill` / `accent-fill-hover` | Primary button | `#245bce` / `#174aad` | `#2f62cf` / `#3a6fe0` |
| `accent-soft` / `accent-line` | Selection wash and its border | `#e9effb` / `#a9bfe9` | `#1e2b44` / `#3a5687` |
| `grid-dot` | Canvas grid | `#cbd1da` | `#414955` |
| `terminal` / `select-outline` | Terminal rings, selected bounds | `#4270ba` / `#7394d2` | `#7097dc` / `#5b80c4` |
| `code` | LaTeX source text | `#23466e` | `#a8c3ee` |
| `danger` / `danger-strong` | Delete, errors | `#b2363e` / `#9c2532` | `#f0868c` / `#f5b0b3` |

In dark mode the accent splits in two: a lighter blue for text and strokes on dark surfaces, and a deeper blue under the primary button's white label. Every text pair meets WCAG AA (4.5:1) in both themes; the tightest are white on the hovered primary button in dark (4.64:1) and secondary text on the hover gray in light (4.68:1).

## Typography

**Body Font:** Mac system stack, with Segoe UI and sans-serif fallbacks.

**Label/Mono Font:** Generated source uses `ui-monospace, SFMono-Regular, Menlo, monospace`.

**Character:** The hierarchy is intentionally compact. Weight, alignment, and grouping do most of the work; large display typography is not part of the recurring application system.

### Hierarchy
- **Body:** the base role supplies ordinary content and schematic labels.
- **Title:** small semibold panel headings identify the library, properties, and export areas.
- **Label:** medium-weight action labels make primary and secondary buttons legible without increasing their size.
- **Metadata:** quieter document state and field notes sit below the working controls. Dense status and keyboard-help text use the observed smaller size of (10px).
- **Code:** generated LaTeX uses monospace text at (11px) with generous line-height (1.8) and preserved whitespace.

### Named Rules
**The Working Type Rule.** Keep interface text in the approved system stack, and reserve monospace for source code. Preserve tabular numerals in position fields.

## Layout

The application fills the window vertically, with a minimum height of (580px). A title bar (57px), command toolbar (55px), and status bar (30px) frame a flex workspace. The component library sits left, the flexible drawing plane sits center, and properties or export sits right. These are continuous rails separated by fine lines rather than floating cards.

At the main desktop size, the library is (220px), the inspector is (244px), and the export rail is (460px). At the compact breakpoint (1180px), these become (190px), (221px), and (390px). At (1000px), the library becomes (180px) and export becomes (355px); toolbar controls tighten and secondary title/status text disappears. No phone rearrangement is implemented.

Control spacing follows the compact steps in the frontmatter. Panel content repeatedly uses the panel-inline inset; field groups use the section gap. Library content and inspector content scroll independently. The export source field flexes within its rail and scrolls internally while the action row stays in the panel flow.

The drawing uses a dotted grid with (20px) world-space spacing. The canvas clips its viewport, supports panning and zooming, and refits existing circuit content after its available size changes, including when the export rail opens.

## Elevation & Depth

Most depth comes from white versus pale gray surfaces and single-pixel dividers. Persistent rails have no shadow. A faint shadow distinguishes the selected export segment; a soft large shadow and translucent backdrop separate modal dialogs from the workbench.

### Shadow Vocabulary
- **Inset selection:** `0 1px 3px #25334c12` distinguishes the selected export-format segment.
- **Modal overlay:** `0 18px 65px #10223b33` lifts a dialog above its dimmed backdrop.

### Named Rules
**The Flat Workbench Rule.** Keep persistent drawing and editing surfaces flat; reserve shadows for the selected inset control and modal overlays.

## Shapes

Controls use modest rounding from the control radius; inset segments and keyboard keycaps use the smaller inset radius. Panels remain rectangular, edge-to-edge surfaces. Dialogs have softer corners (12px), setting them apart from the dense rails.

The schematic supplies the distinctive geometry: thin vector strokes, orthogonal wire routes, round junctions, circular terminals, square bend handles, and dashed editing previews. Use vector icons and symbol paths, preserving a consistent stroke-based vocabulary.

## Components

### Buttons

Small, direct controls with clear state changes.

- **Primary:** blue fill and white text; used for export and confirmation actions. Hover deepens the fill.
- **Secondary:** white surface and a fine border. An active toggle receives a selection wash, blue text, and a blue-tinted border.
- **Quiet:** unbordered text-and-icon actions on the title bar; hover adds a pale background.
- **Danger:** red text for deletion with a pale red hover surface; this semantic treatment does not introduce a second brand accent.
- **Tool:** compact square vector-icon buttons. Active tools use the same blue selection treatment as the canvas.
- **Focus / Disabled:** keyboard focus is a blue outline (2px) offset (3px); disabled buttons reduce opacity to (0.4).
- **Motion:** button background and color transitions run at (120ms ease). Reduced-motion preference removes transitions.

### Inputs / Fields

White, lightly outlined fields with persistent labels above them. Labels are compact, medium weight, and slate-toned. Fields use the shared control radius and full available width; paired X/Y fields share a row and use tabular numerals. Hover strengthens the border and keyboard focus receives the shared outline. Search groups its icon and input in one bordered container, with a blue border and outline on focus within.

### Navigation

Navigation takes the form of the tool strip and searchable component library. Tool groups use slim vertical separators. Library options pair a vector symbol preview with a left-aligned name, use a pale hover surface, and receive a blue-tinted active state. Text group headings remain ordinary compact labels. The export-format selector uses an inset segmented control whose selected segment becomes white with a faint shadow.

### Containers

Persistent containers are full-height rails, not independent cards. Their headers align with their content insets, and borders establish boundaries. Modal dialogs use a white surface, softer corners, a backdrop, and an internal scroll limit. Repeated example choices are separated rows within the dialog.

### Schematic Canvas

Graphite SVG symbols and wire paths sit on white paper with subdued grid dots; in the dark appearance, light strokes sit on near-black paper. Blue identifies selected elements. Selected component bounds are a light fill with a dashed outline; terminal circles and square bend handles expose editing affordances. Draft wires are blue and dashed; placement ghosts reduce opacity. A quiet floating hint provides the active interaction instruction, while the bottom control strip carries grid, zoom, and fit controls.

### Code Export

The export rail replaces the inspector. Its source field uses a white bordered surface, the control radius, monospace text, preserved whitespace, and internal scrolling. Format selection precedes the code; copy and save actions follow it. An explanatory note distinguishes the schematic preview from final LaTeX typesetting.

## Do's and Don'ts

### Do:
- **Do** preserve the left library, central drawing plane, and right properties or export workbench structure.
- **Do** reuse blue consistently for primary actions, keyboard focus, and selected editing state.
- **Do** keep visible field labels, vector icons, and fine structural separators.
- **Do** let working regions scroll independently and refit circuit content when the available canvas changes.
- **Do** honor reduced motion and retain keyboard focus visibility.

### Don't:
- **Don't** introduce a marketing hero or decorative display typography into the editing workspace.
- **Don't** add shadows to persistent rails or convert them into floating cards.
- **Don't** use blue as the default color of unselected circuit geometry.
- **Don't** replace the established compact desktop behavior with an unverified phone layout.
