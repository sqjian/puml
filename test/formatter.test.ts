import { compile } from '../src/plantuml/formatter/ruleCompiler';
import * as assert from 'assert';
import { MatchPositions } from '../src/plantuml/formatter/matchPositions';
import { MultiRegExp2 } from '../src/plantuml/formatter/multiRegExp2'

suite("Formatter Tests", () => {
    test("MatchPositions", () => {
        let str = "1abc 1223 efg 45666789=";
        let reg = /[a-z]+/ig;
        let pos = new MatchPositions(str);
        let match: RegExpMatchArray;
        while (match = reg.exec(str)) {
            pos.AddPosition(match.index, reg.lastIndex - 1);
        }
        let reg2 = /(\d)\1+/ig;
        for (let t of pos.GetUnmatchedTexts()) {
            while (match = reg2.exec(t.text)) {
                pos.AddPosition(match.index, reg2.lastIndex - 1, t.offset);
            }
        }
        let ts = "";
        for (let t of pos.GetUnmatchedTexts()) {
            ts += t.text;
        }
        assert.equal(ts, "1 13  45789=");
    });
    test("tracks offsets for captured groups", () => {
        const matches = new MultiRegExp2(/(ab)(cd)/).exec('  abcd');
        assert.deepStrictEqual(matches.map(m => [m.capture, m.start, m.end]),
            [['abcd', 2, 5], ['ab', 2, 3], ['cd', 4, 5]]);
    });

    test("expands only named formatter variables while preserving escapes", () => {
        const { rules } = compile({ rules: [{ match: /{{leading}}NOTE\s+(left|right){{end}}/i }] },
            { leading: /^\s*/.source, end: /\s*$/.source });
        assert.ok(rules[0].match.exec('  note left   '));
        assert.throws(() => compile({ rules: [{ match: /{{missing}}/ }] }, {}), /missing/);
    });
});
