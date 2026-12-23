import { env, Memento, Uri, window } from 'vscode';
import { extensionId, localize } from './common';

const marketplaceUrl = 'https://marketplace.visualstudio.com/items?itemName=' + extensionId;
const suppressionKey = 'suppressUpdateNotice';

export function isFeatureUpgrade(previous: string | undefined, version: string): boolean {
    if (!previous) return false;
    const [oldMajor, oldMinor] = previous.split('.').map(Number);
    const [major, minor] = version.split('.').map(Number);
    return major > oldMajor || (major === oldMajor && minor > oldMinor);
}

export async function notifyOnNewVersion(state: Memento, version: string,
    show: (message: string, ...actions: string[]) => Thenable<string | undefined> = window.showInformationMessage) {
    const previous = state.get<string>('version');
    if (previous === version) return;
    await state.update('version', version);
    if (!isFeatureUpgrade(previous, version) || state.get(suppressionKey, false)) return;

    const docs = localize(22);
    const notes = localize(23);
    const suppress = localize(24);
    const choice = await show(localize(25, version), docs, notes, suppress);
    if (choice === suppress) await state.update(suppressionKey, true);
    if (choice === docs || choice === notes) {
        const target = marketplaceUrl + (choice === notes ? '&ssr=false#changelog' : '');
        await env.openExternal(Uri.parse(target));
    }
}
