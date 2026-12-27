# Validation record

Validated on an Apple Silicon Mac running macOS 26.6.2.

| Check | Result |
| --- | --- |
| TypeScript and production frontend build | Pass |
| Circuit model, geometry, file validation, history, insertion, exporter, math-label, selection, clipboard, voltage/current label, image rendering, routing, and autosave tests | 232 passed |
| Browser end-to-end editor workflows | 28 workflows passed in both Chromium and WebKit (56 runs); earlier, the four selection, clipboard, and segment tests passed 20 of 20 repeated runs in Chromium |
| Wire insertion | All 14 two-terminal types × 4 rotations × 2 mirror states; reversed paths, crossings, bends, endpoint references, blocked drops, connected movement, undo/redo, and serialization verified |
| Insertion through the interface | Placement, dragging, cancellation, rotation/mirroring during drag, rejection feedback, undo/redo, save/reopen, and export passed |
| Insertion preview at 1380×900 and 1000×640 | Visually inspected; gap and both terminal targets visible |
| Inserted-component fixture and UI-exported inserted resistor | Both compiled with Tectonic 0.17.0; rendered PDFs inspected |
| UI-drawn RC circuit: draw, wire, edit, save, reopen, export | Pass |
| Exported UI-drawn RC circuit compiled with Tectonic 0.17.0 | Pass |
| RC filter, LED limiter, transistor amplifier, op-amp feedback, full-wave rectifier exports | All compiled |
| 25 symbols × 4 rotations × 2 mirror states | All 200 compiled in American and European coverage sheets |
| Rendered examples and symbol coverage | Visually inspected; DC polarity and label collisions corrected. For the new parts, the canvas was matched to the PDFs: battery plate order, Schottky hooks, switch lever, rail size, IC pin spacing and numbering, potentiometer wiper side when mirrored |
| Voltage and current labels | Sheets of resistors in every orientation (as drawn, voltage reversed, current reversed) plus sources, potentiometers, and diodes compiled in both styles; the canvas preview matches the PDFs for + and − or arrow placement, label side, and current arrow lead; the new parts and label fields were checked in the browser at 1380×900 and 1000×640 |
| Desktop layout at 1380×900 and 1000×640 | Reviewed; circuit fits beside export panel |
| Original v1.0 interface finish review | **ship**; both findings resolved, no remaining findings |
| Native arm64 `.app` | v1.1.0 built, ad-hoc signature verified, and launched. For 1.3.0, `cargo check --locked` passes; the `.app` was not rebuilt |
| Native wire insertion | Drew a wire, inserted a resistor (1 wire → 2), verified exported LaTeX has no bypass, and restored the unbroken wire with one undo |
| Native menus, built-in examples, Save dialog open/cancel | Verified through macOS accessibility UI |
| Native close with unsaved changes | Save/Discard/Cancel prompt verified |
| Native file-dialog save/reopen round trip | **Not fully verified**: desktop automation encountered capture/clipboard errors and could not reliably navigate the native destination picker. The browser-mode round trip passed. |
| Continuous integration (GitHub Actions) | Build, unit, and end-to-end tests, plus Tectonic compiling every example and coverage sheet (including the European sheet), pass on each pull request. Added since: ESLint, WebKit end-to-end runs, a macOS job that compiles the Rust crate and runs `cargo audit`, and Pages deploys that wait for CI. These additions pass locally but have not yet run on GitHub |
| Undo grouping, European symbols, cursor readout | Typing into a field undoes as one step; the status-bar style toggle changes the drawing and export; verified in the browser |
| Browser autosave | Reload restores the last drawing; an empty, unsaved drawing is not restored |
| LaTeX labels on the canvas | Math renders with MathJax in the browser; an unclosed `$` shows the source with a wavy underline |
| Multiple selection and clipboard (browser) | Box selection, Shift-click, group drag, arrow-key nudges, rotate in place, copy/paste with renumbered references, duplicate with wires, multi-delete with one undo, and segment dragging verified at 1380×900 and 1000×640 |
| Image export (browser) | SVG, PNG at 3×, and PDF downloads verified: the PNG decodes at 3× the SVG size, and the PDF has vector paths and an embedded font, with no images. Exports of the amplifier example and a mixed European drawing (voltage arcs and arrows, IC pin numbers, math with µ ± ° Ω) were rendered and inspected. The Image tab was checked at 1380×900 and 1000×640 |
| Wire auto-routing | Unit tests route around a part, through a one-unit gap, onto a terminal, and past other terminals, and fall back to the plain bend when the end is inside a part; every part's terminals lie on or outside its body in all orientations. In the browser, the preview went around parts and above their labels, **Tab** still flipped the route, and turning **Auto-route** off restored the plain bend and survived a reload. The status bar's toggles, which used to be hidden in windows narrower than 1180 px, now show at 1000×640 |
| Dark mode (browser) | The workspace, dialogs, export panel, selection, math labels, and grid were checked in dark and light at 1380×900 and 1000×640. All text and background pairs in both themes meet WCAG AA (4.5:1); the lowest is 4.64:1, white on the hovered button blue in dark mode. About 80 near-identical colors were merged into 36 shared tokens, so a few light-mode grays shifted by a shade; side-by-side screenshots look the same. Secondary text is slightly darker on purpose, so it now passes on the gray hover background (4.68:1, previously 4.29:1). An end-to-end test checks that the canvas turns dark while the exported SVG keeps black ink |
| Native checks for the changes above | **Not yet run**: math rendering in the macOS web view, the desktop recovery banner, Edit-menu Cut/Copy/Paste/Select All, saving images through the native Save dialog, dark mode in the macOS window, saving a recovered drawing (which should now open the Save dialog), and quitting after Save or Discard (which should leave no recovery banner) need a native build. WebKit end-to-end runs cover the same engine in a browser |
| Dependency audit | `npm audit`: 0 vulnerabilities after `npm audit fix` moved Vite to 7.3.8 and Vitest to 4.1.12. The five advisories it cleared were all in development tooling; production dependencies had none. Rust dependencies: `cargo audit` now runs in CI and has not been run locally |

