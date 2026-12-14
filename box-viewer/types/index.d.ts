export type TreeNode = {
  /** Unique: the path, or `box:<key>`. */
  id: string
  label: string
  kind: 'box' | 'collection' | 'dir' | 'file'
  /** Collection dir, directory or file path, relative to the repository. */
  path?: string
  /** `stream, 3 hot`, or an entry's status. */
  note?: string
  dim?: boolean
}

export type OpenDoc = { path: string; text: string }

declare module 'claude-code' {
  interface PluginState {
    'box-viewer': {
      expanded: Shaped<string[]>
      selected: Shaped<string | null>
      children: Shaped<Record<string, TreeNode[]>>
      roots: Shaped<TreeNode[]>
      error: Shaped<string | null>
      doc: Shaped<OpenDoc | null>
    }
  }
}
