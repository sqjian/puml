import * as vscode from 'vscode';

// Applies to commands, automatic completions and Markdown rendering alike.
// Re-evaluate on every request so granting trust needs no reload or replay.
export function canRender(uri?: vscode.Uri): boolean {
    const folders = vscode.workspace.workspaceFolders;
    return vscode.workspace.isTrusted &&
        (!uri || uri.scheme === 'file' || uri.scheme === 'untitled') &&
        (!folders?.length || folders.some(folder => folder.uri.scheme === 'file'));
}

export function requireRenderAccess(uri?: vscode.Uri): void {
    if (!canRender(uri)) throw new Error('PlantUML rendering requires a trusted file workspace.');
}

export function webLink(value: unknown): string | undefined {
    if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return;
    try {
        const url = new URL(value);
        if (!url.username && !url.password) return url.href;
    } catch {
        // Invalid links are inert.
    }
}
