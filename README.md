# The Communication Boardroom

**Eight AI coaches. A live audience. Real-time coaching while you speak.**

You walk into a dark, premium virtual boardroom and start talking. Around the table sit eight coaches (storytelling, presentation, negotiation, leadership, charisma, interview, executive communication, sales), each with its own philosophy, framework and voice. They listen to your words, pace, pitch, energy and pauses, and cut in when it matters ("Stop. You're explaining instead of creating curiosity."). Short F1-style radio calls arrive in an earpiece rail. A simulated audience reacts live. Afterwards you get a full replay, twelve scored metrics, a debrief from every coach, and long-term memory that makes each session more personal.

## Run it

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. Use Chrome, Edge or Safari for live microphone coaching; any browser can run the **demo speaker**.

To let Claude write the coaches' interruptions, debates and debriefs, copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY`. Without a key everything still works on the on-device engine.

```bash
npm test          # engine, analysis, debate and memory tests
npm run typecheck
npm run build && npm start
```

## What's in the box

| Area | Where |
|---|---|
| Live Coach Mode (mic, speech, pitch, energy, pauses, camera motion) | `src/app/boardroom/live`, `src/lib/media.ts` |
| Coaching engine: 8 coach lenses + moderator + audience + scoring | `src/lib/engine/*`, `src/lib/audience.ts` |
| Debate Mode (on-device, or one Claude agent per coach, streamed) | `src/app/debate`, `src/app/api/debate` |
| Replay with timeline, attention chart, playback, 12 metrics, debriefs | `src/app/replay/[id]` |
| Long-term memory & progress dashboard | `src/lib/memory.ts`, `src/app/progress` |
| 12 coaching modes | `src/lib/modes.ts` |
| Landing page & pricing | `src/app/page.tsx`, `src/lib/pricing.ts` |
| Production DB schema (Postgres + pgvector) | `prisma/schema.prisma` |

## Deliverables

| # | Deliverable | Document |
|---|---|---|
| 1–5 | Product vision, user journey, UX flows, wireframes, component hierarchy | [docs/01-PRODUCT.md](docs/01-PRODUCT.md) |
| 6–10, 19 | Database schema, API, multi-agent architecture, folder structure, tech stack, implementation plan | [docs/02-ARCHITECTURE.md](docs/02-ARCHITECTURE.md) |
| 11–14 | Roadmap, MVP, Version 2, future features | [docs/03-ROADMAP.md](docs/03-ROADMAP.md) |
| 15–18 | Business model, landing copy, pricing, investor pitch | [docs/04-BUSINESS.md](docs/04-BUSINESS.md) |
| 20 | The application | this repository |

## Honest limits of this MVP

- Browser speech recognition varies by browser and often drops "um"/"uh", so filler counts are a lower bound. The production plan uses streaming STT that keeps disfluencies.
- Coach voices use the browser's built-in TTS. Wear headphones so they don't reach your mic; recognised speech is ignored while a coach is talking.
- Body language is camera motion only (fidgeting vs stillness); eye contact and smile tracking are V2.
- Sessions are stored in your browser (`localStorage`). `MemoryStore` is the seam for the hosted Postgres backend.
