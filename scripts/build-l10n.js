const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const labels = require('../langs/lang.nls.json');
const manifest = require('../package.json');
const refs = [...JSON.stringify(manifest).matchAll(/"%([^"%]+)%"/g)].map(match => match[1]);
const keys = [...new Set(refs)].sort();
const locales = fs.readdirSync('.').filter(name => /^package\.nls\..+\.json$/.test(name));
assert.deepEqual(locales.map(name => name.replace('package.', 'lang.')).sort(),
    fs.readdirSync('langs').filter(name => /^lang\.nls\..+\.json$/.test(name)).sort(), 'translation locales');
checkManifest(require('../package.nls.json'), 'en');
const directory = path.join('out', 'l10n');
fs.mkdirSync(directory, { recursive: true });

function checkManifest(messages, locale) {
    assert.deepEqual(Object.keys(messages).sort(), keys, locale + ' manifest keys');
    for (const key of keys) assert.ok(messages[key]?.trim(), locale + ' missing ' + key);
}

function placeholders(text) {
    return (text.match(/\{\d+\}/g) || []).sort();
}

for (const file of fs.readdirSync('langs')) {
    const match = /^lang\.nls\.(.+)\.json$/.exec(file);
    if (!match) continue;
    const locale = match[1];
    checkManifest(require('../package.nls.' + locale + '.json'), locale);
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
