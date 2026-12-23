import { Command } from './common';
import { makeDocumentUrl } from '../plantuml/urlMaker/urlDocument';

export class CommandUrlDocument extends Command {
    async execute() {
        await makeDocumentUrl(true);
    }
    constructor() {
        super('urlDocument');
    }
}