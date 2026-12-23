const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const labels = require('../langs/lang.nls.json');
const keys = Object.keys(require('../package.nls.json')).sort();
const directory = path.join('out', 'l10n');
fs.mkdirSync(directory, { recursive: true });

function placeholders(text) {
    return (text.match(/\{\d+\}/g) || []).sort();
}

for (const file of fs.readdirSync('langs')) {
    const match = /^lang\.nls\.(.+)\.json$/.exec(file);
    if (!match) continue;
    const locale = match[1];
    const manifest = require('../package.nls.' + locale + '.json');
    assert.deepEqual(Object.keys(manifest).sort(), keys, locale + ' manifest keys');
    const translations = require('../langs/' + file);
    assert.equal(translations.length, labels.length, locale + ' label count');
    const bundle = {};
    labels.forEach((key, i) => {
        const value = translations[i];
        assert.ok(value, locale + ' missing label ' + i);
        assert.deepEqual(placeholders(value), placeholders(key), locale + ' placeholders for ' + i);
        bundle[key] = value;
    });
    fs.writeFileSync(path.join(directory, 'bundle.l10n.' + locale + '.json'), JSON.stringify(bundle));
}
