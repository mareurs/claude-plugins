import type { Register } from 'claude-code'
import { decide } from './filter'

// After /compact, Claude Code attaches the skills invoked earlier in the session.
// This mod drops those bodies, except the codescout ones (see filter.ts ALLOW).
export const register: Register = on => {
  on('prompt.attachment', ($, e, next) => {
    const decision = decide(e)
    if (decision === undefined) return next(e)
    if (decision.text === null) return { text: null }
    return next({ ...e, text: decision.text })
  })
}
