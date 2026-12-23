const path = require('node:path');
const { runTests } = require('@vscode/test-electron');

runTests({
    version: process.env.VSCODE_VERSION || 'stable',
    vscodeExecutablePath: process.env.VSCODE_EXECUTABLE_PATH,
    extensionDevelopmentPath: process.env.EXTENSION_PATH || path.resolve(__dirname, '..'),
    extensionTestsPath: path.resolve(__dirname, '../out/test'),
    launchArgs: ['--disable-extensions']
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
