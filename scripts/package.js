const fs = require('node:fs');
const { join } = require('node:path');
const { createVSIX } = require('@vscode/vsce');

// Watch builds can leave obsolete JS in out/src after a rename. Include only current sources.
const outputs = fs.readdirSync('src', { recursive: true })
    .filter(file => file.endsWith('.ts') && !file.endsWith('.d.ts'))
    .map(file => '!out/src/' + file.replaceAll('\\', '/').replace(/\.ts$/, '.js'));
const ignoreFile = join('out', '.vsixignore');
fs.writeFileSync(ignoreFile, [fs.readFileSync('.vscodeignore', 'utf8'), 'out/src/**', 'out/.vsixignore', ...outputs].join('\n'));

createVSIX({ dependencies: false, githubBranch: 'main', ignoreFile }).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
