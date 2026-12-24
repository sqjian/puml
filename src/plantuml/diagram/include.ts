import * as vscode from 'vscode';
import { requireRenderAccess } from '../access';
import * as path from 'path';
import * as fs from 'fs';
import { Diagram } from "./diagram";
import { config } from "../config";

// http://plantuml.com/en/preprocessing
const INCLUDE_REG = /^\s*!(include(?:sub)?)\s+(.+?)(?:!(\w+))?$/i;
const STARTSUB_TEST_REG = /^\s*!startsub\s+(\w+)/i;
const ENDSUB_TEST_REG = /^\s*!endsub\b/i;

const START_DIAGRAM_REG = /(^|\r?\n)\s*@start.*\r?\n/i;
const END_DIAGRAM_REG = /\r?\n\s*@end.*(\r?\n|$)(?!.*\r?\n\s*@end.*(\r?\n|$))/i;

export function getContentWithInclude(diagram: Diagram): string {
    requireRenderAccess(diagram.parentUri);
    const included = new Set<string>();
    const route = diagram.parentUri ? [diagram.parentUri.fsPath] : [];
    const subBlocks = new Map<string, Map<string, string[]>>();

    function expand(lines: string[], paths: string[]): string {
        return lines.map(line => {
            const match = INCLUDE_REG.exec(line);
            if (!match) return line;
            const target = match[2].trim();
            const file = path.isAbsolute(target) ? target : findFile(target, paths);
            if (!file) return line;
            const isSub = match[1].toLowerCase() === 'includesub';
            const sub = match[3];
            let content: string[];
            if (isSub) {
                if (!sub) return line;
                if (!subBlocks.has(file)) {
                    if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return line;
                    subBlocks.set(file, getSubBlocks(file));
                }
                content = subBlocks.get(file).get(sub);
                if (!content) return line;
            } else {
                if (included.has(file)) return '';
                if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return line;
                included.add(file);
                content = fs.readFileSync(file, 'utf8').split(/\r\n?|\n/);
            }
            const id = isSub ? file + '!' + sub : file;
            if (isSub && route.includes(id)) throw new Error('Include loop detected!\n' + [...route, id].join('\n'));
            route.push(id);
            const result = expand(content, getSearchPaths(vscode.Uri.file(file)));
            route.pop();
            return isSub ? result : result.replace(START_DIAGRAM_REG, '$1').replace(END_DIAGRAM_REG, '$1');
        }).join('\n');
    }
    return expand(diagram.lines, getSearchPaths(diagram.parentUri, diagram.dir));
}

function getSubBlocks(file: string): Map<string, string[]> {
    const blocks = new Map<string, string[]>();
    let current: string[];
    for (const line of fs.readFileSync(file, 'utf8').split(/\r\n?|\n/)) {
        const match = STARTSUB_TEST_REG.exec(line);
        if (match) {
            current = blocks.get(match[1]) ?? [];
            blocks.set(match[1], current);
        } else if (ENDSUB_TEST_REG.test(line)) {
            current = undefined;
        } else {
            current?.push(line);
        }
    }
    return blocks;
}

// Use the same order and base directory for the native include path and expanded server input.
export function getSearchPaths(uri: vscode.Uri, directory?: string): string[] {
    const source = directory || (uri?.scheme === 'file' ? path.dirname(uri.fsPath) : undefined);
    const folder = uri && vscode.workspace.getWorkspaceFolder(uri);
    const base = folder?.uri.fsPath || source;
    const paths = new Set<string>();
    if (source && path.isAbsolute(source)) paths.add(source);
    for (const dir of config.includePaths(uri)) {
        if (!dir) continue;
        if (path.isAbsolute(dir)) paths.add(dir);
        else if (base) paths.add(path.resolve(base, dir));
    }
    const root = config.diagramsRoot(uri);
    if (root) paths.add(root.fsPath);
    return [...paths];
}

function findFile(file: string, searchPaths: string[]): string {
    let found: string;
    for (let dir of searchPaths) {
        found = path.join(dir, file);
        if (fs.existsSync(found))
            return found
    }
    return undefined;
}