## Audit fixes (December 2026)

| Check | Result |
| --- | --- |
| LaTeX labels carrying links | A label using `\mmlToken` with `href`, `style`, `class` and `id` used to put a working link on the canvas. The preview now keeps only the elements and attributes that draw glyphs. A unit test and a Chromium and WebKit end-to-end test confirm no link, style or script remains, and clicking the label runs nothing |
| Web content security policy | The production web build carries the desktop app's policy as a meta tag; Tauri builds leave it out. Under it, in the browser: math labels, on-demand font files, and PNG and PDF export ran with no policy violations |
| Math preview of `\mathbb`, `\mathcal`, `\ell`, accented letters | Now load MathJax's extra font files on demand (each a separate chunk) and render; unit and end-to-end tests cover them |
| Document limits | Label and title fields stop at 10,000 characters, positions clamp to ±100,000, pasting past 10,000 items is refused, and Save refuses a drawing the app couldn't reopen |
| Autosave | Each browser tab keeps its own copy; a tab opened later adopts a closed tab's drawing. An unreadable copy is set aside with Save a copy and Discard choices, instead of being deleted. Covered by unit tests and end-to-end tests with two tabs |
| Narrow windows and zoom | At 375×812 the library becomes a strip above the canvas and the panels sit below it, with a positive zoom; checked in a screenshot and by an end-to-end test. Opening or closing a panel keeps a zoom the user chose; a fitted view still refits |
| Exported LaTeX | A bare `%` in LaTeX source becomes `\%`; plain multi-line labels export with `align=left` and `\\`; Greek letters and common math symbols are mapped. The committed fixtures are unchanged |
| Lint | ESLint, with the React hooks rules, reports no problems |

The native application has no bundled LaTeX compiler. Tectonic was used only for development verification. The build is locally ad-hoc signed; public notarization and non-arm64 packages are outside this release.

## Review verdict

| Finding | Final verdict |
| --- | --- |
| Circuit clipped beside the export panel | Resolved: settled desktop captures show the full circuit |
| Design provenance absent from the direction contract | Resolved: recorded with the user-approved direction preserved |

## Practical limits

- A diagram can be electrically incomplete and still export: the editor does not simulate or validate electrical correctness.
- Manually entered LaTeX must be valid, apart from a bare `%`, which the export escapes. Plain-text labels are escaped automatically; characters outside the mapped symbols need a Unicode-capable TeX setup.
- Auto-routing applies to new wires only. Wires that follow a moved part keep the plain bend shape and can cross other parts. The search stays within 10 grid units of the wire's ends; if no route fits there, the wire uses the plain bend.
- Symbols on the canvas approximate the final CircuiTikZ geometry. Native pin adapters preserve connections in the generated code.
