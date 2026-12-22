export type UnitStatus = 'working' | 'approval' | 'idle' | 'done' | 'failed'

export type Unit = {
  id: string
  label: string
  type: string
  model: string
  status: UnitStatus
  action?: string
  lastAt: number
}

export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

export type Gauges = { limits: Limit[]; contextPercent?: number }

// 'open': one open-plan office; 'office': a room per session; 'list': text.
export type View = 'open' | 'office' | 'list'

// What a session knows about itself, for its label on every deck.
export type SessionMeta = { project: string; title?: string }

// One session as it publishes itself to the shared folder.
export type Peer = {
  sessionId: string
  project: string
  title?: string
  contextPercent?: number
  units: Unit[]
  updatedAt: number
  ended?: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'agent-deck': {
      units: Record<string, Unit>
      gauges: Gauges
      viewMode: View
      meta: SessionMeta
      peers: Record<string, Peer>
      hideIdle: boolean
    }
  }
}
