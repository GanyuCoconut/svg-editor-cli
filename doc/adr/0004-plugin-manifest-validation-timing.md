# ADR 0004: Plugin manifest validation timing

- Status: Accepted
- Date: 2026-12-17
- Related: `src/plugin/activatePlugin.ts`, `src/host/ConfigPluginLoader.ts`, `doc/part5/README.md`

## Context

Phase 2 requires the same registration path for code assembly and config assembly, and asks when `package.json` `contributes` should be checked relative to `activate`.

## Decisions

1. **Validate after `activate`, before commit.** `activatePlugin` begins staging, runs `plugin.activate(ctx)`, then compares the staged registration name sets with the declared `contributes` lists (`shapes` / `commands` / `decorators` / `attributes`). Only if the sets match does it commit; otherwise it rolls back every staged registration from that plugin.
2. **Config file structure is checked before any module load.** An invalid top-level `plugins.config.json` prints `error: invalid plugin config` and keeps default built-ins. Per-plugin failures (missing module, no default export, activate throw, duplicate name, manifest mismatch) roll back only that plugin and continue with the next entry.
3. **Code assembly and config assembly share `activatePlugin`.** Code assembly passes an explicit contributes object; config assembly reads the nearest `package.json` beside the resolved module. Neither path bypasses staging or rollback.

## Consequences

A plugin cannot partially remain registered after a manifest lie or activate failure. Built-ins loaded earlier stay intact. Authors must keep `contributes` synchronized with actual `register*` calls.
