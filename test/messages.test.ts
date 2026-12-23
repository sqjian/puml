import * as assert from 'assert';
import { isFeatureUpgrade, notifyOnNewVersion } from '../src/plantuml/messages';
import { localize } from '../src/plantuml/common';
import { Memento } from 'vscode';

suite('Release notifications', () => {
    test('compares version numbers and skips initial installs, patches and downgrades', () => {
        assert.ok(isFeatureUpgrade('2.9.1', '2.10.0'));
        for (const previous of [undefined, '2.10.0', '2.11.0', '3.0.0']) {
            assert.ok(!isFeatureUpgrade(previous, '2.10.1'));
        }
    });

    test('only suppresses future updates after an explicit choice', async () => {
        const state = new Map<string, unknown>([['version', '2.9.0']]);
        const store = {
            keys: () => [...state.keys()],
            get: (key: string) => state.get(key),
            update: async (key, value) => { state.set(key, value); },
        } as Memento;
        await notifyOnNewVersion(store, '2.10.0', async () => undefined);
        assert.strictEqual(state.get('version'), '2.10.0');
        assert.ok(!state.get('suppressUpdateNotice'));
        await notifyOnNewVersion(store, '2.11.0', async () => localize(24));
        assert.strictEqual(state.get('suppressUpdateNotice'), true);
        await notifyOnNewVersion(store, '2.12.0', async () => assert.fail('suppressed'));
    });
});
