// Stand-in executable for the extension tests. Capture the exact argv and stdin.
if (process.env.PUML_SCENARIO === 'restricted' || process.argv.includes('--legacy')) {
    require('fs').writeFileSync(process.env.PUML_TEST_MARKER, 'invoked');
}
const args = process.argv.slice(2);
if (args.includes('--exclusive')) {
    // Fail overlapping exports when this folder's native concurrency limit is one.
    const fs = require('fs');
    const lock = args[args.indexOf('--exclusive') + 1];
    fs.writeFileSync(lock, '', { flag: 'wx' });
    setTimeout(() => fs.unlinkSync(lock), 200);
}
const input = require('fs').readFileSync(0, 'utf8');
if (args.includes('-language')) {
    process.stdout.write(';keyword\n;1\nnative_test_keyword\n;EOF\n');
} else if (args.includes('--preview')) {
    process.stdout.write(args.includes('-pipemap') ? '<map/>' :
        '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="50"><text y="20">PlantUML</text></svg>');
} else if (args.includes('--fail')) {
    process.stdout.write('<svg>error diagram</svg>');
    process.exitCode = 42;
} else {
    process.stdout.write(JSON.stringify({ args, input }));
}
