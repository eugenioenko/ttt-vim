# ttt-vim

A Vim compatibility layer for the [ttt](https://github.com/eugenioenko/ttt)
editor, implemented as a single Lua plugin. Modal editing, the operator × motion
× text-object grammar, visual modes, registers, marks, macros, dot-repeat, a
`:` command line, and `/` search.

Originally built in [ttt#386](https://github.com/eugenioenko/ttt/issues/386).

> **Requires ttt 1.1.0 or newer.** The plugin depends on core additions in 1.1.0
> — the key interceptor's precedence over Escape (needed to leave insert mode)
> and the `ttt.command_line` API (needed for `:` and `/`). On older builds Esc
> will not return you to normal mode and the command line will not open. The
> manifest declares `api: 2`, so an older editor refuses to load it rather than
> running it half-broken.

See [REFERENCE.md](REFERENCE.md) for the full list of supported keys, the
substitution regex subset, design notes, and known gaps.

## Install

Copy this repo's plugin files into a plugin directory ttt scans — either
`~/.config/ttt/plugins/vim/` or `<workspace>/plugins/vim/`:

```
plugin.ttt.json
init.lua
```

On first launch ttt will prompt to approve the plugin's permissions
(`keybindings`, `editor.read`, `editor.write`, `commands`, `fs.write`,
`settings`).

## Configuration

Settings live under a `vim` object in `settings.json`:

| Key | Default | Effect |
|---|---|---|
| `vim.enabled` | `true` | Start with Vim mode active. |
| `vim.clipboard` | `false` | Mirror the unnamed register to the system clipboard. |

## Development & testing

The test suite drives the real ttt binary via its `--exec` debug harness. It
does not download a release — it builds ttt from source so the binary always
matches the ttt it is tested against.

```sh
npm install
npm test          # builds ttt, then runs the vitest suite
```

`npm test` runs `scripts/prepare-ttt.sh`, which resolves a binary into
`.ttt-bin/ttt` in this order:

1. `TTT_BIN=<path>` — use an existing binary as-is.
2. A sibling `../ttt` checkout — build it in place.
3. Otherwise clone `ttt` at `TTT_REF` (default `main`) and build it.

So with a local `../ttt` checkout, `npm test` just works. In CI the same script
clones and builds ttt (see `.github/workflows/test.yml`).

The plugin is one large `init.lua` by necessity: the ttt plugin sandbox cannot
`require` sibling `.lua` files, so everything lives in one file, organized into
`do … end` blocks (which also keep each scope under Lua 5.1's 200-local limit).
