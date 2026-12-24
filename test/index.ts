import * as Mocha from 'mocha';
import { existsSync, readdirSync } from 'fs';
import { join } from 'path';

export async function run(): Promise<void> {
    const mocha = new Mocha({ ui: 'tdd', color: true, timeout: 100000 });
    for (const file of readdirSync(__dirname).filter(name => name.endsWith('.test.js'))) {
        // A watch build can leave compiled tests behind when a source file is removed.
        if (!existsSync(join(__dirname, '../../test', file.replace(/\.js$/, '.ts')))) continue;
        mocha.addFile(join(__dirname, file));
    }
    await new Promise<void>((resolve, reject) => {
        mocha.run(failures => {
            if (failures || !mocha.suite.total()) {
                reject(new Error(`${failures} failed out of ${mocha.suite.total()} tests`));
            } else {
                resolve();
            }
        });
    });
}
