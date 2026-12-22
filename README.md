<p align="center">
  <img src="docs/icon.png" width="96" alt="Agent deck icon">
</p>

<h1 align="center">Agent deck</h1>

<p align="center">
  A live pixel-art office for <a href="https://claude.com/claude-code">Claude Code</a>: every session on your computer, every agent at its desk, and who is waiting on you.
</p>

<p align="center">
  <img src="docs/office.svg" alt="The open office: agents at their desks, one raising a hand for approval, idle sessions dozing on the lounge sofa">
</p>

## What it shows

Agent deck is a Claude Code mod that opens a pane beside the chat. It watches **all the Claude Code sessions running on your computer**, not only the one it's open in, and shows:

- **Every agent at a desk**: each session's orchestrator and the subagents it starts, with the model it runs on and what it's doing right now (the file it's editing, the command it's running).
- **Who's waiting on you**: an agent that needs a tool approval or has asked you a question raises its hand, and the pane lists it under the drawing, so you can see which session to switch to.
- **Context use per session**: turns yellow at 60% and red at 80%.
- **Your usage limits**: the 5-hour and 7-day bars, with when each resets.
- **Idle sessions** doze on the lounge sofa, and **Hide idle sessions** hides them.

## Three views

| Open office | Rooms | List |
| --- | --- | --- |
| Every busy agent from every session on one floor, with name tags in its session's colour. | A glass room per session; idle sessions fold into a strip. | Plain text, for terminals. |

<p align="center">
  <img src="docs/rooms.svg" alt="Rooms view: a glass room per session, the current session highlighted, idle sessions folded into strips">
</p>

Switch views with the buttons at the top of the pane. The drawings show in the Claude desktop app and the VS Code extension; a terminal shows the list.

### Reading the office

| You see | It means |
| --- | --- |
| Typing, lines scrolling on the monitor | working |
| Hand up, `?` on the screen, yellow flashing room | waiting for your approval or answer |
| `zzz`, dozing | idle |
| Green tick, empty chair | finished (cleared after 10 minutes) |
| `ERR` and smoke | failed |
| Shirt and screen colour | model: orange Opus, purple Sonnet, teal Haiku, pink Fable |
| `★` | the session this pane is open in |

### Seasonal

From 1 December to 6 January the office gets Santa hats, a garland of blinking lights, snow, and a Christmas tree with presents. It goes back to normal on its own.

<p align="center">
  <img src="docs/office-xmas.svg" alt="The office in Christmas season: Santa hats, garland, snow and a tree">
</p>

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install agent-deck --marketplace Lyuboo/agent-deck
```

Answer `y` to add the marketplace, then choose the **user** scope so it loads in every session.

From a shell:

```
claude plugin install agent-deck --marketplace Lyuboo/agent-deck
```

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `Lyuboo/agent-deck`, then **Add plugin**.

## Use

The pane opens by itself when a session starts. If you close it, type `/deck` to open it again.

Each session shows up on every other session's deck a few seconds after it starts, labelled with its project folder and the start of its first prompt. A session that stops drops off after 3 minutes.

## How it works and what it stores

There's no server. Each session writes a small JSON file about itself every few seconds to `~/.claude/agent-deck/sessions/` on your computer, and reads the other sessions' files from there.

Each file holds the session's project folder name, the start of its first prompt (up to 60 characters), its context %, and for each agent its label, model, status and current action, which can include up to ~48 characters of the command or tool call it's running. Nothing leaves your computer: the mod makes no network calls. Delete that folder any time; sessions recreate their own files.

## Uninstall

```
/plugin uninstall agent-deck
```

## License

[MIT](LICENSE)
