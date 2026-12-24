import * as vscode from 'vscode';
import { bar, localize } from '../common';
import { showMessagePanel } from '../tools';
import { executeExports } from './execute';
import { ExportInput, ExportResult } from './plan';

function summary(results: ExportResult[]): string {
    const counts = { success: 0, skipped: 0, failed: 0 };
    for (const result of results) counts[result.status]++;
    return localize(68, counts.success, counts.skipped, counts.failed);
}

export function formatReport(results: ExportResult[], elapsed: number): string {
    const lines = [summary(results) + ' (' + elapsed + ' ms)'];
    for (const { source, status, files, errors } of results) {
        lines.push('[' + status + '] ' + source, ...files, ...errors);
    }
    return lines.join('\n');
}

export async function runExport(inputs: ExportInput[]) {
    const start = Date.now();
    try {
        const results = await executeExports(inputs, bar);
        if (!results.length) {
            void vscode.window.showInformationMessage(localize(29));
            return;
        }
        const elapsed = Date.now() - start;
        const viewReport = localize(26);
        const notify = results.some(r => r.status !== 'success')
            ? vscode.window.showWarningMessage : vscode.window.showInformationMessage;
        void notify(summary(results), viewReport).then(button => {
            if (button === viewReport) showMessagePanel(formatReport(results, elapsed));
        });
    } finally {
        bar.hide();
    }
}
