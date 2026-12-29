// The stored state of the mod: the ids of the cards the person has opened, the final reply, and the
// messages above the prompt. Change the tag in register.tsx (`shape`) when one of these types changes.
export type OpenIds = string[]

export type Kind = 'message' | 'notice' | 'hook'

export type Message = {
  kind: Kind
  // Who sent it, as the text names it; '' when the text names nobody.
  sender: string
  text: string
  // One dim line under the header: the session and the time of a notice, the command of a hook.
  meta?: string
  // `↳` lines under the body: how to reply, what the notice refers to.
  notes: string[]
}

declare module 'claude-code' {
  interface PluginState {
    'codescout-display': { open: Shaped<OpenIds>; finalReply: Shaped<string>; inbox: Shaped<Message[]> }
  }
}
