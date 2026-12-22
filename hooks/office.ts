import type { Unit } from '../types'

// Pixel-art office: the orchestrator in a glass corner office, each subagent at a desk.
// Everything animates with SMIL, so the drawing only changes when an agent's state does.

const CELL_W = 112
const CELL_H = 92

const MODEL_GLOW: Record<string, string> = {
  haiku: '#4fd1c5',
  sonnet: '#a78bfa',
  opus: '#f6ad55',
  fable: '#f687b3',
}
const SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac']
const HAIR = ['#2d2d2d', '#5a3825', '#b5651d', '#e6c35c', '#7a7a7a', '#a0522d']

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const hash = (s: string) => {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0

  return h
}

// Christmas season: Dec 1 – Jan 6. Hats, garland, snow and a tree; off the rest of the year.
const festive = () => {
  const d = new Date()
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6)
}

const pick = <T,>(list: T[], seed: number): T => list[seed % list.length] as T

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

const r = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`

// A seated person, head top-left at (x, y), 16px wide.
const person = (u: Unit, x: number, y: number) => {
  const seed = hash(u.id)
  const skin = pick(SKIN, seed)
  const hair = pick(HAIR, seed >> 3)
  const shirt = MODEL_GLOW[u.model] ?? '#90a4ae'
  const sleeping = u.status === 'idle'
  const eyes = sleeping
    ? r(x + 4, y + 7, 3, 1, '#333') + r(x + 9, y + 7, 3, 1, '#333')
    : r(x + 4, y + 6, 2, 2, '#222') + r(x + 10, y + 6, 2, 2, '#222')
  const blink = sleeping
    ? ''
    : `<rect x="${x + 4}" y="${y + 6}" width="8" height="2" fill="${skin}" opacity="0"><animate attributeName="opacity" values="0;0;1;0" keyTimes="0;0.92;0.96;1" dur="${3 + (seed % 3)}s" repeatCount="indefinite"/></rect>`

  let arms = ''
  if (u.status === 'working') {
    const typing = (ax: number, begin: string) =>
      `<rect x="${ax}" y="${y + 24}" width="4" height="7" fill="${shirt}"><animate attributeName="y" values="${y + 24};${y + 22};${y + 24}" dur="0.35s" begin="${begin}" repeatCount="indefinite"/></rect>`
    arms = typing(x - 3, '0s') + typing(x + 15, '0.17s')
  } else if (u.status === 'approval') {
    arms =
      r(x - 3, y + 24, 4, 7, shirt) +
      `<g><rect x="${x + 16}" y="${y - 6}" width="4" height="22" fill="${shirt}"/>${r(x + 15, y - 10, 6, 5, skin)}<animateTransform attributeName="transform" type="rotate" values="-6 ${x + 18} ${y + 16};6 ${x + 18} ${y + 16};-6 ${x + 18} ${y + 16}" dur="0.6s" repeatCount="indefinite"/></g>`
  } else {
    arms = r(x - 3, y + 24, 4, 7, shirt) + r(x + 15, y + 24, 4, 7, shirt)
  }

  const hat = festive()
    ? r(x + 1, y - 7, 14, 5, '#e53e3e') + r(x + 4, y - 10, 9, 3, '#e53e3e') + r(x + 9, y - 12, 6, 2, '#c53030') + r(x + 13, y - 14, 4, 4, '#fff') + r(x - 1, y - 3, 18, 3, '#fff')
    : ''
  const head = `${r(x, y, 16, 16, skin)}${r(x, y - 2, 16, 5, hair)}${r(x - 1, y, 2, 6, hair)}${r(x + 15, y, 2, 6, hair)}${hat}${eyes}${blink}`
  const bob = sleeping
    ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 1;0 0" dur="2.4s" repeatCount="indefinite"/>`
    : ''

  return `<g>${r(x - 1, y + 16, 18, 16, shirt)}${r(x + 6, y + 16, 4, 3, skin)}<g>${head}${bob}</g>${arms}</g>`
}

