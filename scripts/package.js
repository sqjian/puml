const { cpSync, mkdirSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { createVSIX } = require('@vscode/vsce');
const { dependencies } = require('../package.json');

async function main() {
    // vsce cannot collect pnpm's symlink tree. Stage the two standalone
    // runtime packages beside out/src, where Node will resolve them.
    const modules = join('out', 'node_modules');
    mkdirSync(modules);
    try {
        for (const name of Object.keys(dependencies)) {
            const source = join('node_modules', name);
            const manifest = require(join(process.cwd(), source, 'package.json'));
            if (Object.keys(manifest.dependencies || {}).length) {
                throw new Error(`Update VSIX packaging to include transitive dependencies of ${name}`);
            }
            cpSync(source, join(modules, name), { recursive: true, dereference: true });
        }
        await createVSIX({ dependencies: false });
    } finally {
        rmSync(modules, { recursive: true });
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
