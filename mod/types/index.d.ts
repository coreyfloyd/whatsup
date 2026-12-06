declare module 'claude-code' {
  interface PluginState {
    'whatsup': {
      reportViews: Record<string, { shown: string | null; expanded: number[]; decision?: string | null }>
    }
  }
}
