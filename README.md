# puml

Preview and export PlantUML diagrams in VS Code with a local native executable or PlantUML Server.

[![Build Status](https://github.com/sqjian/puml/actions/workflows/ci.yml/badge.svg)](https://github.com/sqjian/puml/actions/workflows/ci.yml)

`puml` is an independent fork of [PlantUML by jebbs](https://github.com/qjebbs/vscode-plantuml) under the [MIT license](LICENSE.txt). Both extensions provide PlantUML language features, Markdown integration and an Alt+D shortcut. Enable one at a time if these overlap.

## Upgrading to 3.0

**Update your settings and custom keybindings.** Version 3.0 reads only `puml.*` settings and registers only `puml.*` commands. It leaves your files untouched. See the [migration guide and complete mapping](MIGRATION.md) for the 19 settings and seven commands.

- If you used a server, set both `"puml.render": "server"` and `puml.server.url`. With only old settings, editor preview and export use the default local executable.
- Move a custom executable path to `puml.native.executable` and its arguments to `puml.native.args`.
- Use an array such as `[".puml", ".plantuml"]` in `puml.export.fileExtensions`.
- Keep your existing diagram files, Markdown fences and `[plantuml]` editor settings.

## Features

- Press **Alt+D** (**Option+D** on macOS) to preview the current diagram. Zoom, pan, navigate pages and refresh automatically as you edit.
- Export a single diagram, a document, selected files or a workspace. Generate image maps and shareable URLs.
- Edit diagrams with syntax highlighting, snippets, completions, macro signatures, diagnostics and document symbols.
- [Preview diagrams in Markdown](#markdown-integration) and extract the source embedded in PNG files.

## Supported Formats

`.puml` and `.plantuml` have the same editing, preview and export features. The extension also recognizes `.pu`, `.wsd` and `.iuml`. All use the `plantuml` language ID.

## How to install

Open VS Code Quick Open with **Ctrl+P** (**Cmd+P** on macOS), enter `ext install sqjian.puml` and press Enter.

## Requirements

Use VS Code 1.74 or later. Virtual workspaces support editing. Rendering and file operations require a file-based environment on the extension host.

### Native (default)

1. Download the **Executable (GraalVM native image)** archive for your operating system and CPU from [PlantUML releases](https://github.com/plantuml/plantuml/releases). Extract the archive on the machine where the VS Code extension runs, including when using SSH, WSL or a container.
2. Add its directory to `PATH` and restart VS Code, or set `puml.native.executable` to the full path of `plantuml` (`plantuml.exe` on Windows). On macOS and Linux, ensure that the file is executable.
3. Install [Graphviz](https://graphviz.org/download/) if your diagrams need it. Open a diagram and press **Alt+D** (**Option+D** on macOS) to preview it.

This example selects a specific executable and passes a configuration file.

```json
{
  "puml.render": "native",
  "puml.native.executable": "/opt/plantuml/plantuml",
  "puml.native.args": ["-config", "/path/to/plantuml.config"]
}
```

The extension runs the selected command directly. It does not download PlantUML or check how the command was built. If several commands share the same name, set `puml.native.executable` explicitly. If the command cannot start, the extension reports an error and keeps the diagram local.

### Server

[Configure a PlantUML server](#configure-plantuml-server) to preview and export without a local installation. The **Extract PlantUML Diagram Source from Image** command uses the local executable in either mode to read PNG metadata.

## Workspace Trust

In Restricted Mode, syntax highlighting, snippets, built-in completions, macro help,
diagnostics and symbols remain available. Markdown shows escaped source.
Preview, export, URL generation, image source extraction, local includes and external
processes are disabled. After granting trust, retry the command or refresh the Markdown
preview. The extension does not replay blocked actions.

## Workspace Layout

For a project with diagrams in a subdirectory, set the source and output paths relative to each workspace folder. The following example exports `docs/diagrams/src/api/checkout.puml` to `docs/diagrams/out/api/checkout/checkout.svg` when it contains one unnamed diagram.

```json
{
  "puml.diagramsRoot": "docs/diagrams/src",
  "puml.export.outDir": "docs/diagrams/out",
  "puml.export.format": "svg",
  "puml.includePaths": ["docs/diagrams/styles"]
}
```

Set `puml.export.includeFolderHierarchy` to `false` to omit `api/` and `puml.export.subfolder` to `false` to omit `checkout/`. The two options are independent.

## Include Files

For a saved diagram, the extension searches the diagram's directory, then `puml.includePaths` in order, then `puml.diagramsRoot`. Use absolute paths or paths relative to the workspace folder. With multiple workspace folders, configure the paths for each folder.

Thanks to [anotherandi](https://github.com/anotherandi) for the original implementation.

## Preview Demos

In a trusted workspace, press **Alt+D** (**Option+D** on macOS) with focus in a text editor. The shortcut works across languages. For diagrams embedded in Java, TypeScript, Markdown or other files, place the cursor between `@startuml` and `@enduml`. In a PlantUML file the whole document can also serve as a diagram.

Automatic updates reuse the panel and preserve the selected page and zoom. Closing the panel or starting another render cancels pending preview work. Use Tab to reach controls and Esc to close help. Diagram links support HTTP and HTTPS URLs without embedded credentials.

- Zoom operations (since version 2.7.0): 
    - Zoom to select area
    - Pinch to zoom (TouchPad)
    - Click to zoom in, alt + click to zoom out
    - Ctrl + mouse scroll to zoom in/out
    - Middle mouse button click to toggle zoom
    - Zoom in / zoom out / toggle buttons of the controls bar.
- Pan operations (since version 2.7.0):
    - Right mouse button drag
    - Two-finger move to pan (TouchPad)
    - Mouse scroll
- Snap to border (since v2.8.0):
    - Scroll to most bottom/right/top/left, preview will snap to that border. 
    > e.g. Snap to Bottom is useful while writing long activity diagrams, which helps you keep focus in the latest part in the bottom.  


Auto update:

![Auto update demo](images/auto_update_demo.gif)

zoom & scroll:

![zoom demo](images/zoom_demo.gif)

Multi-Page View:

![Multi-Page demo](images/newpage_demo.png)

## Export Demos

Before rendering, each export command checks all output paths, including numbered pages and optional `.cmapx` files. When paths overlap, it skips every diagram involved and continues with the others. The same check protects the batch’s source files. Existing outputs with a single writer are replaced. Choose **View Report** to find each source, target path or error.

![export demo](images/export_demo.gif)

## Generate URLs

Use `puml.urlCurrent` for the diagram at the cursor or `puml.urlDocument` for every diagram in the file. Both commands use `puml.server.url` and write the result to the **puml** output channel. Set `puml.url.result` to `plain` for one URL per line or keep `markdown` for image links.

![url demo](images/url_demo.gif)

## Extract Diagram Source

![extract demo](images/extract_demo.png)

## About Snippets

![snippet demo](images/snippet_demo.gif "demo")

The extension includes snippets for nine diagram categories.

- `diagram`: snippets for general diagrams elements.
- `activity`: snippets for activity diagrams.
- `class`: snippets for class diagrams.
- `component`: snippets for component diagrams.
- `state`: snippets for state diagrams.
- `usecase`: snippets for usecase diagrams.
- `sequence`: snippets for sequence diagrams.
- `ui`: snippets for salt diagrams.
- `egg`: snippets for some funny diagrams, like sudoku, earth.

Type `acife` to insert the `activity➤if・else` snippet.

```text
if (cond1?) then (val1)

else (val2)

endif
```

## About Symbol List (List diagrams of file)

![list_symbol_demo.png](images/list_symbol_demo.png)

Press `Ctrl+Shift+O` to list all diagrams in the file. You can name the diagram when diagram starts.

> @startuml diagram name
> sudoku
> @enduml

## About Render

| Feature | `native` | `server` |
| --- | --- | --- |
| Diagram preview and export | Local executable | HTTP requests to `puml.server.url` |
| Completion | Executable keywords plus built-in words, with built-in words available if the command fails | Built-in words |
| Extract source from PNG | Local executable | Local executable, only when requested |

Native supports multi-page diagrams, image maps and local `!include` files. HTML export embeds a rendered SVG image in a standalone page. Available formats depend on the installed executable and the diagram type.

Markdown integration and diagram URL generation use `puml.server.url` independently of the preview and export mode.

## Configure PlantUML Server

Use a server you trust with your diagrams and included files. To test with a local [PlantUML Server](https://github.com/plantuml/plantuml-server) on port 8080, use the following settings.

```json
{
  "puml.server.url": "http://localhost:8080",
  "puml.render": "server"
}
```

Within one extension host, previews and exports share a request limit for each server base URL. The extension normalizes host names, default ports and trailing slashes. Different base paths have separate limits. A queued preview goes ahead of queued exports. This limit also covers image maps and GET retries. Markdown images loaded by the browser are outside this queue.

Server rendering supports PNG, SVG, TXT and PDF. Use a server that accepts POST requests for large diagrams. If the extension falls back to GET, large diagrams can exceed the URL length limit.

## Multiple languages support

Translations are welcome. [lang.nls.json](https://github.com/sqjian/puml/blob/main/langs/lang.nls.json), [package.nls.json](https://github.com/sqjian/puml/blob/main/package.nls.json)

![languages demo](images/langs_demo.png)

## Markdown Integration

![markdown demo](images/markdown_demo.png)

Use `puml` or `plantuml` after a backtick or tilde fence. Both syntax highlighting and Markdown preview also recognize `uml`, `{puml}`, `{plantuml}` and `{uml}`.

````markdown
```puml
@startuml
Alice -> Bob: Hello
@enduml
```

~~~plantuml
@startuml
Bob -> Alice: Hello
@enduml
~~~
````

**Markdown preview uses `puml.server.url` even when `puml.render` is `native`.** The server receives diagram content, including expanded local includes. Leave the server unset to keep diagrams local. With no usable server or in Restricted Mode, the preview displays escaped source.

For editor preview with **Alt+D** or the export commands, include `@startuml` and `@enduml` and place the cursor inside the diagram. These commands use `puml.render`.

## Extension Settings

Search for `@ext:sqjian.puml` in Settings. Paths and export options can vary by workspace folder. Preview controls and URL output preferences apply across the application.

| Setting | Default | Behavior |
| --- | --- | --- |
| `puml.render` | `"native"` | Use `native` or `server` for editor preview and export. |
| `puml.server.url` | `""` | HTTP or HTTPS base URL for server rendering, Markdown preview and URL generation. |
| `puml.server.concurrency` | `8` | Maximum active HTTP requests per server address across previews and exports. Set this in user settings. |
| `puml.diagramsRoot` | `""` | Source directory relative to the workspace folder. |
| `puml.includePaths` | `[]` | Additional include directories in search order. |
| `puml.native.executable` | `""` | Executable name or path. A blank value searches `PATH`. |
| `puml.native.args` | `[]` | Additional arguments, one string per argument. |
| `puml.native.concurrency` | `3` | Maximum simultaneous native diagram exports per workspace folder across files and commands. Use a positive integer. |
| `puml.export.format` | `""` | Choose a format at export time or set a supported format such as `svg`. |
| `puml.export.outDir` | `"out"` | Output directory relative to the workspace folder. |
| `puml.export.fileExtensions` | `[".puml", ".plantuml", ".pu", ".wsd", ".iuml"]` | File extensions to scan during folder exports. |
| `puml.export.subfolder` | `true` | Create a directory named after each source file. |
| `puml.export.includeFolderHierarchy` | `true` | Preserve the source directory hierarchy. |
| `puml.export.mapFile` | `false` | Export a clickable image map (`.cmapx`). |
| `puml.preview.autoUpdate` | `true` | Refresh when the diagram changes. |
| `puml.preview.snapIndicators` | `false` | Show edge indicators when snapping. |
| `puml.preview.swapMouseButtons` | `false` | Swap the buttons for zoom and pan. |
| `puml.url.format` | `""` | Choose a format each time or set `png`, `svg`, `txt` or `pdf`. |
| `puml.url.result` | `"markdown"` | Output Markdown image links (`markdown`) or bare URLs (`plain`). |
| `puml.diagnostics.warnOnUnnamedDiagram` | `true` | Warn about unnamed diagrams. |

`puml.export.fileExtensions` affects directory scans only. Add `".java"` or `".md"` to the array to find embedded diagrams. An empty array skips folder scans. Use `[".*"]` by itself to match `**/*.*`. You can still export explicitly selected files. These settings do not change file associations.

## Known Issues

Please post and view issues on [GitHub][issues]

[issues]: https://github.com/sqjian/puml/issues "Post issues"

## Thanks

- [Kohei Arao](https://github.com/koara-local)
- [zhleonix](https://github.com/zhleonix/vscode-plantuml-ext/blob/r1.0.0/snippets/snippets.json)
- [Eward Song](https://github.com/shepherdwind)
- [Martin Riedel](https://github.com/rado0x54)

## Translators

- Japanese: [Kohei Arao](https://github.com/koara-local), [kannkyo](https://github.com/kannkyo)
- Traditional Chinese: [Alan Tsai](https://github.com/alantsai)
- German: [Fabian F.](https://github.com/fur6y)
- French: [Zepmanbc](https://github.com/Zepmanbc), [FlorianKempenich](https://github.com/FlorianKempenich)
- Danish: [Mikkel O. Laursen](https://github.com/mikkel-ol)

## Donators

Thanks for your encouragements!

> Claus Appel, 三島木​一磨, 富吉​佑季, 黒田悦成, Jared Birdsall, Suleyman Cabir Ciplak, Malcolm Learner, Сысоев Максим, Gokan Kenichi, anb0s, Lawrence Yarian, Ahmad Ragab, 山田​暁通

-----------------------------------------------------------------------------------------------------------

**Enjoy!**

## Development

Use Node.js 26 LTS and pnpm 12. CI reads the exact versions from
`.node-version` and the `packageManager` field in `package.json`.
From the repository root, run `fnm use` if you use fnm, then
`pnpm install --frozen-lockfile`.

- `pnpm compile` generates the grammar, validates translations, builds VS Code localization bundles and compiles TypeScript.
- `pnpm watch` generates the grammar and watches TypeScript files. Run
  `pnpm buildsyntax` again after editing the grammar.
- Press F5 with **Run Extension** or **Launch Tests** to start the watch task
  and debug in a VS Code extension host.
- `pnpm test` compiles and runs the extension tests. The first run
  downloads VS Code unless `VSCODE_EXECUTABLE_PATH` points to a local VS Code
  executable. Set `VSCODE_VERSION` to select a specific release. On headless Linux, run `xvfb-run -a pnpm test`. Set
  `PLANTUML_TEST_BIN` to an installed PlantUML executable to enable the Native
  integration test. The other tests use a stand-in command and a loopback HTTP server.
- `node scripts/test.js --smoke` checks activation, Markdown highlighting, workspace trust and multi-root migration in isolated VS Code profiles after compilation. Use this entry point for VS Code 1.74.0. The full Mocha suite targets stable VS Code.
- `pnpm benchmark` measures completion, diagnostics, multi-page URLs and nine single-diagram exports in an isolated workspace. Set `PLANTUML_TEST_BIN` for real native timings. The default stand-in measures process and file overhead only. Compare medians on the same machine and VS Code version.
- `pnpm package` builds a VSIX in the repository root. CI extracts the same VSIX
  and sets `EXTENSION_PATH` to the extracted extension directory for testing.

The VSIX contains no runtime npm dependencies, PlantUML executable or JAR.