const monitor = (u: Unit, x: number, y: number) => {
  const glow = MODEL_GLOW[u.model] ?? '#90a4ae'
  const frame = r(x, y, 30, 22, '#2b2b35') + r(x + 13, y + 22, 4, 4, '#2b2b35') + r(x + 8, y + 26, 14, 2, '#2b2b35')
  const screen = (fill: string) => r(x + 2, y + 2, 26, 18, fill)

  if (u.status === 'working') {
    const lines = [0, 1, 2, 3]
      .map(i => {
        const w = 6 + ((hash(u.id) >> i) % 14)
        return `<rect x="${x + 4}" y="${y + 4 + i * 4}" width="${w}" height="2" fill="${glow}"><animate attributeName="width" values="0;${w};${w}" keyTimes="0;0.6;1" dur="1.6s" begin="${i * 0.4}s" repeatCount="indefinite"/></rect>`
      })
      .join('')
    return frame + screen('#0d1b2a') + lines
  }
  if (u.status === 'approval') {
    return frame + screen('#3d2f00') + `<text x="${x + 15}" y="${y + 16}" text-anchor="middle" font-size="12" font-weight="bold" fill="#f6e05e">?<animate attributeName="opacity" values="1;0.2;1" dur="0.8s" repeatCount="indefinite"/></text>`
  }
  if (u.status === 'done') {
    return frame + screen('#0f2e1d') + `<path d="M${x + 8} ${y + 11} l4 4 l8 -8" stroke="#48bb78" stroke-width="2.5" fill="none"/>`
  }
  if (u.status === 'failed') {
    const smoke = [0, 1, 2]
      .map(i => `<circle cx="${x + 10 + i * 5}" cy="${y}" r="3" fill="#9e9e9e" opacity="0"><animate attributeName="cy" values="${y};${y - 14}" dur="1.8s" begin="${i * 0.6}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.7;0" dur="1.8s" begin="${i * 0.6}s" repeatCount="indefinite"/></circle>`)
      .join('')
    return frame + screen('#3b0d0d') + `<text x="${x + 15}" y="${y + 15}" text-anchor="middle" font-size="10" font-weight="bold" fill="#fc8181">ERR</text>` + smoke
  }

  return frame + screen('#1a1a22')
}

const bubble = (u: Unit, x: number, y: number) => {
  if (u.status === 'approval') {
    return `<g>${r(x, y, 16, 13, '#f6e05e', 'rx="2"')}<path d="M${x + 4} ${y + 13} l3 4 l3 -4z" fill="#f6e05e"/><text x="${x + 8}" y="${y + 10.5}" text-anchor="middle" font-size="10" font-weight="bold" fill="#5c4400">!</text><animate attributeName="opacity" values="1;0.35;1" dur="1s" repeatCount="indefinite"/></g>`
  }
  if (u.status === 'idle') {
    return [0, 1, 2]
      .map(i => `<text x="${x + i * 4}" y="${y + 12}" font-size="${7 + i * 2}" fill="#a0aec0" opacity="0">z<animate attributeName="y" values="${y + 12};${y - 6}" dur="3s" begin="${i}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;0" dur="3s" begin="${i}s" repeatCount="indefinite"/></text>`)
      .join('')
  }

  return ''
}

// One workstation; (x, y) is the cell's top-left.
// `team` marks whose desk it is on the open floor: a coloured badge and the session's name.
type Team = { name: string; color: string }

