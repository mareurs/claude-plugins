// The source-file extensions the guards treat as source code. A pure constant: the cores run in a
// Claude Code mod and in a Node hook, and detect.mjs (Node only) re-exports it.
export const SOURCE_EXT_PATTERN =
  '\\.(kt|kts|java|ts|tsx|js|jsx|py|go|rs|cs|rb|scala|swift|cpp|c|h|hpp|sh|bash)$';
