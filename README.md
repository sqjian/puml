# puml

Preview and export PlantUML diagrams in VS Code with a local native executable or PlantUML Server.

[![Build Status](https://github.com/sqjian/puml/actions/workflows/ci.yml/badge.svg)](https://github.com/sqjian/puml/actions/workflows/ci.yml)

`puml` is an independent fork of [PlantUML by jebbs](https://github.com/qjebbs/vscode-plantuml) under the [MIT license](LICENSE.txt). It keeps the `plantuml.*` settings and commands. Disable the original extension before enabling this one to avoid duplicate commands.

## Upgrading to Native

Local rendering now runs a [PlantUML native executable](https://github.com/plantuml/plantuml/releases) that you install separately. Change an explicit `"plantuml.render": "Local"` to `"Native"`, or remove the setting to use the new default. Existing `PlantUMLServer` settings still work.

Remove `plantuml.java`, `plantuml.jar`, `plantuml.commandArgs` and `plantuml.jarArgs` from your settings. Move any supported PlantUML options to `plantuml.binArgs`. Leave out JVM options.

## Features

- Preview Diagram, Press <kbd>Alt</kbd> + <kbd>D</kbd> to start PlantUML preview (<kbd>option</kbd> + <kbd>D</kbd> on MacOS).
    - Auto update.
    - Zoom & scroll support.
    - Multi-Page Diagram support.
    - Instant preview, if diagram's been exported.
    - Render with Native or PlantUMLServer.
    - Snap to Border
- Export Diagrams
    - At cursor, in current file, in whole workspace, in workspace selected.
    - Concurrent export.
    - Generate URLs.
    - Multi-Page Diagram support.
    - Render with Native or PlantUMLServer.
    - Image map (cmapx) support.
- Editing Supports
    - Format PlantUML code. (**Deprecated**)
    - All type syntax highlight.
    - All type snippets.
    - Basic auto completion & macro signature support
    - Symbol List support.
- Others
    - Multi-root Workspace Support.
    - MarkDown integrating support. [View Demo](#markdown-integrating)
    - Extracting source from images support.

>  Format PlantUML code is **Deprecated**. Don't depend on it, use it only when it works right. I had force disable it in auto-format cases (format on save).

## Supported Formats

`*.wsd`, `*.pu`, `*.puml`, `*.plantuml`, `*.iuml`

## How to install

Launch VS Code Quick Open (Ctrl+P), paste the following command, and press enter.

`ext install sqjian.puml`

## Requirements

Use VS Code 1.74 or later. Virtual workspaces support editing. Rendering and file operations require a file-based environment on the extension host.

### Native (default)

1. Download the **Executable (GraalVM native image)** archive for your operating system and CPU from [PlantUML releases](https://github.com/plantuml/plantuml/releases). Extract the archive on the machine where the VS Code extension runs, including when using SSH, WSL or a container.
2. Add its directory to `PATH` and restart VS Code, or set `plantuml.bin` to the full path of `plantuml` (`plantuml.exe` on Windows). On macOS and Linux, ensure that the file is executable.
3. Install [Graphviz](https://graphviz.org/download/) if your diagrams need it. Open a diagram and press **Alt+D** (**Option+D** on macOS) to preview it.

For example, to select a specific installation and pass a configuration file:

```json
{
  "plantuml.render": "Native",
  "plantuml.bin": "/opt/plantuml/plantuml",
  "plantuml.binArgs": ["-config", "/path/to/plantuml.config"]
}
```

The extension runs the selected command directly. It does not download PlantUML or check how the command was built. If several commands share the same name, set `plantuml.bin` explicitly. If the command cannot start, the extension reports an error and keeps the diagram local.

### PlantUMLServer

[Configure a PlantUML server](#use-plantuml-server-as-render) to preview and export without a local installation. The **Extract PlantUML Diagram Source from Image** command uses the local executable in either mode to read PNG metadata.

## Workspace Trust

In Restricted Mode, syntax highlighting, snippets, built-in completions, macro help,
formatting, diagnostics and symbols remain available. Markdown shows escaped source.
Preview, export, URL generation, image source extraction, local includes and external
processes are disabled. After granting trust, retry the command or refresh the Markdown
preview. The extension does not replay blocked actions.

## Typical Files Organization

- Default extension settings works for independent Plantuml projects.
- If Plantuml files are only part of your project (as documetation), use `plantuml.diagramsRoot` and `plantuml.exportOutDir` to setting up the organization, for example:

```json
"plantuml.diagramsRoot": "docs/diagrams/src",
"plantuml.exportOutDir": "docs/diagrams/out"
```

You'll get export results like:

```
Project Folder/
  docs/
    diagrams/
      src/
        architecture_overview.wsd
      out/
        architecture_overview/
          architecture_overview.png
  ...rest_of_your_project_folders/
  ...rest_of_your_project_files 
```

## Include Files Search Logic

Latest version has changed the include files search logic once again.
It is possible to configure includepaths now in settings.json.

The new search order is as follows:
1. The folder of the rendered file
2. The `includepaths` as configured in settings.json
```json
"plantuml.includepaths": ["docs/diagrams/style","docs/diagrams/src"],
```
3. The `diagramsRoot`

The setting `includeSearch` is not needed anymore, since the folder of the plantuml file and the `diagramsRoot` are always both in the include path.

To new projects, it's recommended not to rely on `diagramsRoot` and configure all required `includepaths` explicitly.

> Thanks [anotherandi](https://github.com/anotherandi) for the brilliant idea and implementation!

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

Export diagram:

![export demo](images/export_demo.gif)

## Generate URLs

![url demo](images/url_demo.gif)

## Extract Diagram Source

![extract demo](images/extract_demo.png)

## About Format

![format demo](images/format_demo.gif "demo")

> PlantUML formatter is disabled (since v2.8.3) if `editor.formatOnSave` is on. 
Because the formatter is not reliable enough according to user feedbacks.

## About Snippets

![snippet demo](images/snippet_demo.gif "demo")

This plugin integrates all type diagram snippets. They are splitted into 9 sections:

- `diagram`: snippets for general diagrams elements.
- `activity`: snippets for activity diagrams.
- `class`: snippets for class diagrams.
- `component`: snippets for component diagrams.
- `state`: snippets for state diagrams.
- `usecase`: snippets for usecase diagrams.
- `sequence`: snippets for sequence diagrams.
- `ui`: snippets for salt diagrams.
- `egg`: snippets for some funny diagrams, like sudoku, earth.

For exsample, type `acife` (short version) to trigge following snippet (`activity➤if・else`):

```plantumlcode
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

| Feature | Native | PlantUMLServer |
| --- | --- | --- |
| Diagram preview and export | Local executable | HTTP requests to `plantuml.server` |
| Completion | Executable keywords plus built-in words, with built-in words available if the command fails | Built-in words |
| Extract source from PNG | Local executable | Local executable, only when requested |

Native supports multi-page diagrams, image maps and local `!include` files. HTML export embeds a rendered SVG image in a standalone page. Available formats depend on the installed executable and the diagram type.

Markdown integration and diagram URL generation use `plantuml.server` independently of the preview and export mode.

## Use PlantUML Server as Render

Use a server you trust with your diagrams and included files. For example, run [PlantUML Server](https://github.com/plantuml/plantuml-server) locally and add these settings:

```json
{
  "plantuml.server": "http://localhost:8080",
  "plantuml.render": "PlantUMLServer"
}
```

Server rendering supports PNG, SVG, TXT and PDF. Use a server that accepts POST requests for large diagrams. If the extension falls back to GET, large diagrams can exceed the URL length limit.

## Multiple languages support

Translations are welcome. [lang.nls.json](https://github.com/sqjian/puml/blob/main/langs/lang.nls.json), [package.nls.json](https://github.com/sqjian/puml/blob/main/package.nls.json)

![languages demo](images/langs_demo.png)

## Markdown Integration

![markdown demo](images/markdown_demo.png)

Use a `plantuml`, `puml` or `uml` fenced code block and configure `plantuml.server` to display diagrams in VS Code's Markdown preview. The server receives diagram content, including expanded local includes, even if the editor preview uses Native. In Restricted Mode or without a configured server, the Markdown preview shows source text.

Include `@startuml` and `@enduml` to use the editor preview and export commands on the same diagram.

## Extension Settings

This extension contributes the following settings.

Render Select:

- `plantuml.render`: Select diagram render for both export and preview.

PlantUMLServer Render Settings:

- `plantuml.server`: PlantUML server to generate UML diagrams on-the-fly.

Native Render Settings:

- `plantuml.bin` specifies the executable path. Leave it empty to find `plantuml` on `PATH`. Relative paths such as `./tools/plantuml` resolve from the workspace folder.
- `plantuml.binArgs` supplies additional command-line arguments as an array of strings, one per argument. The default is `[]`.
- `plantuml.includepaths`: Specifies the include paths besides source folder and the `diagramsRoot`.

Export Settings:

- `plantuml.diagramsRoot`: Specifies where all diagram files located (relative to workspace folder).
- `plantuml.exportOutDir`: Exported workspace diagrams will be organized in this directory  (relative path to workspace folder).
- `plantuml.fileExtensions`: File extensions that find to export. Especially in workspace settings, you may add your own extensions so as to export diagrams in source code files, like ".java".
- `plantuml.exportFormat`: format to export. default is not set, user may pick one format everytime exports. You can still set a format for it if you don't want to pick.
- `plantuml.exportSubFolder`: export diagrams to a folder which has same name with host file.
-	`plantuml.exportIncludeFolderHeirarchy`: include folder heiracrchy between the root and the source diagram in the exported file path.
- `plantuml.exportConcurrency` sets the maximum number of diagrams to export concurrently with Native. Use a positive integer.
- `plantuml.exportMapFile`: Determine whether export image map (.cmapx) file when export.

Preview Settings:

- `plantuml.previewAutoUpdate` refreshes the preview after edits.
- `plantuml.previewSnapIndicators` displays indicators at the edges of the preview.
- `plantuml.previewSwapMouseButtons` swaps the mouse buttons for zooming and panning.

Other Settings:

- `plantuml.urlFormat`: URL format. Leave it blank to pick format everytime you generate a URL.
- `plantuml.urlResult`: URL result type. Simple URL or ready for MarkDown use.
- `plantuml.lintDiagramNoName`: Decides if it should lint when diagram is unmaned.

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
- Tranditional Chinese: [Alan Tsai](https://github.com/alantsai)
- German: [Fabian F.](https://github.com/fur6y)
- French: [Zepmanbc](https://github.com/Zepmanbc), [FlorianKempenich](https://github.com/FlorianKempenich)
- Danish: [Mikkel O. Laursen](https://github.com/mikkel-ol)

## Donators

Thanks for your encouragements!

> Claus Appel, 三島木​一磨, 富吉​佑季, 黒田悦成, Jared Birdsall, Suleyman Cabir Ciplak, Malcolm Learner, Сысоев Максим, Gokan Kenichi, anb0s, Lawrence Yarian, Ahmad Ragab, 山田​暁通

-----------------------------------------------------------------------------------------------------------

**Enjoy!**

## Development

Use Node.js 24.5 or later and the pnpm version pinned in `package.json`. Run
`pnpm install --frozen-lockfile` from the repository root.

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
- `node scripts/test.js --smoke` checks activation in isolated VS Code profiles after compilation. Use this entry point for VS Code 1.74.0. The full Mocha suite targets stable VS Code.
- `pnpm package` builds a VSIX in the repository root. CI extracts the same VSIX
  and sets `EXTENSION_PATH` to the extracted extension directory for testing.

The VSIX contains no runtime npm dependencies, PlantUML executable or JAR.
