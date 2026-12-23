const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { runTests, downloadAndUnzipVSCode } = require('@vscode/test-electron');

async function main() {
    const version = process.env.VSCODE_VERSION || 'stable';
    const vscodeExecutablePath = process.env.VSCODE_EXECUTABLE_PATH || await downloadAndUnzipVSCode({ version });
    const extensionDevelopmentPath = path.resolve(process.env.EXTENSION_PATH || path.join(__dirname, '..'));
    const cases = process.env.PUML_TEST_CASE ? [process.env.PUML_TEST_CASE] : process.argv.includes('--smoke') ? ['language', 'command', 'markdown', 'restricted'] : ['suite'];
    for (const scenario of cases) {
        // An empty profile and workspace make activation independent of earlier tests.
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'puml-vscode-'));
        const profile = path.join(dir, 'profile');
        const workspace = path.join(dir, 'workspace');
        fs.mkdirSync(workspace);
        fs.mkdirSync(path.join(profile, 'User'), { recursive: true });
        let requests = 0;
        const server = http.createServer((req, res) => {
            requests++;
            req.resume();
            res.end('<svg/>');
        });
        if (scenario === 'restricted') {
            await new Promise((resolve, reject) => {
                server.once('error', reject);
                server.listen(0, '127.0.0.1', resolve);
            });
        }
        fs.writeFileSync(path.join(profile, 'User/settings.json'), JSON.stringify({
            'telemetry.telemetryLevel': 'off',
            'workbench.startupEditor': 'none',
            'chat.disableAIFeatures': true,
            'security.workspace.trust.startupPrompt': 'never',
            ...(scenario === 'suite' && {
                'plantuml.bin': process.execPath,
                'plantuml.binArgs': [path.resolve(__dirname, '../test/testFixture/plantuml.js'), '--preview'],
            }),
            ...(scenario === 'restricted' && {
                'plantuml.bin': process.execPath,
                'plantuml.binArgs': [path.resolve(__dirname, '../test/testFixture/plantuml.js')],
                'plantuml.server': 'http://127.0.0.1:' + server.address().port,
                'plantuml.exportFormat': 'svg',
                'plantuml.urlFormat': 'svg',
            }),
        }));
        try {
            await runTests({
                vscodeExecutablePath, extensionDevelopmentPath,
                extensionTestsPath: path.resolve(__dirname, '../out/test', scenario === 'suite' ? 'index' : 'smoke'),
                extensionTestsEnv: { PUML_SCENARIO: scenario, PUML_TEST_MARKER: path.join(dir, 'invoked'), EXTENSION_PATH: extensionDevelopmentPath },
                enableWorkspaceTrust: scenario === 'restricted',
                launchArgs: ['--disable-extensions', '--user-data-dir=' + profile, workspace],
            });
            if (requests) throw new Error('Unexpected rendering requests in Restricted Mode: ' + requests);
            if (fs.existsSync(path.join(dir, 'invoked'))) throw new Error('Unexpected native process in Restricted Mode');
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
