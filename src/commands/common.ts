import { canRender } from '../plantuml/access';
import { commands, Disposable } from 'vscode';
import { showMessagePanel } from '../plantuml/tools';

export abstract class Command extends Disposable {

    private _disposable: Disposable;

    constructor(protected command: string) {
        super(() => this.dispose());
        this._disposable = commands.registerCommand(command, this.executeCatch, this);
    }

    dispose() {
        this._disposable && this._disposable.dispose();
    }

    async executeCatch(...args: any[]): Promise<void> {
        try {
            if (!canRender()) return;
            await this.execute(...args);
        } catch (error) {
            showMessagePanel(error);
        }
    }

    abstract execute(...args: any[]): any;

}
