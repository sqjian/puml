# Migrating to puml 3.0

## TL;DR

升级 `sqjian.puml` 后，请将设置和自定义快捷键迁移到 `puml.*`。3.0 忽略旧键，不注册旧命令，也不会改写用户文件。部分配置改了层级、拼写或数据类型，不能只替换前缀。

**使用服务器的用户请先迁移 `puml.render` 和 `puml.server.url`。** 仅保留旧设置时，编辑器预览和导出默认在本机查找 `plantuml`，Markdown 预览会显示源码。

已有的 `.puml`、`.plantuml`、`.pu`、`.wsd` 和 `.iuml` 文件无需重命名。保留 `[plantuml]`、`editorLangId == plantuml`、Markdown 围栏及图表中的 `@startuml` 和 `@enduml`。

3.0 已移除内置格式化器。若在 `[plantuml]` 中把 `editor.defaultFormatter` 设为 `sqjian.puml`，请删除这项设置或改选其他格式化器。

若使用过 3.0 开发版，请把 `puml.server` 改为 `puml.server.url`，把 `puml.export.concurrency` 改为 `puml.native.concurrency`。旧键不再生效。

## Workflow

1. 备份当前设置。依次检查用户与远程设置、`.code-workspace` 的 `settings` 及各工作区文件夹的 `.vscode/settings.json`。在原有作用域迁移，尤其不要把项目指定的程序路径或服务器提升为全局设置。
2. 对照 [Settings](#settings) 转换键名和取值。若当前配置还供其他扩展使用，可以保留旧键。3.0 只读取新键。
3. 在 `keybindings.json` 和调用 VS Code 命令的脚本中按 [Commands](#commands) 更新命令 ID。默认快捷键仍为 **Alt+D**，macOS 上是 **Option+D**。
4. 按 [Verification](#verification) 验证本地预览、导出和需要的服务器功能。

## Settings

| 2.x | 3.0 | 迁移说明 |
| --- | --- | --- |
| `plantuml.render` | `puml.render` | `Native` → `native`，`PlantUMLServer` → `server` |
| `plantuml.server` | `puml.server.url` | 保留可信的 HTTP 或 HTTPS 地址 |
| 新增 | `puml.server.concurrency` | 每个服务器地址共享的并发请求上限，默认 8，仅用户设置，正整数 |
| `plantuml.diagramsRoot` | `puml.diagramsRoot` | 相对于工作区文件夹的图表目录 |
| `plantuml.includepaths` | `puml.includePaths` | 保留路径数组和顺序 |
| `plantuml.bin` | `puml.native.executable` | 留空时从 `PATH` 查找 `plantuml`，Windows 上查找 `plantuml.exe` |
| `plantuml.binArgs` | `puml.native.args` | 每个参数占一个数组元素 |
| `plantuml.exportFormat` | `puml.export.format` | 留空时每次导出都选择格式 |
| `plantuml.exportOutDir` | `puml.export.outDir` | 相对于工作区文件夹的输出目录 |
| `plantuml.fileExtensions` | `puml.export.fileExtensions` | 将逗号分隔的字符串转为数组，见下文 |
| `plantuml.exportSubFolder` | `puml.export.subfolder` | 是否为每个源文件创建同名子目录 |
| `plantuml.exportIncludeFolderHeirarchy` | `puml.export.includeFolderHierarchy` | 保留原布尔值，注意 `Hierarchy` 的拼写 |
| `plantuml.exportConcurrency` | `puml.native.concurrency` | 每个工作区文件夹共享的本地图表并发导出数，默认 3，必须为正整数 |
| `plantuml.exportMapFile` | `puml.export.mapFile` | 是否导出 `.cmapx` 文件 |
| `plantuml.previewAutoUpdate` | `puml.preview.autoUpdate` | 是否自动刷新 |
| `plantuml.previewSnapIndicators` | `puml.preview.snapIndicators` | 是否显示吸附提示 |
| `plantuml.previewSwapMouseButtons` | `puml.preview.swapMouseButtons` | 是否交换缩放和平移按键 |
| `plantuml.urlFormat` | `puml.url.format` | 留空或选用 `png`、`svg`、`txt`、`pdf` |
| `plantuml.urlResult` | `puml.url.result` | `MarkDown` → `markdown`，`SimpleURL` → `plain`。`plain` 每行只输出一个网址，不再单列图名 |
| `plantuml.lintDiagramNoName` | `puml.diagnostics.warnOnUnnamedDiagram` | 是否提示未命名的图表 |

### File Extensions

该设置只控制导出工作区或文件夹时的目录扫描。手动选中的文件仍可导出，文件类型识别也不受影响。

| 目标 | 3.0 配置值 |
| --- | --- |
| 使用默认范围 | 删除该设置，默认扫描 `.puml`、`.plantuml`、`.pu`、`.wsd` 和 `.iuml` |
| 迁移 `".puml,.plantuml,.java"` | `[".puml", ".plantuml", ".java"]` |
| 禁用目录扫描 | `[]` |
| 保留旧版空字符串或 `".*"` 的扫描范围 | `[".*"]`，匹配 `**/*.*`，不保证包含无扩展名文件 |

普通后缀以一个点开头，后面只允许英文字母、数字和下划线。`".*"` 只能单独使用。不要填入 `"*.puml"`、路径或其他 glob 表达式。非 PlantUML 文件只导出由 `@start…` 和 `@end…` 标记的图表。

### Example

**2.x**

```json
{
  "plantuml.render": "PlantUMLServer",
  "plantuml.server": "http://localhost:8080/plantuml",
  "plantuml.fileExtensions": ".puml,.plantuml,.java",
  "plantuml.exportIncludeFolderHeirarchy": false,
  "plantuml.urlResult": "SimpleURL"
}
```

**3.0**

```json
{
  "puml.render": "server",
  "puml.server.url": "http://localhost:8080/plantuml",
  "puml.export.fileExtensions": [".puml", ".plantuml", ".java"],
  "puml.export.includeFolderHierarchy": false,
  "puml.url.result": "plain"
}
```

## Commands

| 2.x | 3.0 |
| --- | --- |
| `plantuml.preview` | `puml.preview` |
| `plantuml.exportCurrent` | `puml.exportCurrent` |
| `plantuml.exportDocument` | `puml.exportDocument` |
| `plantuml.exportWorkspace` | `puml.exportWorkspace` |
| `plantuml.URLCurrent` | `puml.urlCurrent` |
| `plantuml.URLDocument` | `puml.urlDocument` |
| `plantuml.extractSource` | `puml.extractSource` |

例如，在 `keybindings.json` 中更新命令 ID，同时保留语言 ID。

```json
[
  {
    "key": "ctrl+alt+d",
    "command": "puml.preview",
    "when": "editorTextFocus && editorLangId == plantuml && isWorkspaceTrusted"
  }
]
```

## Export Behavior

每次导出先检查整批图表的实际输出路径，包括分页后缀和可选的 `.cmapx`。若多张图争用同一路径，则跳过所有相关图表的全部页面和地图，继续处理其余图表。若输出会覆盖本批输入文件，也跳过该图。无冲突的已有输出仍会被替换。可在导出报告中按源文件和行号定位冲突，修改图名或启用 `puml.export.subfolder` 后再试。

本地并发按工作区文件夹计算，单位为图表。服务器并发按同一扩展宿主内的服务器基地址计算，单位为 HTTP 请求。主机名大小写、默认端口和末尾斜线不影响分组，不同服务子路径各自计数。编辑器预览、导出、地图和 GET 重试共享额度，排队的预览优先。浏览器加载的 Markdown 图片不经过这个队列。

## Verification

- 在 VS Code 设置中搜索 `@ext:sqjian.puml`，确认当前文件夹的渲染方式和路径。在同一工作区分别打开 `.puml` 和 `.plantuml` 文件，按 **Alt+D** 预览并导出。
- Markdown 的 `puml` 和 `plantuml` 代码块都支持高亮。编辑器预览和导出需要 `@startuml` 与 `@enduml`。Markdown 内置预览会独立使用 `puml.server.url`，即使 `puml.render` 为 `native`，图表及展开的引用内容也会发给该服务器。希望图表仅保留在本地时，请将服务器地址留空。
- 在受限模式下应能编辑，预览、导出、外部进程和本地引用读取保持禁用。若同时启用原版扩展，快捷键、语言服务和 Markdown 处理仍可能重叠。

## Rollback

如需回退，请重新安装之前的 2.x 版本，并恢复备份中的设置、快捷键及命令调用。图表和 Markdown 源文件无需转换。
