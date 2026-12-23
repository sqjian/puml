import type { StatusBarItem } from 'vscode';
import { localize } from '../common';
import { RenderError } from '../renders/interfaces';
import { parseError } from '../tools';
import { appliedRender } from './appliedRender';
import { exportFile, FileAndFormat } from './exportURI';

interface ExportFilesResult {
    results: Buffer[][][];
    errors: RenderError[];
}

export async function exportFiles(files: FileAndFormat[], bar?: StatusBarItem): Promise<ExportFilesResult> {
    const errors: RenderError[] = [];
    const results: Buffer[][][] = [];
    async function run(file: FileAndFormat, index: number) {
        try {
            const diagrams = await exportFile(file, bar);
            if (diagrams.length) results[index] = diagrams;
        } catch (error) {
            const details = parseError(error);
            errors.push(...parseError(localize(11, details.length, file.uri.fsPath)), ...details);
        }
    }

    // Each native file already runs up to its own diagram limit. Queue these files
    // independently of server requests, regardless of which workspace folder comes first.
    const limited = files.map(file => appliedRender(file.uri).limitConcurrency());
    let nativeQueue = Promise.resolve();
    await Promise.all(files.map((file, index) => {
        if (!limited[index]) return run(file, index);
        nativeQueue = nativeQueue.then(() => run(file, index));
        return nativeQueue;
    }));
    return { results: results.filter(Boolean), errors };
}
