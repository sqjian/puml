const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { runTests, downloadAndUnzipVSCode } = require('@vscode/test-electron');

const executable = path.resolve(__dirname, '../test/testFixture/plantuml.js');

// Each folder has its own scan policy. Leave the final one on 2.x settings only.
function migrationWorkspace(root, endpoint) {
    const folders = ['server', 'defaults', 'custom', 'disabled', 'wildcard', 'legacy'];
    for (const name of folders) {
        const folder = path.join(root, name);
        fs.mkdirSync(path.join(folder, '.vscode'), { recursive: true });
        if (name === 'legacy') continue;
        const extensions = { server: ['.puml'], custom: ['.java'], disabled: [], wildcard: ['.*'] };
        const args = [executable, '--preview'];
        if (name === 'defaults') args.push('--exclusive', path.join(folder, 'active'));
        fs.writeFileSync(path.join(folder, '.vscode', 'settings.json'), JSON.stringify({
            'puml.render': name === 'server' ? 'server' : 'native',
            'puml.native.executable': process.execPath,
            'puml.native.args': args,
            'puml.server.url': ['server', 'custom'].includes(name) ? endpoint + '/' + name : undefined,
            'puml.includePaths': ['styles'],
            'puml.diagramsRoot': 'src',
            'puml.native.concurrency': 1,
            'puml.export.fileExtensions': extensions[name],
            'puml.export.includeFolderHierarchy': name === 'defaults',
            'puml.export.subfolder': false,
            'puml.export.outDir': 'images',
            'puml.export.format': 'svg',
        }));
        const nested = path.join(folder, 'src', 'nested');
        fs.mkdirSync(nested, { recursive: true });
        fs.mkdirSync(path.join(folder, 'styles'));
        fs.writeFileSync(path.join(folder, 'styles', 'title.iuml'), 'title ' + name);
        for (const file of ['short.puml', 'long.plantuml', 'embedded.java', 'noExtension']) {
            fs.writeFileSync(path.join(nested, file), '@startuml\nA -> B\n@enduml');
        }
        fs.writeFileSync(path.join(folder, 'outside.puml'), '@startuml\nA -> B\n@enduml');
    }
    const file = path.join(root, 'migration.code-workspace');
    fs.writeFileSync(file, JSON.stringify({ folders: folders.map(path => ({ path })) }));
    return file;
}

async function main() {
    const version = process.env.VSCODE_VERSION || 'stable';
    const vscodeExecutablePath = process.env.VSCODE_EXECUTABLE_PATH || await downloadAndUnzipVSCode({ version });
    const extensionDevelopmentPath = path.resolve(process.env.EXTENSION_PATH || path.join(__dirname, '..'));
    const cases = process.env.PUML_TEST_CASE ? [process.env.PUML_TEST_CASE]
        : process.argv.includes('--smoke') ? ['language', 'command', 'markdown', 'restricted', 'migration']
        : process.argv.includes('--benchmark') ? ['benchmark'] : ['suite'];
    for (const scenario of cases) {
        // An empty profile and workspace make activation independent of earlier tests.
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'puml-vscode-'));
        const profile = path.join(dir, 'profile');
        const workspace = path.join(dir, 'workspace');
        fs.mkdirSync(workspace);
        fs.mkdirSync(path.join(profile, 'User'), { recursive: true });
        const requests = [];
        const server = http.createServer((req, res) => {
            requests.push(req.method + ' ' + req.url);
            req.resume();
            res.end('<svg/>');
        });
        if (['restricted', 'migration', 'markdown'].includes(scenario)) {
            await new Promise((resolve, reject) => {
                server.once('error', reject);
                server.listen(0, '127.0.0.1', resolve);
            });
        }
        const endpoint = server.listening && 'http://127.0.0.1:' + server.address().port;
        fs.writeFileSync(path.join(profile, 'User/settings.json'), JSON.stringify({
            'telemetry.telemetryLevel': 'off',
            'workbench.startupEditor': 'none',
            'chat.disableAIFeatures': true,
            'security.workspace.trust.startupPrompt': 'never',
            ...(scenario === 'benchmark' && {
                'puml.render': 'server',
                'puml.server.url': 'http://127.0.0.1:5000',
                'puml.native.executable': process.env.PLANTUML_TEST_BIN || process.execPath,
                'puml.native.args': process.env.PLANTUML_TEST_BIN ? [] : [executable],
            }),
            ...(scenario === 'suite' && {
                'puml.native.executable': process.execPath,
                'puml.native.args': [executable, '--preview'],
            }),
            ...(scenario === 'restricted' && {
                'puml.native.executable': process.execPath,
                'puml.native.args': [executable],
                'puml.server.url': endpoint,
                'puml.export.format': 'svg',
                'puml.url.format': 'svg',
            }),
            ...(scenario === 'markdown' && { 'puml.server.url': endpoint, 'puml.url.format': 'svg' }),
            ...(scenario === 'migration' && {
                'puml.url.format': 'pdf',
                'puml.url.result': 'plain',
                'plantuml.render': 'PlantUMLServer',
                'plantuml.bin': process.execPath,
                'plantuml.binArgs': [executable, '--legacy'],
                'plantuml.server': endpoint,
                'plantuml.fileExtensions': '.java',
                'plantuml.exportOutDir': 'legacy-output',
            }),
        }));
        try {
            await runTests({
                vscodeExecutablePath, extensionDevelopmentPath,
                extensionTestsPath: path.resolve(__dirname, '../out/test',
                    scenario === 'suite' ? 'index' : scenario === 'benchmark' ? 'performance' : 'smoke'),
                extensionTestsEnv: { PUML_SCENARIO: scenario, PUML_TEST_MARKER: path.join(dir, 'invoked'), EXTENSION_PATH: extensionDevelopmentPath },
                enableWorkspaceTrust: scenario === 'restricted',
                launchArgs: ['--disable-extensions', '--user-data-dir=' + profile,
                    scenario === 'migration' ? migrationWorkspace(workspace, endpoint) : workspace],
            });
            const expected = scenario === 'migration' ? ['POST /server/svg/0/om80'] : [];
            if (scenario !== 'markdown') assert.deepEqual(requests, expected, 'rendering requests in ' + scenario);
            if (fs.existsSync(path.join(dir, 'invoked'))) throw new Error('Unexpected native process in ' + scenario);
            const logs = path.join(profile, 'logs');
            for (const file of fs.readdirSync(logs, { recursive: true })) {
                if (!file.endsWith('exthost.log') && !file.endsWith('-puml.log')) continue;
                const lines = fs.readFileSync(path.join(logs, file), 'utf8').split('\n');
                const failure = lines.find(l => /\[(error|warning)\].*sqjian\.puml/i.test(l) ||
                    (file.endsWith('-puml.log') && /TypeError|ReferenceError/.test(l)));
                if (failure) throw new Error(file + '\n' + failure);
            }
        } finally {
            if (server.listening) server.close();
            fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4 });
        }
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
