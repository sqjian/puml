import * as vscode from 'vscode';
import { diagramAt } from '../diagram/tools';
import { Diagram } from '../diagram/diagram';

const macroDefRegex = /!(?:define|definelong) (\w+)(?:\(((?:,? *(?:\w)+ *(?:= *".+")?)+)\))?/i;
const macroCallRegex = /(!(?:define|definelong) )?(\w+)\(([\w, "]*)\)?/gi

export function macrosOf(target: vscode.TextDocument | Diagram, position: vscode.Position): MacroDefinition[] {
    if (!target) return [];
    const diagram = target instanceof Diagram ? target : diagramAt(target, position);
    if (!diagram) return [];

    const definitions = new Map<string, MacroDefinition>();
    for (const line of diagram.lines) {
        const match = macroDefRegex.exec(line);
        if (!match) continue;
        const name = match[1];
        let definition = definitions.get(name);
        if (!definition) {
            definition = new MacroDefinition(name);
            definitions.set(name, definition);
        }
        definition.addSignature(splitParams(match[2]));
    }
    return [...definitions.values()];
}

function splitParams(paramsString: string): string[] {
    return (paramsString || "")
        .split(",")
        .map(p => p.trim())
        .filter(p => p);
}

export function macroCallOf(line: vscode.TextLine, position: number): MacroCallInfo {
    let match: RegExpExecArray;

    macroCallRegex.lastIndex = 0;
    while (match = macroCallRegex.exec(line.text)) {
        var start = match.index;
        var end = match.index + match[0].length;

        if (start <= position && position <= end) {
            break;
        }
    }

    if (!match || match[1]) {
        return null
    }

    const macroName = match[2];
    const availableParameters = match[3].split(",").length;
    const activeParameter = line.text.substring(start, position).split(",").length - 1;

    return new MacroCallInfo(macroName, availableParameters, activeParameter);
}

export class MacroCallInfo {
    macroName: string;
    availableParameters: number;
    activeParameter: number;

    constructor(macroName: string, availableParameters: number, activeParameter: number) {
        this.macroName = macroName;
        this.availableParameters = availableParameters;
        this.activeParameter = activeParameter;
    }
}

export class MacroDefinition {
    private readonly signatures: string[][] = [];

    constructor(readonly name: string) { }

    public addSignature(params: string[]) {
        this.signatures.push(params);
        this.signatures.sort((left, right) => left.length - right.length);
    }

    public getSignatures(): readonly string[][] {
        return this.signatures;
    }

    public getDetailLabel(): string {
        const firstSignature = this.signatures[0];

        const signatureLabel = this.getSignatureLabel(firstSignature);

        let overloadLabel = "";
        if (this.signatures.length == 2) {
            overloadLabel = " (+1 overload)";
        } else if (this.signatures.length > 2) {
            overloadLabel = ` (+${this.signatures.length - 1} overloads)`;
        }

        return signatureLabel + overloadLabel;
    }

    public getSignatureLabel(params: string[]): string {
        let paramsLabel = "";
        if (params.length > 0) {
            paramsLabel = "(" + params.join(", ") + ")";
        }

        return this.name + paramsLabel;
    }
}
