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

interface FileSubBlocks {
    [key: string]: string[];
}

interface DictIncluded {
    [key: string]: boolean;
}

let _included: DictIncluded = {};
let _route: string[] = []

export function getContentWithInclude(diagram: Diagram): string {
    requireRenderAccess(diagram.parentUri);
    _included = {};
    if (diagram.parentUri) {
        _route = [diagram.parentUri.fsPath];
    } else {
        _route = [];
    }
    return resolveInclude(diagram.lines, getSearchPaths(diagram.parentUri, diagram.dir));
}

function resolveInclude(content: string | string[], searchPaths: string[]): string {
    let lines = content instanceof Array ? content : content.replace(/\r\n|\r/g, "\n").split('\n');
    let processedLines = lines.map(line => line.replace(
        INCLUDE_REG,
        (match: string, ...args: string[]) => {
            let Action = args[0].toLowerCase();
            let target = args[1].trim();
            let sub = args[2];
            let file = path.isAbsolute(target) ? target : findFile(target, searchPaths);
            let result: string;
            if (Action == "include") {
                result = getIncludeContent(file);
            } else {
                result = getIncludesubContent(file, sub);
            }
            return result === undefined ? match : result;
        }
    ));
    return processedLines.join('\n');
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

function getIncludeContent(file: string): string {
    if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) return undefined
    // console.log('Entering:', file);
    if (_included[file]) {
        // console.log("Ignore file already included:", file);
        return "";
    }
    _route.push(file);
    // TODO: read from editor for unsave changes
    let content = fs.readFileSync(file).toString();
    _included[file] = true;
    let result = resolveInclude(content, getSearchPaths(vscode.Uri.file(file)));
    _route.pop();
    // console.log('Leaving:', file);

    result = result.replace(START_DIAGRAM_REG, "$1");
    result = result.replace(END_DIAGRAM_REG, "$1");

    return result;
}

function getIncludesubContent(file: string, sub: string): string {
    if (!file || !sub) return undefined
    let identifier = `${file}!${sub}`;
    // // Disable sub block duplication check, to keep same behavior with PlantUML project
    // if (included[file]) {
    //     // console.log("ignore block already included:", file);
    //     return "";
    // }
    // console.log('Entering:', identifier);
    let find = findInArray(_route, identifier);
    if (find >= 0) {
        throw 'Include loop detected!' + '\n\n' + makeLoopInfo(find);
    }
    _route.push(identifier);
    let result: string = undefined;
    let blocks = getSubBlocks(file);
    if (blocks) {
        // included[identifier] = true;
        result = resolveInclude(blocks[sub], getSearchPaths(vscode.Uri.file(file)));
    }
    _route.pop();
    // console.log('Leaving:', identifier);
    return result;
}

function getSubBlocks(file: string): FileSubBlocks {
    if (!file) return {};
    let blocks: FileSubBlocks = {};
    // TODO: read from editor for unsave changes
    let lines = fs.readFileSync(file).toString().split('\n');
    let subName = "";
    let match: RegExpMatchArray;
    for (let line of lines) {
        match = STARTSUB_TEST_REG.exec(line);
        if (match) {
            subName = match[1];
            continue;
        } else if (ENDSUB_TEST_REG.test(line)) {
            subName = "";
            continue;
        } else {
            if (subName) {
                if (!blocks[subName]) blocks[subName] = [];
                blocks[subName].push(line);
            }
        }
    }
    return blocks;
}

function findInArray<T>(arr: T[], find: T): number {
    for (let i = 0; i < arr.length; i++) {
        if (arr[i] == find) return i;
    }
    return -1;
}

function makeLoopInfo(loopID: number): string {
    let lines: string[] = [];
    for (let i = 0; i < loopID; i++) {
        lines.push(_route[i]);
    }
    lines.push('|-> ' + _route[loopID]);
    for (let i = loopID + 1; i < _route.length - 1; i++) {
        lines.push('|   ' + _route[loopID]);
    }
    lines.push('|<- ' + _route[_route.length - 1]);
    return lines.join('\n');
}
