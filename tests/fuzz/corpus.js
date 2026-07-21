// The shared input corpus for the batch fuzzer and the repro helper.
//
// Tall and varied ASCII: enough lines that short sequences from the top rarely
// reach EOF (ttt's phantom trailing line — see FINDINGS.md F1), with
// brackets/quotes (text-object targets), repeated chars (f/;/t targets),
// indentation, a blank line (paragraph boundary for { }), and mixed case.
export const CORPUS = [
  "The quick brown fox jumps over the lazy dog",
  "function add(a, b) { return a + b }",
  'const greeting = "hello, world"',
  "foo.bar.baz = qux(1, 2, 3)",
  "if (x == y) then do_something() end",
  "  indented line with trailing spaces   ",
  "list = [alpha, beta, gamma, delta]",
  "a1 b2 c3 d4 e5 f6 g7 h8 i9 j0",
  "MixedCase Words And UPPER lower",
  "path/to/some/file.txt:42:column",
  "email@example.com and #hashtag and $var",
  "one two three four five six seven eight",
  "",
  "def method(self, arg): return arg * 2",
  "x = { key: 'value', num: 123, ok: true }",
  "the the the quick quick brown fox fox",
  "SELECT * FROM table WHERE id = 100",
  "  nested { block ( with [ many ] pairs ) here }",
  "trailing punctuation!? yes... maybe;",
  "last content line before the end",
].join("\n");
