import { Command } from './common';
import { extractSource } from '../plantuml/sourceExtractor/extractSource';

export class CommandExtractSource extends Command {
    async execute() {
        await extractSource();
    }
    constructor() {
        super('extractSource');
    }
}