const desk = (u: Unit, x: number, y: number, title: string, team?: Team) => {
  const cx = x + 30
  const seated = u.status !== 'done' && u.status !== 'failed'
  const chair = r(cx - 4, y + 34, 24, 26, '#4a5568', 'rx="3"')
  const deskTop = r(x + 8, y + 56, CELL_W - 20, 7, '#a0703c') + r(x + 8, y + 63, CELL_W - 20, 3, '#7a5230') + r(x + 12, y + 66, 3, 8, '#7a5230') + r(x + CELL_W - 19, y + 66, 3, 8, '#7a5230')
  const mug = r(x + 76, y + 50, 6, 6, '#e2e8f0') + r(x + 82, y + 51, 2, 3, '#e2e8f0')
  const steam = u.status === 'working'
    ? `<path d="M${x + 79} ${y + 48} q2 -3 0 -6" stroke="#cbd5e0" stroke-width="1" fill="none" opacity="0"><animate attributeName="opacity" values="0;0.8;0" dur="2s" repeatCount="indefinite"/></path>`
    : ''
  const label = `<text x="${x + CELL_W / 2 - 4}" y="${y + 84}" text-anchor="middle" font-size="8" fill="${seated ? '#e2e8f0' : '#718096'}">${esc(clip(u.label, 20))}</text>`
  const tag = team
    ? `<text x="${x + CELL_W / 2 - 4}" y="${y + 92}" text-anchor="middle" font-size="6.5"><tspan fill="${MODEL_GLOW[u.model] ?? '#a0aec0'}">${esc(u.model || 'opus')}</tspan><tspan fill="${team.color}"> · ${esc(clip(team.name, 16))}</tspan></text>`
    : u.model ? `<text x="${x + CELL_W / 2 - 4}" y="${y + 92}" text-anchor="middle" font-size="6.5" fill="${MODEL_GLOW[u.model] ?? '#a0aec0'}">${esc(u.model)}</text>` : ''
  const badge = team ? r(x + 14, y + 57, 14, 5, team.color) + r(x + 8, y + 56, 3, 10, team.color) : ''

  return `<g><title>${esc(title)}</title>${chair}${seated ? person(u, cx, y + 26) : ''}${deskTop}${badge}${monitor(u, x + 52, y + 30)}${mug}${steam}${seated ? bubble(u, cx + 18, y + 6) : ''}${label}${tag}</g>`
}

const tooltip = (u: Unit) => `${u.label}${u.model ? ` (${u.model})` : ''}: ${u.status}${u.action ? `\n${u.action}` : ''}`

// One session's room on the shared floor.
export type Room = {
  id: string
  sign: string
  ctx?: number
  seen?: string
  main?: Unit
  crew: Unit[]
  isSelf: boolean
}

const ROOM_COLS = 2 // rooms side by side
const DESK_COLS = 2 // desks per row inside a room
const MAX_ROOM_DESKS = 6
const GAP = 8
const ROOM_HEAD = 16
const BASE_WALL_H = 30
// In season the wall is taller, so the Christmas tree can stand floor to ceiling.
const XMAS_LIFT = 34
const wallH = () => BASE_WALL_H + (festive() ? XMAS_LIFT : 0)
const ROOM_W = DESK_COLS * CELL_W + 8

const isWaiting = (u: Unit) => u.status === 'approval'
const isBusy = (u: Unit) => u.status === 'working' || u.status === 'approval'

const STRIP_BODY = 18
const STRIP_H = ROOM_HEAD + STRIP_BODY

// A room where nobody is working or waiting folds into a strip.
const isIdleRoom = (room: Room) => ![room.main, ...room.crew].some(u => u && isBusy(u))

const roomHeight = (room: Room) => {
  if (isIdleRoom(room)) return STRIP_H
  const desks = Math.min(MAX_ROOM_DESKS, 1 + room.crew.length)

  return ROOM_HEAD + Math.ceil(desks / DESK_COLS) * (CELL_H + 4) + 6
}

const drawHead = (room: Room, x: number, y: number, waiting: boolean) => {
  const signText = clip(`${room.isSelf ? '★ ' : ''}${room.sign}`.toUpperCase(), 40)
  const ctxColor = room.ctx === undefined ? '#a0aec0' : room.ctx >= 80 ? '#fc8181' : room.ctx >= 60 ? '#f6e05e' : '#a0aec0'

  return r(x + 1, y + 1, ROOM_W - 2, ROOM_HEAD - 2, '#1a202c', 'opacity="0.85"')
    + `<text x="${x + 6}" y="${y + 10.5}" font-size="6.5" fill="${waiting ? '#f6e05e' : '#f6ad55'}" letter-spacing="0.4">${esc(signText)}</text>`
    + (room.ctx === undefined ? '' : `<text x="${x + ROOM_W - 6}" y="${y + 10.5}" text-anchor="end" font-size="6.5" fill="${ctxColor}">ctx ${Math.round(room.ctx)}%</text>`)
}

