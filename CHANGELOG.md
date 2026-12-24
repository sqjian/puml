# puml Changelog

## puml 3.0.3

- Removed legacy fundraising materials from the repository and personal contact details from the bundled syntax grammar.
- The changelog now covers only puml releases. The MIT license and copyright notice remain unchanged.

## puml 3.0.2

- When the preview has focus, pressing or releasing Alt (Option on macOS) now switches the zoom cursor immediately, even if the mouse stays still. The cursor resets when the preview loses focus.

## puml 3.0.1

- Fixed a delay when zooming with the preview toolbar or clicking the diagram. Each click now takes effect immediately, even when you click several times in quick succession.
- Reduced drift around the zoom point. Zooming out when a diagram already fits the preview width now keeps your scroll position.

## puml 3.0.0

- Improved completion on partially typed macros, indexed diagram boundaries per document version and reused include parsing and URL encoding within a render.
- Export commands now skip all diagrams with conflicting output paths, including pages and image maps. The report lists successful, skipped and failed items in input order.
- Removed the deprecated document formatter. If you selected `sqjian.puml` as your default formatter, clear that setting or choose another provider.
- **Breaking change.** Settings and commands now use `puml.*`. Update user, workspace and folder settings, keybindings and command integrations using the [2.x migration guide](MIGRATION.md). The extension ignores old keys and leaves your files untouched.
- Grouped settings under `native`, `server`, `export`, `preview`, `url` and `diagnostics`. Use `native` or `server` for rendering and `markdown` or `plain` for URL output. Plain output contains one URL per line. The URL format setting now includes PDF.
- Resolved Markdown servers and relative include paths per workspace folder. Toggling `puml.diagnostics.warnOnUnnamedDiagram` now updates open diagrams immediately.
- Shared native export slots across files in a folder. Server previews, exports, maps and retries now share a request limit per server address. Queued previews have priority.
- Changed `puml.export.fileExtensions` to an array. Use `[]` to skip folder scans or `[".*"]` for the previous `**/*.*` pattern. Selecting a file explicitly still works.
- Kept the `plantuml` language ID and all five file extensions. Added the `puml` language alias and matched Markdown highlighting to preview support for `puml`, `plantuml`, `uml` and their braced forms.
- Raised the minimum VS Code version to 1.74.
- Kept Alt+D available across text editor languages in trusted workspaces and grouped PlantUML actions in the editor menu.
- Preserved editing in Restricted Mode and virtual workspaces. Rendering, includes, exports, URL generation and image extraction require trust and a file-based environment.
- Isolated diagram content from preview scripts, restricted external links to HTTP and HTTPS, and escaped Markdown source when rendering is unavailable.
- Reused the preview webview across updates, preserved page and zoom state, and cancelled superseded renders. Server requests time out after 30 seconds.
- Fixed command handling without an active editor, cleanup on close and incomplete export reports. Updated preview accessibility, localization and notification preferences.
- Removed runtime npm dependencies and added packaged extension tests for VS Code 1.74.0 and stable.

## puml 2.18.2

- Updated the extension icon to a three-color factory design.

## puml 2.18.1

- **Breaking change**. Replace `Local` with `Native` in `plantuml.render`. Install a PlantUML executable on PATH or set `plantuml.bin`. Use `plantuml.binArgs` for PlantUML options. The extension no longer launches Java or loads a JAR.
- Native rendering, keyword completion and PNG source extraction use the same executable. Server preview and export continue to work without it.
