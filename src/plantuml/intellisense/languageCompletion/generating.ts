import * as vscode from 'vscode';
import { runPlantUML } from '../../renders/processWrapper';
import { LanguageWord, REG_CLEAN_LABEL } from './shared';

export async function getLanguageWords(uri: vscode.Uri): Promise<LanguageWord[]> {
    try {
        const output = await runPlantUML(uri, ['-language']);
        return processWords(output.toString());
    } catch {
        // Completion is also available before the user has installed PlantUML.
        return [];
    }
}

function processWords(value: string): LanguageWord[] {
    let results: LanguageWord[] = [];
    let words = value.split('\n').map(w => w.trim());
    let curKind: vscode.CompletionItemKind = undefined;
    words.forEach(
        word => {
            if (!word) return;
            let label = word.replace(REG_CLEAN_LABEL, "");
            if (!label) return;
            if (word.substr(0, 1) == ';') {
                switch (word) {
                    case ";type":
                        curKind = vscode.CompletionItemKind.Struct
                        return;
                    case ";keyword":
                        curKind = vscode.CompletionItemKind.Keyword
                        return;
                    case ";preprocessor":
                        curKind = vscode.CompletionItemKind.Function
                        return;
                    case ";skinparameter":
                        curKind = vscode.CompletionItemKind.Field
                        return;
                    case ";color":
                        curKind = vscode.CompletionItemKind.Color
                        return;
                    default:
                        return;
                }
            }
            if (!curKind) return;
            results.push(<LanguageWord>{ label: label, name: word, kind: curKind });
        }
    )
    return results;
}
