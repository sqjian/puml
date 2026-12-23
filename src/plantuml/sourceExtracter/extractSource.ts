import * as vscode from 'vscode';
import * as path from 'path';
import { localize, languageid, bar } from '../common';
import { runPlantUML } from '../renders/processWrapper';
import { showMessagePanel } from '../tools';

export async function extractImageSource(image: vscode.Uri): Promise<string> {
    const source = await runPlantUML(image, ['-metadata', image.fsPath]);
    return source.toString();
}

export async function extractSource() {
    const images = await vscode.window.showOpenDialog({
        openLabel: localize(32, null),
        canSelectMany: true,
        filters: { 'Images': ['png'] },
    });
    if (!images?.length) return;

    const sources: string[] = [];
    const errors: string[] = [];
    bar.show();
    try {
        for (const [index, image] of images.entries()) {
            bar.text = localize(33, null, index + 1, images.length, path.basename(image.fsPath));
            try {
                sources.push(await extractImageSource(image));
            } catch (err) {
                errors.push(`${image.fsPath}\n${err.error || err.message}`);
            }
        }
    } finally {
        bar.hide();
    }
    if (sources.length) {
        const doc = await vscode.workspace.openTextDocument({
            language: languageid,
            content: sources.join('\n')
        });
        await vscode.window.showTextDocument(doc);
    }
    if (errors.length) showMessagePanel(errors.join('\n'));
}
