import * as Mocha from 'mocha';
import { readdirSync } from 'fs';
import { join } from 'path';

export async function run(): Promise<void> {
    const mocha = new Mocha({ ui: 'tdd', color: true, timeout: 100000 });
    for (const file of readdirSync(__dirname).filter(name => name.endsWith('.test.js'))) {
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
