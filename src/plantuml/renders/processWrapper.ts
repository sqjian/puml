import { requireRenderAccess } from '../access';
import { ChildProcess, spawn } from 'child_process';
import { Uri } from 'vscode';
import { localize } from '../common';
import { config } from '../config';
import { RenderError } from './interfaces';

/** Run the configured executable directly. Only rendering tasks need to track cancellation. */
export function runPlantUML(uri: Uri, args: string[], input = '', processes?: ChildProcess[]): Promise<Buffer> {
    requireRenderAccess(uri);
    const bin = config.native.executable(uri);
    return new Promise((resolve, reject) => {
        const stdout: Buffer[] = [];
        const stderr: Buffer[] = [];
        const fail = (error: string) => reject(<RenderError>{ error, out: Buffer.concat(stdout) });

        let child: ChildProcess;
        try {
            child = spawn(bin, [...config.native.args(uri), ...args]);
        } catch (err) {
            fail(localize(5, bin, err.message));
            return;
        }
        child.once('error', err => fail(localize(5, bin, err.message)));
        // A failed spawn reports its error asynchronously. Its stdin has no reader.
        if (!child.pid) return;
        processes?.push(child);
        child.stdout.on('data', chunk => stdout.push(chunk));
        child.stderr.on('data', chunk => stderr.push(chunk));
        // An early exit may close stdin before a large diagram has been written.
        let writeError: Error;
        child.stdin.on('error', err => writeError = err);
        child.once('close', (code, signal) => {
            if (processes) processes.splice(processes.indexOf(child), 1);
            if (code !== 0 || writeError) {
                fail(Buffer.concat(stderr).toString().trim() || writeError?.message || localize(6, signal || code));
                return;
            }
            resolve(Buffer.concat(stdout));
        });
        child.stdin.end(input);
    });
}