const roomTitle = (room: Room) =>
  `<title>${esc(`${room.sign}${room.ctx === undefined ? '' : ` · ctx ${Math.round(room.ctx)}%`}${room.seen ? ` · seen ${room.seen}` : ''}`)}</title>`

// The folded room: its sign, a dozing orchestrator and a one-line summary.
const drawStrip = (room: Room, x: number, y: number) => {
  const boss: Unit = { ...(room.main ?? { id: 'main', label: 'orchestrator', type: 'main', model: 'opus', lastAt: 0, status: 'idle' }), id: `${room.id}-main`, status: 'idle' }
  const done = room.crew.filter(u => u.status === 'done').length
  const failed = room.crew.filter(u => u.status === 'failed').length
  const note = ['idle', room.seen ? `seen ${room.seen}` : '', done ? `${done} done` : '', failed ? `${failed} failed` : ''].filter(Boolean).join(' · ')
  const by = y + ROOM_HEAD
  const edge = room.isSelf ? '#90cdf4' : '#4a5568'
  const body = r(x, by, ROOM_W, STRIP_BODY, '#0b0f17', 'opacity="0.35"')
  const sleeper = `<g transform="translate(${x + 8} ${by + 2}) scale(0.45)">${person(boss, 0, 0)}</g>`
  const zzz = [0, 1].map(i => `<text x="${x + 18 + i * 4}" y="${by + 8}" font-size="${5 + i * 1.5}" fill="#a0aec0" opacity="0">z<animate attributeName="opacity" values="0;1;0" dur="3s" begin="${i * 1.5}s" repeatCount="indefinite"/></text>`).join('')
  const text = `<text x="${x + 32}" y="${by + 11.5}" font-size="6.5" fill="${failed ? '#fc8181' : '#a0aec0'}">${esc(clip(note, 48))}</text>`
  const frame = `<rect x="${x + 0.5}" y="${y + 0.5}" width="${ROOM_W - 1}" height="${STRIP_H - 1}" fill="none" stroke="${edge}" stroke-width="1.5" opacity="0.8"/>`

  return `<g>${roomTitle(room)}${body}${sleeper}${zzz}${text}${drawHead(room, x, y, false)}${frame}</g>`
}

const drawRoom = (room: Room, x: number, y: number, h: number) => {
  if (isIdleRoom(room)) return drawStrip(room, x, y)
  const all = [room.main, ...room.crew].filter(Boolean) as Unit[]
  const waiting = all.some(isWaiting)
  const boss: Unit = room.main ?? { id: `${room.id}-main`, label: 'orchestrator', type: 'main', model: 'opus', status: 'idle', lastAt: 0 }
  const bossDesk: Unit = { ...boss, id: `${room.id}-${boss.id}`, label: boss.action ? clip(boss.action, 26) : 'orchestrator', model: boss.model || 'opus' }
  const crew = room.crew.slice(0, MAX_ROOM_DESKS - 1).map(u => ({ ...u, id: `${room.id}-${u.id}` }))
  const seats = [bossDesk, ...crew]
  const extra = room.crew.length - crew.length

  const edge = room.isSelf ? '#90cdf4' : '#5a6b85'
  const glass = r(x, y, ROOM_W, h, '#bee3f8', `opacity="${room.isSelf ? 0.1 : 0.06}"`)
  const frame = `<rect x="${x + 0.5}" y="${y + 0.5}" width="${ROOM_W - 1}" height="${h - 1}" fill="none" stroke="${edge}" stroke-width="1.5" opacity="0.8"/>`
  const alarm = waiting
    ? `<rect x="${x + 1}" y="${y + 1}" width="${ROOM_W - 2}" height="${h - 2}" fill="none" stroke="#f6e05e" stroke-width="2.5"><animate attributeName="opacity" values="1;0.25;1" dur="1.1s" repeatCount="indefinite"/></rect>`
    : ''
  const head = drawHead(room, x, y, waiting)
  const desks = seats
    .map((u, i) => desk(u, x + 4 + (i % DESK_COLS) * CELL_W, y + ROOM_HEAD - 6 + Math.floor(i / DESK_COLS) * (CELL_H + 4), tooltip(u)))
    .join('')
  const more = extra > 0
    ? `<text x="${x + ROOM_W - 6}" y="${y + h - 4}" text-anchor="end" font-size="7" fill="#a0aec0">+${extra} more</text>`
    : ''
  return `<g>${roomTitle(room)}${glass}${desks}${head}${frame}${alarm}${more}</g>`
}

