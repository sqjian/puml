import * as assert from 'assert';
import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { config } from '../src/plantuml/config';
import { Diagram } from '../src/plantuml/diagram/diagram';
import { executeExports } from '../src/plantuml/exporter/execute';
import { exportDiagram } from '../src/plantuml/exporter/exportDiagram';
import { plantumlServer } from '../src/plantuml/renders/plantumlServer';

suite('Shared server concurrency', () => {
    const read = config.read;
    let server: http.Server, dir: string, address: string, limit: number, diagram: Diagram;
    const calls: string[] = [];

    setup(async () => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'puml-http-'));
        diagram = new Diagram('@startuml\nA -> B\n@enduml');
        diagram.parentUri = vscode.Uri.file(path.join(dir, 'test.puml'));
        diagram.dir = dir;
        calls.length = 0;
        limit = 1;
        server = http.createServer(req => {
            req.resume();
            calls.push(req.method + ' ' + req.url);
        });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        const endpoint = server.address();
        assert.ok(endpoint && typeof endpoint === 'object');
        address = 'http://127.0.0.1:' + endpoint.port + '/plantuml';
        config.read = (key, uri) => {
            const settings = { render: 'server', 'server.url': address, 'server.concurrency': limit,
                'export.mapFile': true, 'export.subfolder': false };
            return key in settings ? settings[key] : read.call(config, key, uri);
        };
    });

    teardown(() => {
        config.read = read;
        server.close();
        fs.rmSync(dir, { recursive: true, force: true });
    });

    test('bounds 128 page and map requests from eight files and writes every output', async () => {
        limit = 8;
        let active = 0, peak = 0;
        server.on('request', (_, res) => {
            peak = Math.max(++active, peak);
            setTimeout(() => {
                active--;
                res.end('data');
            }, 30);
        });
        const files = Array.from({ length: 8 }, (_, i) => {
            const uri = vscode.Uri.file(path.join(dir, i + '.puml'));
            fs.writeFileSync(uri.fsPath, Array.from({ length: 4 }, (_, j) =>
                '@startuml D' + i + j + '\nA -> B\nnewpage\nB -> A\n@enduml').join('\n'));
            return { uri, format: 'svg' };
        });
        const results = await executeExports(files);
        assert.strictEqual(calls.length, 128);
        assert.strictEqual(peak, 8);
        assert.strictEqual(results.length, 32);
        assert.ok(results.every(r => r.status === 'success' && r.files.length === 4 && r.files.every(fs.existsSync)));
    });

    test('prioritizes previews, drops cancelled waiters and keeps different base paths independent', async () => {
        let release: () => void;
        const held = new Promise<void>(resolve => {
            server.on('request', (_, res) => {
                if (calls.length !== 1) return res.end('ok');
                release = () => res.end('ok');
                resolve();
            });
        });
        const render = (format: string, preview = false) =>
            plantumlServer.render(diagram, format, preview ? '' : path.join(dir, format));
        const first = render('svg');
        await held;
        address = address.replace('http:', 'HTTP:') + '///';
        const later = render('png');
        const cancelled = render('txt');
        const preview = render('map', true);
        cancelled.cancel();
        address += 'other';
        try {
            await assert.rejects(cancelled.promise);
            await render('pdf').promise;
        } finally {
            release();
            await Promise.all([first.promise, later.promise, preview.promise]);
        }
        assert.deepStrictEqual(calls.map(call => call.split('/').slice(-3)[0]), ['svg', 'pdf', 'map', 'png']);
        assert.ok(!fs.existsSync(path.join(dir, 'txt')));
    });

    test('releases a failed slot without treating empty images as successful exports', async () => {
        server.on('request', (_, res) => res.end(calls.length === 1 ? '' : 'ok'));
        const file = path.join(dir, 'image.svg');
        await assert.rejects(plantumlServer.render(diagram, 'svg', file).promise);
        assert.ok(!fs.existsSync(file));
        await plantumlServer.render(diagram, 'svg', file).promise;
        assert.strictEqual(fs.readFileSync(file, 'utf8'), 'ok');
        assert.strictEqual(calls.length, 2);
    });

    test('requeues GET without deadlock or additional probes for a single slot', async () => {
        server.on('request', (req, res) => {
            if (req.method === 'POST') res.writeHead(405).end();
            else res.end('ok');
        });
        diagram.content = '@startuml\nA -> B\nnewpage\nB -> A\n@enduml';
        const pages = await exportDiagram(diagram, 'svg').promise;
        assert.strictEqual(pages.length, 4);
        assert.deepStrictEqual(calls.map(call => call.split(' ')[0]), ['POST', 'GET', 'GET', 'GET', 'GET']);
    });
});
