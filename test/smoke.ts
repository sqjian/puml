// Runs inside the minimum supported host as well as stable. No Mocha or source imports.
import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { checkMarkdownHighlighting, checkMarkdownPreview } from './markdown';

async function waitFor(check: () => boolean, description: string) {
    for (let i = 0; i < 100; i++) {
        if (check()) return;
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.fail(description);
}

async function showMarkdownPreview() {
    const uri = vscode.Uri.joinPath(vscode.workspace.workspaceFolders[0].uri, 'sample.md');
    fs.writeFileSync(uri.fsPath, '~~~plantuml\n@startuml\nA -> B\n@enduml\n~~~\n\n```puml\nB -> C\n```');
    const document = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(document);
    await vscode.commands.executeCommand('markdown.showPreview', uri);
    return document;
}

function urlOutput(fragment: string) {
    return vscode.workspace.textDocuments.find(doc =>
        doc.uri.scheme === 'output' && doc.getText().includes(fragment))?.getText().trim();
}

async function checkMigration() {
    const folders = new Map(vscode.workspace.workspaceFolders.map(folder => [folder.name, folder.uri]));
    const legacy = vscode.workspace.getConfiguration('puml', folders.get('legacy'));
    assert.strictEqual(legacy.get('render'), 'native');
    assert.strictEqual(legacy.get('server.url'), '');
    assert.strictEqual(legacy.get('native.executable'), '');
    assert.deepStrictEqual(legacy.get('native.args'), []);
    await vscode.commands.executeCommand('puml.exportWorkspace');
    const images = (name: string, subdir = '') => fs.readdirSync(path.join(folders.get(name).fsPath, 'images', subdir)).sort();
    assert.deepStrictEqual(images('server'), ['short.svg']);
    assert.deepStrictEqual(images('defaults'), ['nested']);
    assert.deepStrictEqual(images('defaults', 'nested'), ['long.svg', 'short.svg']);
    assert.deepStrictEqual(images('custom'), ['embedded.svg']);
    assert.deepStrictEqual(images('wildcard'), ['embedded.svg', 'long.svg', 'short.svg']);
    const disabled = folders.get('disabled');
    assert.ok(!fs.existsSync(path.join(disabled.fsPath, 'images')));
    const explicit = vscode.Uri.joinPath(disabled, 'src/nested/long.plantuml');
    await vscode.commands.executeCommand('puml.exportWorkspace', explicit);
    assert.deepStrictEqual(images('disabled'), ['long.svg']);
    const unnamed = () => vscode.languages.getDiagnostics(explicit).some(d =>
        d.source === 'puml' && d.severity === vscode.DiagnosticSeverity.Warning);
    await waitFor(unnamed, 'expected a warning on the unnamed diagram');
    const settings = vscode.workspace.getConfiguration('puml', explicit);
    await settings.update('diagnostics.warnOnUnnamedDiagram', false, vscode.ConfigurationTarget.WorkspaceFolder);
    await waitFor(() => !unnamed(), 'disabling the warning should update the open document');
    await settings.update('diagnostics.warnOnUnnamedDiagram', undefined, vscode.ConfigurationTarget.WorkspaceFolder);
    await waitFor(unnamed, 'resetting the setting should restore the warning');
    const api = vscode.extensions.getExtension('sqjian.puml').exports;
    const md = api.extendMarkdownIt(require('markdown-it')());
    checkMarkdownPreview(md);
    const uri = vscode.Uri.joinPath(folders.get('custom'), 'src/nested/sample.md');
    const markdown = '~~~puml\n@startuml\n!include title.iuml\nA -> B\n@enduml\n~~~';
    const html = md.render(markdown, { currentDocument: uri });
    assert.ok(html.includes('/custom/svg/'), html);
    assert.strictEqual(html, md.render(markdown.replace('!include title.iuml', 'title custom'), { currentDocument: uri }));
    for (const other of [folders.get('defaults'), folders.get('legacy'), uri.with({ scheme: 'virtual' })]) {
        assert.ok(!md.render(markdown, { currentDocument: other }).includes('<img'));
    }

    const file = vscode.Uri.joinPath(folders.get('custom'), 'src/nested/pair.puml');
    fs.writeFileSync(file.fsPath, '@startuml One\nA -> B\n@enduml\n\n@startuml Two\nB -> A\n@enduml');
    const document = await vscode.workspace.openTextDocument(file);
    assert.strictEqual(document.languageId, 'plantuml');
    const editor = await vscode.window.showTextDocument(document);
    editor.selection = new vscode.Selection(5, 0, 5, 0);
    await vscode.commands.executeCommand('puml.exportCurrent');
    assert.deepStrictEqual(images('custom'), ['Two.svg', 'embedded.svg']);
    await vscode.commands.executeCommand('puml.exportDocument');
    assert.deepStrictEqual(images('custom'), ['One.svg', 'Two.svg', 'embedded.svg']);

    const output = () => urlOutput('/custom/pdf/');
    await vscode.commands.executeCommand('puml.urlCurrent');
    await waitFor(() => Boolean(output()), 'expected a PDF URL in the puml output channel');
    const current = output();
    assert.match(current, /^http:\/\/127\.0\.0\.1:\d+\/custom\/pdf\/[\w-]+$/);
    // In a background window, the output panel can keep focus even after showTextDocument.
    await vscode.commands.executeCommand('workbench.action.closePanel');
    await vscode.window.showTextDocument(document);
    await vscode.commands.executeCommand('puml.urlDocument');
    await waitFor(() => output()?.split(/\r?\n/).length === 2, 'expected two plain URLs');
    assert.strictEqual(output().split(/\r?\n/)[1], current);

    // Exercise real command registration, duplicate selections and cross-file conflicts in the VSIX.
    const first = vscode.Uri.joinPath(disabled, 'first.puml');
    const second = vscode.Uri.joinPath(disabled, 'second.puml');
    fs.writeFileSync(first.fsPath, '@startuml Order\nA -> B\nnewpage\nB -> A\n@enduml');
    fs.writeFileSync(second.fsPath, '@startuml Order-page1\nA -> B\n@enduml\n@startuml Keep\nB -> C\n@enduml');
    const existing = path.join(disabled.fsPath, 'images', 'Order-page1.svg');
    fs.writeFileSync(existing, 'previous export');
    await vscode.commands.executeCommand('puml.exportWorkspace', first, [first, second, second]);
    assert.deepStrictEqual(images('disabled'), ['Keep.svg', 'Order-page1.svg', 'long.svg']);
    assert.strictEqual(fs.readFileSync(existing, 'utf8'), 'previous export');
}

export async function run() {
    const scenario = process.env.PUML_SCENARIO;
    console.log('[test]', scenario, vscode.version, process.versions.node);
    if (/^\d+\.\d+\.\d+$/.test(process.env.VSCODE_VERSION || '')) {
        assert.strictEqual(vscode.version, process.env.VSCODE_VERSION);
    }
    const ext = vscode.extensions.getExtension('sqjian.puml');
    assert.ok(ext);
    assert.strictEqual(fs.realpathSync(ext.extensionPath), fs.realpathSync(process.env.EXTENSION_PATH));
    const manifest = ext.packageJSON;
    assert.ok(!manifest.categories.includes('Formatters'));
    if (path.resolve(__dirname, '../..') !== ext.extensionPath) {
        for (const entry of ['providers/formatter.js', 'plantuml/formatRules.js', 'plantuml/formatter']) {
            assert.ok(!fs.existsSync(path.join(ext.extensionPath, 'out/src', entry)), entry);
        }
    }
    assert.strictEqual(manifest.engines.vscode, '^1.74.0');
    assert.strictEqual(manifest.capabilities.virtualWorkspaces.supported, 'limited');
    const shortcut = manifest.contributes.keybindings.find(binding => binding.command === 'puml.preview');
    assert.strictEqual(shortcut.key.toLowerCase(), 'alt+d');
    assert.strictEqual(shortcut.when, 'editorTextFocus && isWorkspaceTrusted');
    assert.strictEqual(ext.isActive, false, 'expected a cold extension host');
    const start = Date.now();
    if (scenario === 'command') {
        assert.strictEqual(vscode.window.activeTextEditor, undefined);
        await vscode.commands.executeCommand('puml.preview');
        await vscode.commands.executeCommand('puml.urlCurrent');
        await vscode.commands.executeCommand('puml.urlDocument');
    } else if (scenario === 'migration') {
        await checkMigration();
    } else if (scenario === 'markdown') {
        const document = await showMarkdownPreview();
        await waitFor(() => ext.isActive, 'Markdown did not activate the extension');
        const server = vscode.workspace.getConfiguration('puml', null).get<string>('server.url');
        assert.ok(server);
        checkMarkdownPreview(ext.exports.extendMarkdownIt(require('markdown-it')()), server);
        await checkMarkdownHighlighting();
        const editor = await vscode.window.showTextDocument(document);
        editor.selection = new vscode.Selection(2, 0, 2, 0);
        await vscode.commands.executeCommand('puml.urlCurrent');
        await waitFor(() => Boolean(urlOutput(server + '/svg/')), 'expected a Markdown link');
        assert.match(urlOutput(server + '/svg/'), /^!\[sample\]\(http:\/\/127\.0\.0\.1:\d+\/svg\/[\w-]+ "sample"\)$/);
    } else {
        const source = path.resolve(__dirname, '../../test/testFixture/macros.puml');
        const uri = vscode.Uri.joinPath(vscode.workspace.workspaceFolders[0].uri, 'macros.plantuml');
        fs.copyFileSync(source, uri.fsPath);
        const doc = await vscode.workspace.openTextDocument(uri);
        await vscode.window.showTextDocument(doc);
        assert.strictEqual(doc.languageId, 'plantuml');
        await waitFor(() => ext.isActive, 'language did not activate extension');
        const items = await vscode.commands.executeCommand<vscode.CompletionList>(
            'vscode.executeCompletionItemProvider', uri, new vscode.Position(11, 1));
        assert.ok(items.items.some(i => i.label === 'simple_macro'));
        if (scenario === 'restricted') {
            assert.strictEqual(vscode.workspace.isTrusted, false);
            assert.ok(items.items.some(i => i.label === 'actor'));
            assert.ok(!items.items.some(i => i.label === 'native_test_keyword'));
            const signatures = await vscode.commands.executeCommand<vscode.SignatureHelp>(
                'vscode.executeSignatureHelpProvider', uri, new vscode.Position(12, 23));
            assert.strictEqual(signatures.signatures.length, 2);
            const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
                'vscode.executeDocumentSymbolProvider', uri);
            assert.ok(symbols.some(symbol => symbol.name === 'macro_tests'));
            const sample = vscode.Uri.joinPath(vscode.workspace.workspaceFolders[0].uri, 'unnamed.puml');
            fs.writeFileSync(sample.fsPath, '@startuml\n        A -> B\n@enduml');
            await vscode.workspace.openTextDocument(sample);
            await waitFor(() => vscode.languages.getDiagnostics(sample).some(d =>
                d.source === 'puml' && d.severity === vscode.DiagnosticSeverity.Warning),
                'expected a diagnostic for the unnamed diagram');
            const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>(
                'vscode.executeFormatDocumentProvider', sample, { tabSize: 4, insertSpaces: true });
            assert.ok(!edits?.length, 'puml no longer provides formatting');
            const md = ext.exports.extendMarkdownIt(require('markdown-it')());
            for (const label of ['plantuml', 'puml']) {
                const html = md.render('~~~' + label + '\n@startuml\nA -> B: List<Item> & Map\n@enduml\n~~~');
                assert.ok(html.includes('List&lt;Item&gt; &amp; Map'), html);
                assert.ok(!html.includes('<img'));
            }
            for (const { command } of ext.packageJSON.contributes.commands) {
                await vscode.commands.executeCommand(command);
            }
            await showMarkdownPreview();
            assert.strictEqual(vscode.workspace.isTrusted, false);
            assert.ok(!fs.existsSync(process.env.PUML_TEST_MARKER));
            assert.ok(!fs.existsSync(path.join(path.dirname(uri.fsPath), 'out')));
        }
    }
    await waitFor(() => ext.isActive, 'extension did not activate for ' + scenario);
    console.log('[test] cold scenario completed in', Date.now() - start, 'ms');
    assert.strictEqual(typeof ext.exports.extendMarkdownIt, 'function');
    const commands = await vscode.commands.getCommands();
    for (const { command } of ext.packageJSON.contributes.commands) assert.ok(commands.includes(command), command);
    assert.ok(!commands.some(id => id.startsWith('plantuml.')));
}
