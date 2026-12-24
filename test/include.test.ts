import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { Diagram } from '../src/plantuml/diagram/diagram';
import { makeDiagramUrl } from '../src/plantuml/urlMaker/urlMaker';
import { getDiagramURIComponent } from '../src/plantuml/plantumlURL';

suite('Diagram source', () => {
    let dir: string;
    setup(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'puml-include-')); });
    teardown(() => fs.rmSync(dir, { recursive: true, force: true }));

    function diagram(content: string) {
        const source = new Diagram(content);
        source.parentUri = vscode.Uri.file(path.join(dir, 'main.puml'));
        return source;
    }

    test('reads sub-blocks once per expansion and sees subsequent external edits', () => {
        const file = path.join(dir, 'parts.iuml');
        fs.writeFileSync(file, '!startsub foo\nA -> B\n!endsub');
        const source = diagram(Array(30).fill('!includesub parts.iuml!foo').join('\n'));
        const io: typeof fs = require('fs');
        const read = io.readFileSync;
        let reads = 0;
        io.readFileSync = ((p, options) => {
            if (p === file) reads++;
            return read(p, options);
        }) as typeof fs.readFileSync;
        try {
            assert.strictEqual(source.contentWithInclude, Array(30).fill('A -> B').join('\n'));
            assert.strictEqual(reads, 1);
            fs.writeFileSync(file, '!startsub foo\nB -> A\n!endsub');
            assert.strictEqual(source.contentWithInclude, Array(30).fill('B -> A').join('\n'));
            assert.strictEqual(reads, 2);
        } finally {
            io.readFileSync = read;
        }
    });

    test('keeps include-once, missing references and sub-block loop detection independent', () => {
        fs.writeFileSync(path.join(dir, 'part.iuml'), 'title Example');
        assert.strictEqual(diagram('!include part.iuml\n!include part.iuml').contentWithInclude, 'title Example\n');
        fs.writeFileSync(path.join(dir, 'loop.iuml'), '!startsub x\n!includesub loop.iuml!x\n!endsub');
        assert.throws(() => diagram('!includesub loop.iuml!x').contentWithInclude, /Include loop/);
        assert.strictEqual(diagram('!includesub loop.iuml!missing').contentWithInclude, '!includesub loop.iuml!missing');
    });

    test('all pages share the same encoded source and omit the index on the first page', () => {
        const body = Array(20).fill('A -> B: hello').join('\nnewpage\n');
        const encoded = getDiagramURIComponent(body);
        const result = makeDiagramUrl(diagram(body), 'svg', undefined);
        assert.strictEqual(result.urls.length, 20);
        result.urls.forEach((url, i) => assert.ok(url.endsWith('/svg/' + (i ? i + '/' : '') + encoded)));
    });
});