const LIGHTS = ['#fc8181', '#f6e05e', '#68d391', '#63b3ed', '#f687b3']

// Swags of garland along the top of the wall, a blinking bulb at each dip.
const garland = (w: number) => {
  const span = 48
  let out = ''
  for (let x = 0, i = 0; x < w; x += span, i++) {
    out += `<path d="M${x} 1 q${span / 2} 10 ${span} 0" stroke="#276749" stroke-width="3" fill="none"/>`
    ;[0.25, 0.5, 0.75].forEach((t, j) => {
      const bx = x + span * t
      const by = 1 + 10 * 2 * t * (1 - t)
      const color = LIGHTS[(i * 3 + j) % LIGHTS.length]
      out += `<rect x="${bx - 1.5}" y="${by}" width="3" height="4" fill="${color}"><animate attributeName="opacity" values="1;0.25;1" dur="${1.2 + ((i + j) % 3) * 0.4}s" begin="${((i * 3 + j) % 5) * 0.3}s" repeatCount="indefinite"/></rect>`
    })
  }
  return out
}

// Snowflakes falling past a 70×20 window at (wx, 5).
const windowSnow = (wx: number) =>
  [5, 17, 29, 43, 56, 65]
    .map((dx, i) => `<rect x="${wx + dx}" y="5" width="2" height="2" fill="#fff" opacity="0.9"><animate attributeName="y" values="5;23" dur="${2.2 + (i % 3) * 0.7}s" begin="${i * 0.45}s" repeatCount="indefinite"/></rect>`)
    .join('')

// A pixel Christmas tree standing on the wall's floor line, presents at its foot; px is its left edge.
const tree = (px: number) => {
  const g = (dx: number, y: number, w: number, h: number, c: string) => r(px + dx, y, w, h, c)
  const body = g(9, 26, 4, 4, '#7a5230')
    + g(0, 20, 22, 6, '#2f855a') + g(3, 14, 16, 6, '#38a169') + g(6, 8, 10, 6, '#48bb78') + g(9, 4, 4, 4, '#48bb78')
  const star = `<g>${g(8, 0, 6, 4, '#f6e05e')}<animate attributeName="opacity" values="1;0.5;1" dur="1.6s" repeatCount="indefinite"/></g>`
  const baubles = [[3, 21], [15, 22], [7, 15], [13, 11], [10, 18]]
    .map(([dx, y], i) => `<rect x="${px + (dx ?? 0)}" y="${y}" width="3" height="3" fill="${LIGHTS[i % LIGHTS.length]}"><animate attributeName="opacity" values="1;0.35;1" dur="${0.9 + i * 0.25}s" repeatCount="indefinite"/></rect>`)
    .join('')
  const gifts = r(px - 10, 23, 9, 7, '#e53e3e') + r(px - 6, 23, 2, 7, '#f6e05e') + r(px + 23, 25, 8, 5, '#3182ce') + r(px + 26, 25, 2, 5, '#fff')

  return body + baubles + star + gifts
}

