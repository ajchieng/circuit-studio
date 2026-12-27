# Circuit Studio

A Mac desktop circuit editor that exports editable CircuiTikZ code. Built with Tauri 2, React, TypeScript, and SVG. Drawing and file export work offline without a LaTeX installation.

**Try it in your browser:** [ajchieng.github.io/circuit-studio](https://ajchieng.github.io/circuit-studio/). Nothing is uploaded; drawings stay in your browser.

## Web version or Mac app

Both run the same editor. Differences:

- **Web:** Your drawing is kept in the browser's local storage and comes back when you reload or reopen the page. **Save** and **Save .tex** download files; **Open** uses the browser's file picker.
- **Mac app:** It has native menus, Save dialogs, and Command-key shortcuts. Saving writes to the same file each time. If the app quits with unsaved changes, it offers to restore them the next time it opens.

## Run the Mac app

Download **Circuit-Studio-Mac-arm64.zip** from the [latest release](https://github.com/ajchieng/circuit-studio/releases/latest), unzip it, and open **Circuit Studio.app**. You can also copy it into your Applications folder. This build targets Apple Silicon (arm64), macOS 12 or later, and was validated on the current Mac. It is a local development build, not a notarized public release.

Choose **Examples** to open an editable circuit, or start with the blank canvas. Examples are built into the app and also provided as `.ctikz.json`, `.tex`, and compiled PDF files in `examples/`.

## Draw a circuit

1. Select a component in the library and click the grid to place it. Press **R** to rotate or **M** to mirror before placing. Placement stays active for repeated components; **Escape** returns to selection.
2. Press **W**, then click a terminal. Click empty space for bends, and click a terminal or wire to finish. **Enter** finishes at the cursor. **Tab** changes the next bend direction. **Escape** cancels an unfinished wire. If the bend would run through a part, the wire goes around it instead, keeping clear of other terminals and labels where it can; the preview shows the route before you click. Turn this off with **Auto-route** in the status bar. The setting is remembered on this computer and is not saved in the file.
3. Wires crossing in the middle stay separate. Use **J** to add an explicit junction. Ending a wire on another wire adds a junction automatically. Branches at shared component terminals also show connection dots.
4. Select a component to edit its reference, value, label format, label position, location, and orientation. Drag it to move; attached wires follow. Select a wire and drag its square bend handles, or the bars on its segments, to reshape it.
5. Use **T** to place a free-standing label. Plain text is escaped for LaTeX, and its line breaks are kept. In **LaTeX source** mode, enter source such as `$R_1$` or `$v_{out}$`, including math delimiters. The canvas previews math with MathJax, loaded only when a drawing has a LaTeX label; the export keeps your source as written, except that a bare `%` (which LaTeX would read as a comment) becomes `\%`. If the preview can't draw a label, it shows the source with a wavy underline, and LaTeX may still compile it.
6. Click **Export LaTeX**. Copy a snippet into an existing document, or save a full `.tex` document and compile it in Overleaf or a local LaTeX editor. Exported parts are named after their references (`R1`, `Q1`) when a reference is unique and contains only letters and digits, so your own TikZ code can use anchors such as `(Q1.B)`. Other parts are named `c1`, `c2`, and so on. The panel's **Image** tab saves the drawing as it looks on the canvas instead: an SVG with a transparent background, a PNG on white at 1× to 4×, or a vector PDF the size of the drawing. LaTeX labels are drawn as rendered math; the PDF embeds the Inter font for plain labels.
7. To work with several items, Shift-click them or drag a box on empty canvas; items fully inside the box are selected, and **Command + A** selects everything. Drag any selected item, or press the arrow keys, to move them together; wires to parts outside the selection stay attached. **Command + C**, **X**, and **V** copy, cut, and paste, and **Command + D** duplicates. Wires between copied parts come along.
8. Choose **American** or **European** symbols in the Document panel or the status bar. The choice is saved with the project and used in the export.
9. To mark a voltage or current on a two-terminal part, fill in its **Voltage label** or **Current label**. The canvas draws + and − (an arrow in European style) or a current arrow, as CircuiTikZ will. By default + is at the part's first terminal (a battery's long plate) and current flows from the first terminal to the second; the button beside each field reverses it. The voltage label goes on the side away from the part's own label.

The library has 25 parts in six groups: passives (including a potentiometer, transformer, and fuse), sources and supply rails, semiconductors, switches and indicators, amplifiers, and an 8-pin IC. A potentiometer's wiper is a third pin; an IC shows its pin numbers, as CircuiTikZ prints them.

The canvas is a schematic preview. CircuiTikZ controls final symbol proportions and typography; named pin adapters connect its native symbols to the editor's grid. Labels stay upright when components rotate. You can choose a different label position if a wire or neighboring component overlaps one.

The editor follows your system's light or dark appearance. Exported LaTeX and images look the same either way: black lines on a transparent or white background. The Image tab previews the export on white.

### Insert a component into a wire

Place a two-terminal component on an existing straight wire, or drag an unconnected component onto it. Use **R** to align it with the wire; orientation and polarity are never changed automatically. Two blue rings show the terminal connections, and the preview removes the wire between them. Click or release to insert. **Escape** cancels, and one **Undo** restores the original component and wire.

This works with every two-terminal part: resistors, capacitors, inductors, fuses, sources, batteries, diodes, switches, and lamps. Both terminals must fit inside one straight segment with wire left on each side. A junction, another terminal, a bend/end inside the gap, or overlapping wires blocks insertion with an explanation. An independent crossing stays separate. Connected components retain their existing attachments when moved. Deleting an inserted component leaves two free wire ends.

## Shortcuts

On Windows and Linux, use Ctrl where this table says Command. Browsers keep Command + N for a new window, so it starts a new circuit only in the desktop app.

| Shortcut | Action |
| --- | --- |
| V / W / J / T / H | Select / wire / junction / label / pan |
| R / M | Rotate 90 degrees / mirror (each selected component, in place) |
| Shift + click | Add an item to the selection, or remove it |
| Drag on empty canvas | Select the items inside a box (Shift adds them) |
| Command + A | Select everything |
| Arrow keys | Move the selection one grid step (Shift: five) |
| Space + drag | Temporarily pan |
| Pinch or Command + scroll | Zoom |
| Command + 0 | Fit drawing |
| Command + N / O | New / open project |
| Command + S / Shift + Command + S | Save / save as |
| Command + Z / Shift + Command + Z | Undo / redo |
| Command + C / X / V | Copy / cut / paste |
| Command + D | Duplicate selection |
| Delete | Delete selection |
| Command + E | Export LaTeX |
| Escape | Cancel tool or close panel/dialog |

## Files and data

- Editable projects use **`.ctikz.json`**, schema version 1. Geometry uses grid units with positive Y downward; exports map each unit to 0.3 cm and invert Y.
- An optional `symbolStyle` of `"european"` selects European symbols; when it is absent, symbols are American.
- Components have stable IDs, kind, position, quarter-turn rotation, mirror state, reference, value, label mode, and optional label position. Two-terminal parts may also have `voltageLabel` and `currentLabel`, each with an optional `voltageReversed` or `currentReversed` flag.
- Circuit Studio 1.1 rejects files that use parts added later, such as the potentiometer or IC. It opens files with voltage or current labels but neither shows nor exports them.
- A wire stores two endpoints and intermediate bends. Endpoints reference a named component terminal, an explicit junction, or a free coordinate. Pan/zoom and undo history are session state, not document content.
- Invalid files, unsupported schemas/components, duplicate IDs, and dangling references are rejected before replacing the active drawing. Files are limited to 5 MB, labels and titles to 10,000 characters, coordinates to ±100,000 grid units, and each kind of item to 10,000 per drawing. The editor keeps drawings within these limits and refuses to save one it couldn't open again.
- Typing into a field undoes as one step; the next field, a blur, or a canvas edit starts a new step. Undo keeps the selection while the selected item still exists.
- New/open/close/quit protect unsaved edits with Save, Discard, and Cancel choices. Save dialog cancellation leaves the drawing open.
- The browser version autosaves each tab's drawing separately; a newly opened tab picks up the latest drawing that no open tab is using. The desktop app keeps only unsaved changes, for recovery after a crash. If an autosaved drawing can't be read, it is kept and the app offers to save a copy.
- Deleting a connected component leaves its wires at the previous terminal locations.
- Copy, cut, duplicate, and paste include every wire whose two ends are on copied parts or junctions. A copied wire whose end was attached to something not copied gets a free end there. Pasted parts with default references take the next free number (a copied `R1` pastes as `R3` if `R2` exists). The clipboard holds the items as JSON marked `"circuitStudioClipboard": 1`, and pasting checks them like an opened file.
- The application does not send projects anywhere. Native file access is limited to paths granted through open/save dialogs; saving a recovered drawing from an earlier session asks for its location again. No telemetry or runtime network requests are included. The browser build carries the same content security policy as the desktop app, and LaTeX label previews keep only the shapes that draw the math (no links, styles or scripts).

## Development

Requirements: Node.js 22 or later, npm, Rust, and Xcode Command Line Tools (or an initialized Xcode installation).

```sh
git clone https://github.com/ajchieng/circuit-studio.git
cd circuit-studio
npm ci
npm run desktop
```

The UI can also run in a browser for development with `npm run dev`. Browser mode uses downloads and file pickers; the desktop app uses native dialogs, app menus, and clipboard integration. When CI passes for a push to `main`, the browser build deploys to GitHub Pages (`.github/workflows/pages.yml`, built with `BASE_PATH=/circuit-studio/`).

```sh
npm run build             # Type-check and build the interface
npm test                  # Circuit model, file validation, and exporter tests
npm run lint              # ESLint, including the React hooks rules
npx playwright test      # Interactive editor workflows in Chromium and WebKit
npm run fixtures         # Regenerate example projects and LaTeX
npm run fixtures:insertion # Regenerate just the wire-insertion example
npm run package          # Build a Mac .app for the current architecture
```

If Playwright has no installed browsers, run `npx playwright install chromium webkit` once. If the selected full Xcode is not initialized but Command Line Tools are installed, use `DEVELOPER_DIR=/Library/Developer/CommandLineTools npm run package`. No global Xcode selection change is required.

GitHub Actions runs formatting, lint, the build, unit tests, and Playwright tests in Chromium and WebKit on every push and pull request. A second job compiles the desktop app's Rust crate on macOS and audits its dependencies with `cargo audit`. A third regenerates the example LaTeX, checks it matches the committed files, and compiles every document with Tectonic. Dependabot proposes npm, Cargo, and Actions updates.

Tauri normally places the app under `src-tauri/target/release/bundle/macos/`. A custom `CARGO_TARGET_DIR` changes that location. JavaScript and Rust lockfiles are included for reproducible dependency resolution.

## LaTeX verification

The examples, all 200 combinations of component type, rotation, and mirroring in both symbol styles, and sheets of voltage and current labels in every orientation compile with Tectonic 0.17.0; CI compiles them again on every change. A separate RC circuit was drawn through the interface, saved, reopened, and exported for compilation. The application does not bundle Tectonic or a TeX distribution.

To reproduce with an installed Tectonic compiler:

```sh
npm run fixtures
tectonic examples/rc-filter.tex --outdir examples
tectonic examples/led-limiter.tex --outdir examples
tectonic examples/transistor-amplifier.tex --outdir examples
tectonic examples/opamp-feedback.tex --outdir examples
tectonic examples/full-wave-rectifier.tex --outdir examples
tectonic examples/all-components.tex --outdir examples
tectonic examples/all-components-european.tex --outdir examples
tectonic examples/flow-labels.tex --outdir examples
tectonic examples/flow-labels-european.tex --outdir examples
tectonic examples/wire-insertion.tex --outdir examples
```

Full documents require `standalone`, `fontenc`, and `circuitikz`. Snippets require `\usepackage{circuitikz}` in the host document. Explicit LaTeX labels must be valid LaTeX; the app preserves them and does not compile or repair them. Plain-text escaping covers LaTeX special characters and common electrical notation: Ω, µ, ±, degrees, Greek letters, ≈ ≤ ≥ ≠ ∞ × ·, arrows, and superscript and subscript digits. Unusual scripts or fonts may require a Unicode-capable TeX setup in the receiving document.

## Project structure

- `src/core/`: document types, shared component definitions and geometry, routing, wire insertion, history, validation, examples, and deterministic LaTeX exporter.
- `src/components/`: SVG symbols and interactive drawing canvas.
- `src/App.tsx` and `src/platform.ts`: editor panels, commands, file protection, and native/browser integration.
- `src/image.ts`: SVG, PNG, and PDF export, loaded only when the Image tab opens.
- `src-tauri/`: desktop shell, native plugins, capabilities, and packaging configuration.
- `scripts/`: sample generation and end-to-end workflow tests.

Version 1 supports the 25 components in the library. It does not include simulation, LTspice `.asc` import, LaTeX import, a compiled preview, digital logic, or cloud storage. Intel and Windows packages have not been built or validated.

## License

[MIT](LICENSE)

PDF export embeds the [Inter](https://rsms.me/inter/) typeface by The Inter Project Authors, under the [SIL Open Font License 1.1](https://openfontlicense.org).
