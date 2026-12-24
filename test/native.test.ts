import * as assert from 'assert';
import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

import { config } from '../src/plantuml/config';
import { Diagram } from '../src/plantuml/diagram/diagram';
import { appliedRender } from '../src/plantuml/exporter/appliedRender';
import { executeExports } from '../src/plantuml/exporter/execute';
import { formatReport } from '../src/plantuml/exporter/report';
import { exportDiagram } from '../src/plantuml/exporter/exportDiagram';
import { languageCompletions } from '../src/plantuml/intellisense/languageCompletion';
import { RenderError } from '../src/plantuml/renders/interfaces';
import { extractImageSource } from '../src/plantuml/sourceExtractor/extractSource';
import { getDocPath } from './helper';

suite('PlantUML renderers', () => {
    const manifest = vscode.extensions.getExtension('sqjian.puml').packageJSON;
    const properties = manifest.contributes.configuration.properties;
    const originalRead = config.read;
    let dir: string;
    let diagram: Diagram;
    let settings: Record<string, any>;

    setup(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plantuml test-'));
        diagram = new Diagram('@startuml\nA -> B: Hello\n@enduml');
        diagram.dir = dir;
        diagram.path = path.join(dir, 'source file.puml');
        diagram.parentUri = vscode.Uri.file(diagram.path);
        settings = { 'native.executable': 'node', 'native.args': [getDocPath('plantuml.js'), '-config', 'file with spaces'] };
        // Isolate tests without writing to VS Code user or workspace settings.
        config.read = (key: string) => key in settings ? settings[key] : properties['puml.' + key]?.default;
    });

    teardown(() => {
        config.read = originalRead;
        fs.rmSync(dir, { recursive: true, force: true });
    });

    test('defaults to Native and restricts workspace commands', () => {
        settings['native.executable'] = '';
        assert.strictEqual(config.render(diagram.parentUri), 'native');
        assert.strictEqual(config.native.executable(diagram.parentUri), process.platform === 'win32' ? 'plantuml.exe' : 'plantuml');
        assert.deepStrictEqual(properties['puml.render'].enum, ['native', 'server']);
        for (const key of ['puml.native.executable', 'puml.native.args']) {
            assert.ok(manifest.capabilities.untrustedWorkspaces.restrictedConfigurations.includes(key));
        }
        for (const value of ['Local', 'Native', 'PlantUMLServer', '', null, true]) {
            settings.render = value;
            assert.throws(() => appliedRender(diagram.parentUri), /puml\.render.*native.*server/);
        }
    });

    test('validates the extension list without widening a scan on invalid input', () => {
        const key = 'export.fileExtensions';
        for (const value of [[], ['.*'], ['.puml'], ['.puml', '.java']]) {
            settings[key] = value;
            assert.deepStrictEqual(config.export.fileExtensions(diagram.parentUri), value);
        }
        for (const value of ['', '.pu,.puml', ['.*', '.java'], ['*.md'], ['puml'], ['.'], ['.a/b'], [1], null]) {
            settings[key] = value;
            assert.throws(() => config.export.fileExtensions(diagram.parentUri), /puml\.export\.fileExtensions/);
        }
    });

    test('validates URL output and accepts all server formats', () => {
        for (const value of ['markdown', 'plain']) {
            settings['url.result'] = value;
            assert.strictEqual(config.url.result(), value);
        }
        for (const value of ['MarkDown', 'SimpleURL', '', 1]) {
            settings['url.result'] = value;
            assert.throws(() => config.url.result(), /puml\.url\.result.*markdown.*plain/);
        }
        settings.render = 'server';
        const formats = appliedRender(diagram.parentUri).formats();
        assert.deepStrictEqual(properties['puml.url.format'].enum, ['', ...formats]);
        for (const format of ['', ...formats]) {
            settings['url.format'] = format;
            assert.strictEqual(config.url.format(), format);
        }
    });

    test('passes arguments verbatim and keeps pages and maps in order', async () => {
        diagram.content = '@startuml\nA -> B: 你好\nnewpage\nB -> A: hi\n@enduml';
        settings.includePaths = ['styles'];
        const task = exportDiagram(diagram, 'svg');
        const results = (await task.promise).map(buffer => JSON.parse(buffer.toString()));
        assert.strictEqual(results.length, 4);
        results.forEach(({ args, input }, index) => {
            assert.strictEqual(input, diagram.content);
            assert.deepStrictEqual(args.slice(0, 2), ['-config', 'file with spaces']);
            assert.ok(args.includes('-Dplantuml.include.path=' + dir + path.delimiter + path.join(dir, 'styles')));
            assert.ok(args.includes(index < 2 ? '-pipe' : '-pipemap'));
            if (index < 2) assert.ok(args.includes('-tsvg'));
            assert.strictEqual(args[args.indexOf('-filename') + 1], 'source file.puml');
            assert.strictEqual(args[args.indexOf('-pipeimageindex') + 1], String(index % 2));
            assert.ok(!args.includes('-jar'));
        });
        assert.deepStrictEqual(task.processes, []);
    });

    test('resolves relative include directories consistently for native rendering and server URLs', async () => {
        settings.includePaths = ['styles', '', 'styles'];
        const styles = path.join(dir, 'styles');
        fs.mkdirSync(styles);
        fs.writeFileSync(path.join(styles, 'title.iuml'), 'title Included');
        diagram.content = '@startuml\n!include title.iuml\nA -> B\n@enduml';
        const [image] = await appliedRender(diagram.parentUri).render(diagram, 'svg', '').promise;
        const paths = JSON.parse(image.toString()).args.filter(arg => arg.startsWith('-Dplantuml.include.path='));
        assert.deepStrictEqual(paths, ['-Dplantuml.include.path=' + dir + path.delimiter + styles]);
        settings.render = 'server';
        assert.strictEqual(diagram.contentWithInclude, '@startuml\ntitle Included\nA -> B\n@enduml');
    });

    test('invalid renderer settings leave built-in completion available without starting the executable', async () => {
        settings.render = 'PlantUMLServer';
        const items = await languageCompletions(diagram.parentUri);
        assert.ok(items.names.has('actor'));
        assert.ok(!items.names.has('native_test_keyword'));
    });

    test('cancels in-flight pages without spawning later pages', async () => {
        diagram.content = '@startuml\nA -> B\nnewpage\nB -> A\n@enduml';
        const task = exportDiagram(diagram, 'svg');
        assert.strictEqual(task.processes.length, 2);
        const closed = task.processes.map(child => new Promise(resolve => {
            child.once('close', resolve);
        }));
        task.cancel();
        await assert.rejects(task.promise);
        await Promise.all(closed);
        assert.deepStrictEqual(task.processes, []);
    });

    test('reports a missing executable and keeps built-in completion available', async () => {
        settings['native.executable'] = path.join(dir, 'missing plantuml');
        const task = exportDiagram(diagram, 'svg');
        assert.deepStrictEqual(task.processes, []);
        await assert.rejects(task.promise, (err: RenderError) => /puml\.native\.executable/.test(err.error) && err.error.includes(settings['native.executable']));
        assert.ok((await languageCompletions(diagram.parentUri)).names.has('actor'));
    });

    test('reports a nonzero exit and preserves the last successful export', async () => {
        settings['native.args'].push('--fail');
        const file = path.join(dir, 'existing.svg');
        fs.writeFileSync(file, 'original');
        await assert.rejects(exportDiagram(diagram, 'svg', file).promise,
            (err: RenderError) => err.error.includes('42') && err.out.toString().includes('error diagram'));
        assert.strictEqual(fs.readFileSync(file, 'utf8'), 'original');
    });

    test('uses executable keywords only in Native mode and keeps PNG extraction local', async () => {
        const uri = diagram.parentUri;
        const native = await languageCompletions(uri);
        assert.ok(native.names.has('native_test_keyword') && native.names.has('actor'));
        settings.render = 'server';
        const server = await languageCompletions(uri);
        assert.ok(!server.names.has('native_test_keyword') && server.names.has('actor'));
        const image = vscode.Uri.file(path.join(dir, 'test image.png'));
        const metadata = await extractImageSource(image);
        assert.deepStrictEqual(JSON.parse(metadata).args, ['-config', 'file with spaces', '-metadata', image.fsPath]);
    });

    test('validates server concurrency independently of URL generation and native jobs', () => {
        settings['server.concurrency'] = 0;
        settings['server.url'] = ' http://localhost:8080/puml/ ';
        assert.strictEqual(config.server.url(diagram.parentUri), 'http://localhost:8080/puml');
        assert.strictEqual(config.native.concurrency(diagram.parentUri), 3);
        assert.throws(() => config.server.concurrency(), /puml\.server\.concurrency/);
    });

    test('rejects invalid concurrency before starting a native export', async () => {
        for (const value of [1.5, 0, -3, '2', null]) {
            settings['native.concurrency'] = value;
            const [result] = await executeExports([{ uri: diagram.parentUri, diagrams: [diagram], format: 'svg' }]);
            assert.strictEqual(result.status, 'failed');
            assert.match(result.errors.join(), /puml\.native\.concurrency/);
        }
        assert.deepStrictEqual(fs.readdirSync(dir), []);
    });

    test('returns every diagram in order with concurrent exports', async () => {
        settings['native.concurrency'] = 2;
        settings['export.subfolder'] = false;
        const diagrams = ['First', 'Second', 'Third'].map(name => {
            const item = new Diagram('@startuml ' + name + '\nA -> B\n@enduml');
            item.parentUri = diagram.parentUri;
            item.path = diagram.path;
            item.dir = dir;
            return item;
        });
        const results = await executeExports([{ uri: diagram.parentUri, diagrams, format: 'svg' }]);
        assert.deepStrictEqual(results.map(result => path.basename(result.files[0])), ['First.svg', 'Second.svg', 'Third.svg']);
    });

    function input(file: string, content: string, format = 'svg') {
        const uri = vscode.Uri.file(path.join(dir, file));
        fs.writeFileSync(uri.fsPath, content);
        return { uri, format };
    }

    test('shares native slots across files and concurrent commands, including after a failure', async () => {
        settings['export.subfolder'] = false;
        const files = Array.from({ length: 9 }, (_, i) => input(i + '.puml', '@startuml D' + i + '\nA -> B\n@enduml'));
        const renderer = appliedRender(files[0].uri);
        const render = renderer.render;
        let active = 0, peak = 0;
        renderer.render = (item, _format, file) => {
            peak = Math.max(++active, peak);
            const promise = new Promise<Buffer[]>((resolve, reject) => setTimeout(() => {
                active--;
                if (item.name === 'D2') reject(new Error('fixture failure'));
                else resolve([Buffer.from(file)]);
            }, 20));
            return { processes: [], promise, cancel() {} };
        };
        try {
            for (const limit of [3, 1]) {
                settings['native.concurrency'] = limit;
                peak = 0;
                const batches = await Promise.all([executeExports(files.slice(0, 5)), executeExports(files.slice(5))]);
                assert.strictEqual(peak, limit);
                assert.strictEqual(active, 0);
                assert.strictEqual(batches.flat().filter(result => result.status === 'success').length, 8);
                assert.strictEqual(batches[0][2].status, 'failed');
            }
        } finally {
            renderer.render = render;
        }
    });

    test('skips every participant of a page collision and keeps unrelated successes and failures', async () => {
        settings['export.subfolder'] = false;
        const existing = path.join(dir, 'Order-page1.svg');
        fs.writeFileSync(existing, 'untouched');
        fs.mkdirSync(path.join(dir, 'Blocked.svg'));
        const results = await executeExports([
            input('one.puml', '@startuml Order\nnewpage\n@enduml\n@startuml Good\nA -> B\n@enduml'),
            input('two.puml', '@startuml Order-page1\n@enduml\n@startuml Blocked\n@enduml'),
            { uri: vscode.Uri.file(path.join(dir, 'missing.puml')), format: 'svg' },
            input('three.puml', '@startuml **Order-page1**\n@enduml'),
        ]);
        assert.deepStrictEqual(results.map(r => r.status), ['skipped', 'success', 'skipped', 'failed', 'failed', 'skipped']);
        assert.strictEqual(fs.readFileSync(existing, 'utf8'), 'untouched');
        assert.ok(!fs.existsSync(path.join(dir, 'Order-page2.svg')));
        assert.ok(fs.existsSync(path.join(dir, 'Good.svg')));
        const report = formatReport(results, 100);
        for (const text of ['one.puml:1', 'two.puml:1', 'three.puml:1', existing, 'Good.svg', 'Blocked', 'missing.puml']) {
            assert.ok(report.includes(text), report);
        }
    });

    test('protects input text files and checks optional maps across different image formats', async () => {
        settings['export.subfolder'] = false;
        settings['export.mapFile'] = true;
        const source = '@startuml source\n@enduml';
        const results = await executeExports([
            input('source.txt', source, 'txt'),
            input('a.puml', '@startuml Shared\n@enduml'),
            input('b.puml', '@startuml Shared\n@enduml', 'png'),
        ]);
        assert.deepStrictEqual(results.map(r => r.status), ['skipped', 'skipped', 'skipped']);
        assert.match(results[1].errors.join(), /Shared\.cmapx/);
        assert.strictEqual(fs.readFileSync(path.join(dir, 'source.txt'), 'utf8'), source);
        assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['a.puml', 'b.puml', 'source.txt']);
    });

    test('aborts both server requests and can render again without a GET retry', async () => {
        settings.render = 'server';
        const requests: string[] = [];
        const closed: Promise<void>[] = [];
        let ready: () => void;
        const received = new Promise<void>(resolve => ready = resolve);
        const server = http.createServer((req, res) => {
            req.resume();
            requests.push(req.method);
            if (requests.length > 2) return res.end('<svg/>');
            closed.push(new Promise<void>(resolve => res.once('close', resolve)));
            if (requests.length === 2) ready();
        });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        try {
            const address = server.address();
            assert.ok(typeof address === 'object' && address);
            settings['server.url'] = 'http://127.0.0.1:' + address.port;
            const task = exportDiagram(diagram, 'svg');
            await received;
            task.cancel();
            await assert.rejects(task.promise);
            await Promise.all(closed);
            const pages = await exportDiagram(diagram, 'svg').promise;
            assert.strictEqual(pages.length, 2);
            assert.deepStrictEqual(requests, Array(4).fill('POST'));
        } finally {
            server.close();
        }
    });

    test('previews and exports with a server without accessing native settings', async () => {
        settings.render = 'server';
        let nativeReads = 0;
        Object.defineProperty(settings, 'native.executable', { get: () => { nativeReads++; return 'missing'; } });
        const server = http.createServer((req, res) => {
            req.resume();
            res.end(req.url.startsWith('/map/') ? '<map/>' : '<svg/>');
        });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        try {
            const address = server.address();
            assert.ok(typeof address === 'object' && address);
            settings['server.url'] = 'http://127.0.0.1:' + address.port;
            const preview = await exportDiagram(diagram, 'svg').promise;
            assert.deepStrictEqual(preview.map(buf => buf.toString()), ['<svg/>', '<map/>']);
            const file = path.join(dir, 'server.svg');
            await exportDiagram(diagram, 'svg', file).promise;
            assert.strictEqual(fs.readFileSync(file, 'utf8'), '<svg/>');
            assert.ok((await languageCompletions(diagram.parentUri)).names.has('actor'));
            assert.strictEqual(nativeReads, 0);
        } finally {
            server.close();
        }
    });

    test('retries GET on unsupported POST but leaves other failures alone', async () => {
        settings.render = 'server';
        const methods: string[] = [];
        let status = 503;
        const server = http.createServer((req, res) => {
            methods.push(req.method);
            req.resume();
            if (req.method === 'POST') res.writeHead(status).end();
            else res.end('<svg/>');
        });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        try {
            const address = server.address();
            assert.ok(typeof address === 'object' && address);
            settings['server.url'] = 'http://127.0.0.1:' + address.port + '/plantuml';
            const file = path.join(dir, 'diagram.svg');
            await assert.rejects(exportDiagram(diagram, 'svg', file).promise);
            assert.deepStrictEqual(methods, ['POST']);
            assert.ok(!fs.existsSync(file));
            status = 405;
            await exportDiagram(diagram, 'svg', file).promise;
            assert.deepStrictEqual(methods, ['POST', 'POST', 'GET']);
            assert.strictEqual(fs.readFileSync(file, 'utf8'), '<svg/>');
        } finally {
            server.close();
        }
    });

    if (process.env.PLANTUML_TEST_BIN) {
        test('renders and extracts a real Native diagram with includes, maps and multiple pages', async () => {
            settings['native.executable'] = process.env.PLANTUML_TEST_BIN;
            settings['native.args'] = [];
            fs.writeFileSync(path.join(dir, 'title.iuml'), 'title IncludedTitle');
            diagram.content = '@startuml\n!include title.iuml\nA -> B: [[https://example.org/ Hello]]\nnewpage\nB -> A: Bye\n@enduml';
            const [first, second, map] = await exportDiagram(diagram, 'svg').promise;
            assert.match(first.toString(), /IncludedTitle/);
            assert.match(second.toString(), /Bye/);
            assert.match(map.toString(), /https:\/\/example.org/);
            const [png] = await exportDiagram(diagram, 'png', path.join(dir, 'diagram.png')).promise;
            assert.strictEqual(png.toString(), path.join(dir, 'diagram-page1.png'));
            const source = await extractImageSource(vscode.Uri.file(png.toString()));
            assert.match(source, /A -> B/);
            const [html] = await appliedRender(diagram.parentUri).render(diagram, 'html', '').promise;
            assert.match(html.toString(), /<img .*data:image\/svg\+xml;base64,/);
        });

        test('generates the remaining advertised formats with Native', async () => {
            settings['native.executable'] = process.env.PLANTUML_TEST_BIN;
            settings['native.args'] = [];
            const renderer = appliedRender(diagram.parentUri);
            for (const [format, marker] of Object.entries({
                eps: '%!PS', pdf: '%PDF', txt: 'Hello', utxt: 'Hello', latex: '\\documentclass',
                'latex:nopreamble': '\\begin{tikzpicture}', vdx: '<VisioDocument', xmi: '<XMI', scxml: '<scxml'
            })) {
                const body = format === 'scxml' ? '[*] --> A'
                    : ['vdx', 'xmi'].includes(format) ? 'class A' : 'A -> B: Hello';
                const sample = new Diagram(`@startuml\n${body}\n@enduml`);
                const [data] = await renderer.render(sample, format, '').promise;
                assert.ok(data.includes(marker), format);
            }
        });
    }
});
