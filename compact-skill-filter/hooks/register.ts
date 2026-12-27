import type { Register } from 'claude-code'
import { decide } from './filter'

// After /compact, Claude Code attaches the skills invoked earlier in the session.
// This mod drops the list when it holds no codescout skill (see filter.ts ALLOW).
export const register: Register = on => {
  on('prompt.attachment', ($, e, next) => decide(e) ?? next(e))
}
