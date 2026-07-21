// Canonical editing-model parity between ttt-vim and real Vim.
//
// This is the single source of truth the DESIGN calls for (gotcha #1): every
// option that could change the *file content* a command produces is pinned on
// BOTH sides here, so the two editors share one editing model. A mismatch here
// is a false divergence, not a bug — so when a new command class enters the
// alphabet and needs an option pinned, pin it in this one place.

// ttt side: an isolated settings.json written into TTT_CONFIG_DIR.
export const TTT_SETTINGS = {
  editor: {
    autoIndent: false, // ⇔ vim noautoindent   (Enter opens a column-1 line)
    autoDedent: false, // ⇔ vim nosmartindent  (no dedent on a closing bracket)
    insertSpaces: true, // ⇔ vim expandtab
    tabSize: 4, // ⇔ vim shiftwidth=4 tabstop=4 softtabstop=4
    insertFinalNewline: true, // ⇔ vim fixeol — both ensure one trailing newline
    trimTrailingWhitespace: false, // vim never trims on write
    wordWrap: false,
  },
};

// Vim side: applied as a `:set` executed before the fuzzed body (see
// vim-oracle.js). Kept in lockstep with TTT_SETTINGS above.
export const VIM_SET = [
  "noautoindent",
  "nosmartindent",
  "nocindent",
  "expandtab",
  "shiftwidth=4",
  "tabstop=4",
  "softtabstop=4",
  "nojoinspaces", // J / gJ insert a single space, like ttt-vim
  "backspace=indent,eol,start",
].join(" ");

// Screen size for the ttt run. Fixed for determinism; large enough that no v1
// motion depends on wrapping (wordWrap is off anyway).
export const TTT_SIZE = "120x40";
