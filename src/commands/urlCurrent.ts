import { Command } from './common';
import { makeDocumentUrl } from '../plantuml/urlMaker/urlDocument';

export class CommandUrlCurrent extends Command {
    async execute() {
        await makeDocumentUrl(false);
    }
    constructor() {
        super('urlCurrent');
    }
}