// Light snow drifting over the whole floor.
const snowfall = (w: number, h: number) =>
  Array.from({ length: 16 }, (_, i) => {
    const x = (i * 97 + 23) % w
    const dur = 9 + (i % 5) * 2
    return `<circle cx="${x}" cy="-4" r="${i % 3 === 0 ? 1.6 : 1.1}" fill="#fff" opacity="0.45"><animate attributeName="cy" values="-4;${h + 4}" dur="${dur}s" begin="${-(i * 1.7) % dur}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 0;4 0;0 0;-4 0;0 0" dur="${dur / 2}s" repeatCount="indefinite"/></circle>`
  }).join('')

// The wall pieces both views share: windows, plants, and in season the Christmas layer.
const wallDecor = (w: number, win: (wx: number, dur: number) => string, plant: (px: number) => string) => {
  if (!festive()) return `${win(GAP + 18, 18)}${win(w / 2 + 40, 23)}${plant(w / 2 - 10)}${plant(w - 26)}`
  // Windows and the plant move down to the floor line; the tree, drawn at double size, fills the corner.
  const lowered = `${win(GAP + 18, 18)}${windowSnow(GAP + 18)}${win(w / 2 + 40, 23)}${windowSnow(w / 2 + 40)}${plant(w / 2 - 10)}`
  const big = `<g transform="translate(${w - 66} ${BASE_WALL_H + XMAS_LIFT - 62}) scale(2)">${tree(0)}</g>`
  return `<g transform="translate(0 ${XMAS_LIFT - 6})">${lowered}</g>${garland(w)}${big}`
}

const overlay = (w: number, h: number) => (festive() ? snowfall(w, h) : '')

// Every session as a glass room on one floor, two rooms per row.
export const buildFloor = (rooms: Room[]) => {
  const w = ROOM_COLS * ROOM_W + (ROOM_COLS + 1) * GAP
  // Full rooms stack in two columns, each room going under the shorter column;
  // the folded strips follow in pairs below, so no strip sits beside a tall room.
  const WALL_H = wallH()
  const top = WALL_H + GAP
  const colY = Array.from({ length: ROOM_COLS }, () => top)
  const placed: string[] = []
  // This session always comes first, top-left, as a strip when idle.
  const self = rooms.find(rm => rm.isSelf)
  const others = rooms.filter(rm => !rm.isSelf)
  const stacked = [...(self ? [self] : []), ...others.filter(rm => !isIdleRoom(rm))]
  const strips = others.filter(isIdleRoom)
  for (const room of stacked) {
    const col = colY.indexOf(Math.min(...colY))
    const rh = roomHeight(room)
    placed.push(drawRoom(room, GAP + col * (ROOM_W + GAP), colY[col] ?? top, rh))
    colY[col] = (colY[col] ?? top) + rh + GAP
  }
  let y = Math.max(...colY)
  strips.forEach((room, i) => {
    const col = i % ROOM_COLS
    placed.push(drawRoom(room, GAP + col * (ROOM_W + GAP), y, STRIP_H))
    if (col === ROOM_COLS - 1) y += STRIP_H + GAP
  })
  if (strips.length % ROOM_COLS !== 0) y += STRIP_H + GAP
  const h = y
  const drawn = placed.join('')

  const floor = `<defs><pattern id="tiles" width="16" height="16" patternUnits="userSpaceOnUse">${r(0, 0, 16, 16, '#2d3748')}${r(0, 0, 8, 8, '#323c4f')}${r(8, 8, 8, 8, '#323c4f')}</pattern></defs>${r(0, 0, w, h, 'url(#tiles)')}`
  const wall = r(0, 0, w, WALL_H, '#4a5568') + r(0, WALL_H, w, 2, '#2a303c')
  const win = (wx: number, dur: number) => r(wx, 5, 70, 20, '#90cdf4') + `<g>${r(wx - 18, 9, 14, 4, '#fff', 'opacity="0.9"')}${r(wx - 14, 7, 8, 3, '#fff', 'opacity="0.9"')}<animateTransform attributeName="transform" type="translate" values="0 0;84 0" dur="${dur}s" repeatCount="indefinite"/></g>` + r(wx + 34, 5, 2, 20, '#4a5568') + r(wx - 2, 3, 74, 2, '#2a303c') + r(wx - 2, 25, 74, 2, '#2a303c')
  const plant = (px: number) => r(px, 18, 12, 12, '#8b5a2b') + `<g>${r(px - 2, 6, 6, 12, '#48bb78')}${r(px + 8, 4, 6, 14, '#38a169')}${r(px + 3, 1, 6, 16, '#2f855a')}<animateTransform attributeName="transform" type="rotate" values="-2 ${px + 6} 18;2 ${px + 6} 18;-2 ${px + 6} 18" dur="5s" repeatCount="indefinite"/></g>`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" font-family="ui-monospace, Menlo, monospace">${floor}${wall}${wallDecor(w, win, plant)}${drawn}${overlay(w, h)}</svg>`
}

