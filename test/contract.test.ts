import * as assert from 'assert';
import * as vscode from 'vscode';
import { checkMarkdownHighlighting, checkMarkdownPreview } from './markdown';

suite('puml public interface', () => {
    const extension = vscode.extensions.getExtension('sqjian.puml');
    const { contributes, capabilities } = extension.packageJSON;
    const properties = contributes.configuration.properties;

    test('exposes only the grouped settings, with the correct scopes and defaults', () => {
        const scopes = {
            'machine-overridable': ['render', 'server.url', 'native.executable', 'native.concurrency'],
            resource: ['diagramsRoot', 'includePaths', 'native.args', 'export.format', 'export.outDir',
                'export.fileExtensions', 'export.subfolder', 'export.includeFolderHierarchy',
                'export.mapFile', 'diagnostics.warnOnUnnamedDiagram'],
            application: ['server.concurrency', 'preview.autoUpdate', 'preview.snapIndicators', 'preview.swapMouseButtons',
                'url.format', 'url.result'],
        };
        const keys = Object.values(scopes).flat().map(key => 'puml.' + key);
        assert.deepStrictEqual(Object.keys(properties).sort(), keys.sort());
        const settings = vscode.workspace.getConfiguration('puml', null);
        for (const [scope, names] of Object.entries(scopes)) {
            for (const name of names) {
                const property = properties['puml.' + name];
                assert.strictEqual(property.scope, scope, name);
                assert.deepStrictEqual(settings.inspect(name)?.defaultValue, property.default, name);
            }
        }
        assert.strictEqual(settings.get('render'), 'native');
        assert.strictEqual(settings.get('server.url'), '');
        assert.strictEqual(settings.get('native.concurrency'), 3);
        assert.strictEqual(settings.get('server.concurrency'), 8);
        assert.strictEqual(settings.get('url.result'), 'markdown');
        assert.deepStrictEqual(settings.get('export.fileExtensions'), ['.puml', '.plantuml', '.pu', '.wsd', '.iuml']);
        assert.deepStrictEqual(properties['puml.url.result'].enum, ['markdown', 'plain']);
        assert.ok(properties['puml.url.format'].enum.includes('pdf'));
        assert.deepStrictEqual([...capabilities.untrustedWorkspaces.restrictedConfigurations].sort(),
            ['puml.includePaths', 'puml.native.args', 'puml.native.executable', 'puml.server.url']);
    });

    test('registers seven puml commands and routes every menu and shortcut to them', async () => {
        await extension.activate();
        const ids = ['preview', 'exportCurrent', 'exportDocument', 'exportWorkspace', 'urlCurrent',
            'urlDocument', 'extractSource'].map(name => 'puml.' + name);
        assert.deepStrictEqual(contributes.commands.map(c => c.command).sort(), ids.sort());
        assert.ok(contributes.commands.every(c => c.category === 'puml'));
        const commands = await vscode.commands.getCommands();
        for (const id of ids) assert.ok(commands.includes(id), id);
        assert.ok(!commands.some(id => id.startsWith('plantuml.')));
        assert.strictEqual(contributes.submenus[0].id, 'puml.actions');
        assert.ok(contributes.menus['puml.actions'].length);
        for (const item of [...Object.values<any[]>(contributes.menus).flat(), ...contributes.keybindings]) {
            if (item.submenu) assert.strictEqual(item.submenu, 'puml.actions');
            else assert.ok(ids.includes(item.command), item.command);
        }
        assert.ok(contributes.keybindings.some(k => k.key.toLowerCase() === 'alt+d' && k.command === 'puml.preview'));
    });

    test('keeps a single PlantUML language for all diagram file types', () => {
        assert.strictEqual(contributes.languages.length, 1);
        const language = contributes.languages[0];
        assert.strictEqual(language.id, 'plantuml');
        assert.deepStrictEqual(language.aliases, ['PlantUML', 'puml']);
        assert.deepStrictEqual([...language.extensions].sort(), ['.iuml', '.plantuml', '.pu', '.puml', '.wsd']);
        assert.ok(contributes.snippets.every(s => s.language === 'plantuml'));
    });

    test('highlights only complete PlantUML fence labels in the editor', checkMarkdownHighlighting);

    test('renders the same fence labels with either Markdown delimiter', async () => {
        const api = await extension.activate();
        const md = api.extendMarkdownIt(require('markdown-it')());
        checkMarkdownPreview(md);
    });
});
