import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'agent-deck',
  component: 'Pane',
  requestId: 'agent-deck',
  props: {
    title: 'Agent deck',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 60 },
    view: {},
  },
} as const

const OTHER = {
  sessionId: 'abc',
  project: 'my-app',
  title: 'fix the login page',
  contextPercent: 72,
  updatedAt: 1,
  units: [
    { id: 'main', label: 'orchestrator', type: 'main', model: '', status: 'approval', action: 'asks: Which branch should I push to?', lastAt: 1 },
    { id: 'a1', label: 'Run build', type: 'coder', model: 'opus', status: 'working', action: 'Bash npm run build', lastAt: 1 },
  ],
}

test('another session shows with its label, ctx % and waiting question', async ($, on) => {
  on('clock.now', () => ({ value: 31_000 }))
  on('state.get', ($, e, next) => {
    if (e.key === 'peers') return { value: { value: { abc: OTHER }, version: 1 } }
    if (e.key === 'meta') return { value: { value: { project: 'alice', title: 'agent deck sessions' }, version: 1 } }
    if (e.key === 'viewMode') return { value: { value: 'list', version: 1 } }

    return next(e)
  })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /2 sessions · 1 agent active · 1 waiting on you/ }))).toBeDefined()
    expect((await ui.find({ type: 'Text', text: /my-app · fix the login page/ }))).toBeDefined()
    expect((await ui.find({ type: 'Text', text: /ctx 72%/ }))).toBeDefined()
    expect((await ui.find({ type: 'Text', text: /Which branch should I push to/ }))).toBeDefined()
    await ui.unmount()
  }
})

test('office view draws all sessions on one floor on desktop', async ($, on) => {
  on('clock.now', () => ({ value: 31_000 }))
  on('state.get', ($, e, next) => {
    if (e.key === 'peers') return { value: { value: { abc: OTHER }, version: 1 } }

    return next(e)
  })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const svgs = await ui.findAll({ type: 'Svg' })
  expect(svgs).toHaveLength(1)
  expect(await ui.find({ type: 'Text', text: /orchestrator: asks: Which branch/ })).toBeDefined()
  await ui.unmount()
})

test('a session that never picked a view starts on the open office', async ($, on) => {
  on('clock.now', () => ({ value: 31_000 }))

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', text: 'Rooms' })).toBeDefined()
  expect(await ui.find({ type: 'Button', text: 'List' })).toBeDefined()
  expect(await ui.find({ type: 'Button', text: 'Open office' })).toBeUndefined()
  await ui.unmount()
})
