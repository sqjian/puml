import * as vscode from 'vscode';
import * as path from 'path';

import * as title from './title';
import { DiagramType, getType } from './type';
import { getContentWithInclude } from './include';

export const diagramStartReg = /@start(\w+)/i;
export const diagramEndReg = /@end(\w+)/i;

export class Diagram {
    document: vscode.TextDocument;
    parentUri: vscode.Uri;
    path: string;
    fileName: string;
    dir: string;
    content: string;
    start: vscode.Position;
    end: vscode.Position;
    private _lines: string[] = undefined;
    private _type: DiagramType = undefined;
    private _nameRaw: string = undefined;
    private _name: string = undefined;
    private _pageCount: number = undefined;
    private _contentWithInclude: string = undefined;

    constructor(content: string, document?: vscode.TextDocument, start?: vscode.Position, end?: vscode.Position, readonly index = 0) {
        this.content = content;
        if (!document) return;
        this.document = document;
        this.start = start;
        this.end = end;
        this.parentUri = document.uri;
        this.path = this.document.uri.fsPath;
        this.fileName = path.basename(this.path);
        let i = this.fileName.lastIndexOf(".");
        if (i >= 0) this.fileName = this.fileName.substr(0, i);
        this.dir = path.dirname(this.path);
        if (!path.isAbsolute(this.dir)) this.dir = "";
    }
    public get pageCount(): number {
        if (this._pageCount !== undefined) {
            return this._pageCount;
        }
        this._pageCount = 1;
        if (this.lines) {
            let regNewPage = /^\s*newpage\b/i;
            for (let text of this.lines) {
                if (regNewPage.test(text)) this._pageCount++;
            }
        }
        return this._pageCount;
    }
    public get type(): DiagramType {
        return this._type || (this._type = getType(this));
    }
    public get name(): string {
        if (this._name == undefined) this.getTitle()
        return this._name
    }
    public get nameRaw(): string {
        if (this._name == undefined) this.getTitle()
        return this._nameRaw
    }
    public get lines(): string[] {
        return this._lines || (this._lines = this.content.replace(/\r\n|\r/g, "\n").split('\n'));
    }
    public get contentWithInclude(): string {
        return this._contentWithInclude || (this._contentWithInclude = getContentWithInclude(this));
    }
    isEqual(d: Diagram): boolean {
        if (this.parentUri.toString() !== d.parentUri.toString()) return false;
        if (!this.start || !d.start) return false;
        if (!this.start.isEqual(d.start)) return false;
        return true;
    }
    private getTitle() {
        const first = this.content.split(/\r|\n/, 1)[0];
        const matches = first.match(/@start(\w+)\s+(.+?)\s*$/i);
        if (matches) {
            this._nameRaw = matches[2];
            this._name = title.Deal(this._nameRaw);
            return;
        }
        if (this.start && this.end) {
            if (this.index)
                this._name = `${this.fileName}-${this.index}`;
            else
                this._name = this.fileName;
        } else {
            this._name = "";
        }
    }
}
