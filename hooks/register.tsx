import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Gauges, Peer, SessionMeta, Unit, UnitStatus, View } from '../types'
import { buildFloor, buildOpenPlan } from './office'

const PANE = 'agent-deck'
const TITLE = 'Agent deck'
const MAIN = 'main'
const IDLE_DROP_MS = 10 * 60 * 1000
// Sessions share state through one small JSON file each in this folder (under $HOME).
const SHARED_DIR = '.claude/agent-deck/sessions'
const PUBLISH_MS = 2_000
const HEARTBEAT_MS = 15_000
const POLL_MS = 3_000
// A session that has not written for this long is treated as gone.
const PEER_STALE_MS = 3 * 60 * 1000

const units = atom({ plugin: 'agent-deck', key: 'units' } as const, {})
const gauges = atom({ plugin: 'agent-deck', key: 'gauges' } as const, { limits: [] })
// Stored under a new key in 0.4.1 so every session, open ones included, starts on the open office.
const view = atom({ plugin: 'agent-deck', key: 'viewMode' } as const, 'open')
const meta = atom({ plugin: 'agent-deck', key: 'meta' } as const, { project: '' })
const peers = atom({ plugin: 'agent-deck', key: 'peers' } as const, {})
const hideIdle = atom({ plugin: 'agent-deck', key: 'hideIdle' } as const, false)

// Module variables: reset on reload, which only costs one extra publish.
let dirty = true
let lastPublished = 0
let sharedDir: string | undefined
let selfId: string | undefined

const ICON: Record<UnitStatus, string> = {
  working: '▶',
  approval: '✋',
  idle: '·',
  done: '✓',
  failed: '✗',
}

const COLOR: Record<UnitStatus, string | undefined> = {
  working: 'claude',
  approval: 'warning',
  idle: undefined,
  done: 'success',
  failed: 'error',
}

const shortModel = (model: string) =>
  /haiku/i.test(model) ? 'haiku' : /sonnet/i.test(model) ? 'sonnet' : /opus/i.test(model) ? 'opus' : /fable/i.test(model) ? 'fable' : model

const oneLine = (s: string, n: number) => {
  const flat = s.replace(/\s+/g, ' ').trim()

  return flat.length > n ? `${flat.slice(0, n - 1)}…` : flat
}

const describeCall = (tool: string, args: Record<string, unknown>) => {
  const name = tool.startsWith('mcp__') ? tool.split('__').slice(1).join(':') : tool
  const detail =
    typeof args.command === 'string' ? args.command
    : typeof args.file_path === 'string' ? args.file_path.split('/').pop()
    : typeof args.pattern === 'string' ? args.pattern
    : typeof args.description === 'string' ? args.description
    : ''

  return detail ? `${name} ${oneLine(String(detail), 48)}` : name
}

// The first question of an AskUserQuestion call, wherever the envelope carries it.
const questionOf = (e: Record<string, unknown>) => {
  const input = (e.input ?? e) as { questions?: { question?: unknown }[] }
  const q = input.questions?.[0]?.question

  return typeof q === 'string' ? q : undefined
}

const bar = (percent: number, width = 16) => {
  const filled = Math.round((Math.min(100, Math.max(0, percent)) / 100) * width)

  return '█'.repeat(filled) + '░'.repeat(width - filled)
}

const resetsIn = (iso: string | undefined, now: number) => {
  if (!iso) return ''
  const mins = Math.max(0, Math.round((Date.parse(iso) - now) / 60000))
  if (mins < 60) return `resets in ${mins}m`
  const hours = Math.floor(mins / 60)

  return hours < 48 ? `resets in ${hours}h ${mins % 60}m` : `resets in ${Math.round(hours / 24)}d`
}

const ago = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))

  return s < 60 ? `${s}s ago` : `${Math.round(s / 60)}m ago`
}

const VIEWS: { mode: View; label: string }[] = [
  { mode: 'open', label: 'Open office' },
  { mode: 'office', label: 'Rooms' },
  { mode: 'list', label: 'List' },
]

const KIND_LABEL: Record<string, string> = { five_hour: '5h', seven_day: '7d', spend_limit: 'spend' }

const labelOf = (p: { project: string; title?: string }) =>
  p.title ? `${p.project} · ${oneLine(p.title, 40)}` : p.project || 'session'

