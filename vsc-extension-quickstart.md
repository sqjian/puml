# Debugging puml in VS Code

Follow the [development setup](README.md#development) and open the repository
root in VS Code. Run `pnpm install --frozen-lockfile` before starting a session.

## Run the extension

1. Select **Run Extension** in Run and Debug and press F5. The `pnpm: watch`
   task builds the grammar and compiles TypeScript before starting the host.
2. Open a `.puml` or `.plantuml` file in the new window to activate the extension. Set
   breakpoints in `src/extension.ts` or a provider under `src/providers`.
3. After TypeScript changes compile, reload the extension host window.
   For grammar changes, run `pnpm buildsyntax` before reloading.

## Run the tests

Select **Launch Tests** and press F5 to debug the suites, or run `pnpm test`
in a terminal. Add suites as `test/*.test.ts` using Mocha's TDD interface.
The runner loads the compiled `*.test.js` files in `out/test`.
