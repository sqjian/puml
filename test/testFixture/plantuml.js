// Stand-in executable for the extension tests. Capture the exact argv and stdin.
if (process.env.PUML_SCENARIO === 'restricted') {
    require('fs').writeFileSync(process.env.PUML_TEST_MARKER, 'invoked');
}
const args = process.argv.slice(2);
const input = require('fs').readFileSync(0, 'utf8');
if (args.includes('-language')) {
    process.stdout.write(';keyword\n;1\nnative_test_keyword\n;EOF\n');
} else if (args.includes('--fail')) {
    process.stdout.write('<svg>error diagram</svg>');
    process.exitCode = 42;
} else {
    process.stdout.write(JSON.stringify({ args, input }));
}