const patch = async (
  $: EngineInterface,
  id: string,
  change: Partial<Unit>,
) => {
  const now = await $.clock.now()
  await update($, units, all => {
    const base: Unit = all[id] ?? { id, label: id === MAIN ? 'orchestrator' : id.slice(0, 8), type: id === MAIN ? 'main' : 'agent', model: '', status: 'working', lastAt: now }

    return { ...all, [id]: { ...base, ...change, lastAt: now } }
  })
  dirty = true
}

const dirOf = async ($: EngineInterface) => {
  if (sharedDir) return sharedDir
  const home = await $.env.get('HOME')
  sharedDir = `${home ?? '~'}/${SHARED_DIR}`

  return sharedDir
}

const idOf = async ($: EngineInterface) => (selfId ??= await $.session.id())

// Writes this session's snapshot when something changed, or as a heartbeat.
const publish = async ($: EngineInterface, opts: { force?: boolean; ended?: boolean } = {}) => {
  const now = await $.clock.now()
  if (!opts.force && !dirty && now - lastPublished < HEARTBEAT_MS) return
  const [dir, id, m, g, all] = await Promise.all([dirOf($), idOf($), read($, meta), read($, gauges), read($, units)])
  const peer: Peer = {
    sessionId: id,
    project: m.project,
    title: m.title,
    contextPercent: g.contextPercent,
    units: Object.values(all),
    updatedAt: now,
    ...(opts.ended ? { ended: true } : {}),
  }
  dirty = false
  lastPublished = now
  await $.fs.write(`${dir}/${id}.json`, JSON.stringify(peer))
}

// Reads every other live session's snapshot into the peers atom.
const poll = async ($: EngineInterface) => {
  const [dir, id, now] = await Promise.all([dirOf($), idOf($), $.clock.now()])
  if (!(await $.fs.exists(dir))) return
  const entries = await $.fs.list(dir)
  const fresh = entries.filter(f => f.kind === 'file' && f.name.endsWith('.json') && f.name !== `${id}.json` && now - f.mtimeMs < PEER_STALE_MS)
  const found: Record<string, Peer> = {}
  for (const f of fresh) {
    try {
      const p = JSON.parse(String(await $.fs.read(`${dir}/${f.name}`))) as Peer
      if (p && typeof p.sessionId === 'string' && !p.ended && Array.isArray(p.units)) found[p.sessionId] = p
    } catch {
      // A file caught mid-write; the next poll reads it whole.
    }
  }
  const before = await read($, peers)
  const strip = (r: Record<string, Peer>) => JSON.stringify(Object.values(r).map(p => ({ ...p, updatedAt: 0 })).sort((a, b) => a.sessionId.localeCompare(b.sessionId)))
  // Only write when something visible changed, so heartbeats don't redraw the pane.
  if (strip(before) !== strip(found)) await update($, peers, () => found)
}