// One open-plan office: every agent of every session at a desk, the desk and its name tag in
// the session's colour; sessions with nobody working doze on the lounge sofa at the back.
const TEAM_COLORS = ['#63b3ed', '#f6ad55', '#68d391', '#f687b3', '#b794f4', '#4fd1c5', '#fc8181', '#ecc94b']
const OPEN_COLS = 4
const MAX_OPEN_DESKS = 16
const SEAT_W = 60

// A session's short name: its first prompt without the greeting, else its project folder.
const shortName = (room: Room) => {
  const [project = room.sign, ...rest] = room.sign.split(' · ')
  const prompt = rest.join(' · ').replace(/^(hey|hi|hello|ok|okay)\b[\s,!]*(claude\b[\s,!]*)?/i, '').trim()

  return prompt || project
}

export const buildOpenPlan = (rooms: Room[]) => {
  const w = OPEN_COLS * CELL_W + 2 * GAP
  const team = new Map(rooms.map((room, i) => [room.id, { name: `${room.isSelf ? '★' : ''}${shortName(room)}`, color: TEAM_COLORS[i % TEAM_COLORS.length] ?? '#a0aec0' }]))
  const rank = (u: Unit) => (u.status === 'approval' ? 0 : u.status === 'working' ? 1 : 2)

  // Desks: busy orchestrators and every agent; waiting first, then working, then finished.
  const seats = rooms
    .flatMap(room => [
      ...(room.main && isBusy(room.main) ? [{ room, u: { ...room.main, label: room.main.action ? clip(room.main.action, 26) : 'orchestrator' } }] : []),
      ...room.crew.map(u => ({ room, u })),
    ])
    .sort((a, b) => rank(a.u) - rank(b.u) || b.u.lastAt - a.u.lastAt)
  const shown = seats.slice(0, MAX_OPEN_DESKS)
  const lounge = rooms.filter(isIdleRoom)

  const deskRows = Math.ceil(shown.length / OPEN_COLS)
  const WALL_H = wallH()
  const floorTop = WALL_H + GAP
  const desksH = deskRows * (CELL_H + 4) + (shown.length === 0 ? 40 : 0)
  const perRow = Math.max(1, Math.floor((w - 2 * GAP - 20) / SEAT_W))
  const loungeRows = Math.ceil(lounge.length / perRow)
  const loungeTop = floorTop + desksH + GAP
  const loungeH = lounge.length === 0 ? 0 : 14 + loungeRows * 36
  const h = loungeTop + loungeH + GAP

  const floor = `<defs><pattern id="tiles" width="16" height="16" patternUnits="userSpaceOnUse">${r(0, 0, 16, 16, '#2d3748')}${r(0, 0, 8, 8, '#323c4f')}${r(8, 8, 8, 8, '#323c4f')}</pattern></defs>${r(0, 0, w, h, 'url(#tiles)')}`
  const wall = r(0, 0, w, WALL_H, '#4a5568') + r(0, WALL_H, w, 2, '#2a303c')
  const win = (wx: number, dur: number) => r(wx, 5, 70, 20, '#90cdf4') + `<g>${r(wx - 18, 9, 14, 4, '#fff', 'opacity="0.9"')}${r(wx - 14, 7, 8, 3, '#fff', 'opacity="0.9"')}<animateTransform attributeName="transform" type="translate" values="0 0;84 0" dur="${dur}s" repeatCount="indefinite"/></g>` + r(wx + 34, 5, 2, 20, '#4a5568') + r(wx - 2, 3, 74, 2, '#2a303c') + r(wx - 2, 25, 74, 2, '#2a303c')
  const plant = (px: number) => r(px, 18, 12, 12, '#8b5a2b') + `<g>${r(px - 2, 6, 6, 12, '#48bb78')}${r(px + 8, 4, 6, 14, '#38a169')}${r(px + 3, 1, 6, 16, '#2f855a')}<animateTransform attributeName="transform" type="rotate" values="-2 ${px + 6} 18;2 ${px + 6} 18;-2 ${px + 6} 18" dur="5s" repeatCount="indefinite"/></g>`

  const desks = shown
    .map(({ room, u }, i) => {
      const t = team.get(room.id)
      const seat = { ...u, id: `${room.id}-${u.id}` }

      return desk(seat, GAP + (i % OPEN_COLS) * CELL_W, floorTop - 6 + Math.floor(i / OPEN_COLS) * (CELL_H + 4), `${room.sign}\n${tooltip(u)}`, t)
    })
    .join('')
  const empty = shown.length === 0
    ? `<text x="${w / 2}" y="${floorTop + 24}" text-anchor="middle" font-size="9" fill="#a0aec0">Nobody at a desk: every session is idle</text>`
    : ''
  const more = seats.length > shown.length
    ? `<text x="${w - GAP}" y="${loungeTop - 2}" text-anchor="end" font-size="8" fill="#a0aec0">+${seats.length - shown.length} more</text>`
    : ''

  // The lounge: a long sofa, one dozing orchestrator per idle session, named in its colour.
  const sofa = lounge.length === 0 ? '' :
    r(GAP, loungeTop, w - 2 * GAP, loungeH, '#1a202c', 'opacity="0.45"')
    + `<text x="${GAP + 6}" y="${loungeTop + 9}" font-size="6.5" fill="#a0aec0" letter-spacing="0.4">LOUNGE · IDLE SESSIONS</text>`
    + Array.from({ length: loungeRows }, (_, row) => {
      const sy = loungeTop + 14 + row * 36
      return r(GAP + 6, sy + 12, w - 2 * GAP - 12, 10, '#6b4f8a', 'rx="2"') + r(GAP + 6, sy + 4, w - 2 * GAP - 12, 9, '#7c5c9e', 'rx="2"')
    }).join('')
    + lounge.map((room, i) => {
      const t = team.get(room.id) ?? { name: shortName(room), color: '#a0aec0' }
      const sx = GAP + 14 + (i % perRow) * SEAT_W
      const sy = loungeTop + 14 + Math.floor(i / perRow) * 36
      const boss: Unit = { ...(room.main ?? { id: 'main', label: 'orchestrator', type: 'main', model: 'opus', lastAt: 0, status: 'idle' }), id: `${room.id}-main`, status: 'idle' }
      const title = `<title>${esc(`${room.sign}${room.ctx === undefined ? '' : ` · ctx ${Math.round(room.ctx)}%`}${room.seen ? ` · seen ${room.seen}` : ''}`)}</title>`
      const frameSelf = room.isSelf ? r(sx - 3, sy - 1, SEAT_W - 6, 34, 'none', `stroke="#90cdf4" stroke-width="1"`) : ''

      return `<g>${title}${frameSelf}<g transform="translate(${sx + 16} ${sy}) scale(0.55)">${person(boss, 0, 0)}</g>`
        + `<text x="${sx + 27}" y="${sy + 30}" text-anchor="middle" font-size="6" fill="${t.color}">${esc(clip(t.name, 11))}</text></g>`
    }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" font-family="ui-monospace, Menlo, monospace">${floor}${wall}${wallDecor(w, win, plant)}${desks}${empty}${more}${sofa}${overlay(w, h)}</svg>`
}
