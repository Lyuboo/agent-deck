# Agent deck

A Claude Code mod: a live board of every Claude Code session on your computer and the agents working in it. It shows a pixel-art office (or a plain list), with each session's label, context %, model, current action, and any questions or approvals waiting on you, plus your usage limits.

From Dec 1 to Jan 6 the office gets Christmas decorations.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install agent-deck --marketplace Lyuboo/agent-deck
```

Answer `y` to add the marketplace, then pick a scope (user scope loads it in every session).

From a shell:

```
claude plugin install agent-deck --marketplace Lyuboo/agent-deck
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `Lyuboo/agent-deck`, then Add plugin.

Open the pane with `/deck`.

## What it stores

Sessions see each other through one small JSON file each in `~/.claude/agent-deck/sessions/` on your own computer. Each file holds the session's project folder name, the start of its first prompt (up to 60 characters), and what each agent is doing, including up to ~48 characters of the current command or tool call. Nothing leaves your machine; the mod makes no network calls.

## License

MIT