const isWaiting = (u: Unit) => u.status === 'approval'
const isActive = (u: Unit) => u.status === 'working' || u.status === 'approval'

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'deck', description: 'Open the agent deck pane' })
    void $.ui.open({ id: PANE, title: TITLE })

    const root = await $.session.root()
    const project = root.split('/').filter(Boolean).pop() ?? root
    await update($, meta, m => ({ ...m, project }))
    dirty = true

    // Drop finished or idle agents after 10 minutes, and pick up end states the turn events miss.
    $.clock.every(60_000, async () => {
      const now = await $.clock.now()
      const listed = await $.agent.list()
      const ended = new Map(listed.filter(a => ['completed', 'failed', 'killed'].includes(a.status)).map(a => [a.id, a.status]))
      await update($, units, all => {
        const kept: Record<string, Unit> = {}
        for (const unit of Object.values(all)) {
          const end = ended.get(unit.id)
          const updated = end && unit.status !== 'done' && unit.status !== 'failed'
            ? { ...unit, status: (end === 'completed' ? 'done' : 'failed') as UnitStatus, action: undefined }
            : unit
          const isStale = updated.id !== MAIN && updated.status !== 'working' && updated.status !== 'approval' && now - updated.lastAt > IDLE_DROP_MS
          if (!isStale) kept[updated.id] = updated
        }

        return kept
      })
      dirty = true
    })

    $.clock.every(PUBLISH_MS, () => publish($))
    $.clock.every(POLL_MS, () => poll($))

    return next(e)
  })

  on('session.end', async ($, e, next) => {
    await publish($, { force: true, ended: true }).catch(() => undefined)

    return next(e)
  })

  on('command.run', { command: 'deck' }, async $ => {
    await $.ui.open({ id: PANE, title: TITLE })

    return { text: 'Agent deck opened.' }
  })

  // The session's label: the first prompt of the session, kept across reloads.
  on('prompt.submit', async ($, e, next) => {
    const m = await read($, meta)
    if (!m.title && typeof e.text === 'string' && e.text.trim() && !e.text.trim().startsWith('/')) {
      await update($, meta, cur => ({ ...cur, title: oneLine(e.text, 60) }))
      dirty = true
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  on('agent.spawn', async ($, e, next) => {
    const started = await next(e)
    if (started.agentId) {
      await patch($, started.agentId, {
        label: e.description || e.subagentType,
        type: e.subagentType,
        model: shortModel(started.model),
        status: 'working',
      })
    }

    return started
  }).catch(($, e, next) => next(e))

  on('turn.start', async ($, e, next) => {
    await patch($, e.agentId ?? MAIN, { status: 'working', action: 'thinking' })

    return next(e)
  })

  on('tool.check', async ($, e, next) => {
    const verdict = await next(e)
    if (verdict.decision === 'ask' && e.tool !== 'AskUserQuestion') {
      await patch($, e.agentId ?? MAIN, { status: 'approval', action: `needs approval: ${describeCall(e.tool, (e.input ?? {}) as Record<string, unknown>)}` })
    }

    return verdict
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    const id = e.agentId ?? MAIN
    const fields = e as unknown as Record<string, unknown>
    const question = e.tool === 'AskUserQuestion' ? questionOf(fields) : undefined
    await patch($, id, question
      ? { status: 'approval', action: `asks: ${oneLine(question, 90)}` }
      : { status: 'working', action: describeCall(e.tool, fields) })
    if (question) await publish($, { force: true })
    const ran = await next(e)
    await patch($, id, { status: 'working', action: 'thinking' })

    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const id = e.agentId ?? MAIN
    const status: UnitStatus = e.reason === 'error' ? 'failed' : id === MAIN ? 'idle' : 'done'
    await patch($, id, { status, action: undefined })

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    const value: Gauges = {
      limits: e.rateLimits.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt })),
      contextPercent: e.context.percent,
    }
    const before = await read($, gauges)
    await update($, gauges, () => value)
    if (Math.round(before.contextPercent ?? -1) !== Math.round(value.contextPercent ?? -1)) dirty = true

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const table = $.ui.resolve(e)
    const { Box, Text, Button } = table
    const Svg = 'Svg' in table ? table.Svg : undefined
    const now = await $.clock.now()
    const g = await read($, gauges)
    const m = await read($, meta)
    const mode: View = Svg ? await read($, view) : 'list'
    const hide = await read($, hideIdle)
    const others = Object.values(await read($, peers))

    // This session first, then the others: waiting ones, then busy ones, then the rest.
    const self: Peer = { sessionId: 'self', project: m.project, title: m.title, contextPercent: g.contextPercent, units: Object.values(await read($, units)), updatedAt: now }
    const rank = (p: Peer) => (p.units.some(isWaiting) ? 0 : p.units.some(isActive) ? 1 : 2)
    const sorted = [...others].sort((a, b) => rank(a) - rank(b) || b.updatedAt - a.updatedAt)
    const visible = hide ? sorted.filter(p => rank(p) < 2) : sorted
    const sessions = [self, ...visible]

    const allUnits = [self, ...others].flatMap(p => p.units)
    const agents = allUnits.filter(u => u.id !== MAIN)
    const waiting = allUnits.filter(isWaiting).length
    const activeAgents = agents.filter(isActive).length

    const row = (u: Unit, key: string) => (
      <Box key={key} flexDirection="column">
        <Text color={COLOR[u.status]} bold={u.status === 'approval'}>
          {ICON[u.status]} {u.id === MAIN ? 'orchestrator' : u.label}{u.model ? ` · ${u.model}` : ''}{u.type !== 'main' && u.type !== 'agent' ? ` · ${u.type}` : ''}
        </Text>
        {u.action && <Text dimColor={u.status !== 'approval'}>    {u.action}</Text>}
      </Box>
    )

    const heading = (p: Peer, isSelf: boolean) => {
      const ctx = p.contextPercent === undefined ? '' : `  ctx ${Math.round(p.contextPercent)}%`
      const ctxColor = (p.contextPercent ?? 0) >= 80 ? 'error' : (p.contextPercent ?? 0) >= 60 ? 'warning' : undefined
      const flag = p.units.some(isWaiting) ? 'warning' : undefined

      return (
        <Box flexDirection="column">
          <Text bold color={flag}>{isSelf ? '★ ' : ''}{labelOf(p)}{isSelf ? ' (this session)' : ''}</Text>
          <Text dimColor color={ctxColor}>   {ctx.trim() || 'ctx —'}{isSelf ? '' : `  · seen ${ago(now - p.updatedAt)}`}</Text>
        </Box>
      )
    }

    const sessionList = (p: Peer, isSelf: boolean) => {
      const main = p.units.find(u => u.id === MAIN)
      const crew = p.units.filter(u => u.id !== MAIN).sort((a, b) => b.lastAt - a.lastAt)

      return (
        <Box key={`s-${p.sessionId}`} flexDirection="column">
          {heading(p, isSelf)}
          {main ? row(main, `${p.sessionId}-main`) : <Text dimColor>· waiting for first prompt</Text>}
          {crew.map(u => row(u, `${p.sessionId}-${u.id}`))}
          <Text> </Text>
        </Box>
      )
    }

    const floor = () => {
      const asks = sessions.flatMap((p, i) =>
        p.units.filter(isWaiting).map(u => ({ key: `ask-${p.sessionId}-${u.id}`, who: i === 0 ? 'this session' : labelOf(p), u })))

      return (
        <Box key="floor" flexDirection="column">
          {Svg && <Svg
            key="floor"
            isInteractive
            source={(mode === 'open' ? buildOpenPlan : buildFloor)(sessions.map((p, i) => ({
              id: p.sessionId,
              sign: labelOf(p),
              ctx: p.contextPercent,
              seen: i === 0 ? undefined : ago(now - p.updatedAt),
              main: p.units.find(u => u.id === MAIN),
              crew: p.units.filter(u => u.id !== MAIN).sort((a, b) => b.lastAt - a.lastAt),
              isSelf: i === 0,
            })))}
            alt={sessions.map(p => `${labelOf(p)}: ${p.units.map(u => `${u.id === MAIN ? 'orchestrator' : u.label} ${u.status}`).join(', ') || 'idle'}`).join('; ')}
          />}
          {asks.length > 0 && <Text> </Text>}
          {asks.map(a => (
            <Text key={a.key} color="warning">✋ {a.who} · {a.u.id === MAIN ? 'orchestrator' : a.u.label}: {a.u.action ?? 'waiting'}</Text>
          ))}
        </Box>
      )
    }

    return (
      <Box flexDirection="column">
        <Text bold>USAGE</Text>
        {g.limits.length === 0 && <Text dimColor>no rate-limit reading yet</Text>}
        {g.limits.map(l => (
          <Text key={l.kind} color={l.percentUsed >= 90 ? 'error' : l.percentUsed >= 70 ? 'warning' : undefined} mono>
            {(KIND_LABEL[l.kind] ?? l.kind).padEnd(5)} {bar(l.percentUsed)} {String(l.percentUsed).padStart(5)}%  {resetsIn(l.resetsAt, now)}
          </Text>
        ))}
        <Text> </Text>
        <Text bold color={waiting > 0 ? 'warning' : undefined}>
          {1 + others.length} session{others.length === 0 ? '' : 's'} · {activeAgents} agent{activeAgents === 1 ? '' : 's'} active{waiting > 0 ? ` · ${waiting} waiting on you` : ''}
        </Text>
        <Box flexDirection="row">
          {Svg && VIEWS.filter(v => v.mode !== mode).map(v => (
            <Button key={`view-${v.mode}`} label={v.label} onPress={() => update($, view, () => v.mode)} />
          ))}
          <Button
            key="idle"
            label={hide ? 'Show idle sessions' : 'Hide idle sessions'}
            onPress={() => update($, hideIdle, v => !v)}
          />
        </Box>
        {hide && sorted.length > visible.length && <Text dimColor>{sorted.length - visible.length} idle session(s) hidden</Text>}
        <Text> </Text>
        {mode !== 'list' && Svg ? floor() : sessions.map((p, i) => sessionList(p, i === 0))}
        {mode === 'list' && <Text dimColor>finished agents clear after 10 min; sessions drop 3 min after they stop</Text>}
      </Box>
    )
  })
}
