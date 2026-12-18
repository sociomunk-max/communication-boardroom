# The Communication Boardroom: Architecture

Deliverables 6–10 and 19: database schema, API architecture, multi-agent architecture, folder structure, tech stack, technical implementation plan.

> **What runs today vs. what's recommended.** This repository ships a working MVP: Next.js app, on-device coaching engine, browser speech/voice/camera analysis, Claude-powered coach agents, local long-term memory. The sections marked **Production** describe the hosted architecture the MVP is designed to grow into; the interfaces in the code (`MemoryStore`, `SessionEngine` inputs, `/api/*` contracts) are the seams where those pieces plug in.

---

## 10. Tech stack

| Layer | MVP (this repo) | Production recommendation | Why |
|---|---|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind 4, Framer Motion | Same + React Three Fiber for the 3D room, Zustand for session state | One codebase for marketing, app and API routes; RSC for fast landing pages. |
| **Realtime transport** | In-browser only (no server hop for live coaching) | WebRTC via a managed SFU (e.g. LiveKit) with a server-side agent participant | Sub-300 ms audio both ways; the agent can listen and speak like a meeting participant; works on mobile. |
| **Speech-to-text** | Web Speech API (Chrome, Edge, Safari) | Streaming STT with word timestamps, interim results and filler-word retention (e.g. Deepgram, AssemblyAI, or Whisper-class models on GPU) | Browser STT drops "um"s and varies by vendor; a streaming model gives word timings and disfluencies we score. |
| **Voice analysis** | Web Audio: RMS energy, autocorrelation pitch, pause detection (`src/lib/analysis/voice.ts`) | Same features on the server from the WebRTC track + prosody model (pitch contour, uptalk, vocal fry) | Deterministic and cheap; runs in < 1 ms per frame. |
| **Text-to-speech** | `speechSynthesis` with per-coach pitch/rate/voice | Low-latency streaming TTS with distinct designed voices per coach (e.g. ElevenLabs, Cartesia) | Coaches must sound like people, and different from each other. |
| **Voice cloning** | — | Consent-gated cloning for (a) premium coach voices from licensed talent and (b) "hear your pitch delivered better" in the user's own voice | Powerful learning tool; strictly opt-in, revocable, watermarked. |
| **Avatar animation** | CSS/Framer avatars that breathe, glow and "talk" | Phase 1: R3F busts with viseme-driven lip sync from TTS phoneme timings. Phase 2: streaming photoreal video avatars for Executive plan | Visemes keep it cheap and in-browser; video avatars are a premium upsell. |
| **Camera / body language** | Frame-difference motion energy (fidget vs. stillness) | MediaPipe Face/Pose landmarks in-browser: gaze (eye contact), smile, head nods, gesture range, posture | Runs on-device, so video never leaves the machine. |
| **LLM / agents** | Claude (`claude-opus-5-5`) via `@anthropic-ai/sdk`, structured outputs, refusal fallbacks | Same, with a smaller/faster Claude tier for the per-interruption path if latency requires, prompt caching for personas | Strong reasoning and persona fidelity; structured output removes parsing risk. |
| **Multi-agent orchestration** | Deterministic Moderator + per-coach rules on device; parallel Claude calls per coach on server | Agent service (Node) with the same Moderator; per-coach workers; event bus | Keeps the "who speaks when" logic deterministic and testable; LLMs decide *what* to say. |
| **Memory** | `LocalMemoryStore` (localStorage) + `deriveInsights()` | Postgres (Neon/Supabase/RDS) + `SkillProfile` materialisation + per-coach `CoachMemory` rows | Relational history, cheap aggregates, per-agent memories. |
| **RAG** | Coach frameworks embedded in personas | pgvector over coaching library + customer playbooks + the user's past utterances | Coaches cite frameworks and the user's own past best moments. |
| **Auth** | — (anonymous, browser-local) | Clerk or Auth.js; SAML/SCIM for Teams | Fast to ship; enterprise SSO later. |
| **Payments** | — | Stripe Billing (subscriptions + seats) | Standard. |
| **Analytics** | — | PostHog (product), OpenTelemetry → Grafana (latency), Claude usage via the Usage & Cost API | Track activation, interruption helpfulness, p95 cue latency, cost per session. |
| **Storage** | — | S3-compatible object storage for opt-in recordings, signed URLs, 30-day default retention | Privacy by default. |
| **Deployment** | `next build && next start` (any Node host) | Vercel (web) + Fly.io/ECS (agent workers, close to the SFU region) + managed Postgres + Redis | Web scales on the edge; realtime workers need long-lived processes. |

---

## 8. Multi-agent architecture

### 8.1 The agents

| Agent | Role | Reasoning lens | Inputs | Outputs |
|---|---|---|---|---|
| **8 Coaches** (Mira, Julian, Viktor, Amara, Leo, Priya, Catherine, Dex) | Specialists | Each has its own persona, framework, rules and memory (`src/lib/coaches.ts`, `src/lib/engine/rules.ts`) | Live snapshot · own memory · transcript window | Proposals (rule hits), interruptions in its own voice, debate positions, debrief note |
| **Moderator** | Arbiter / chair | Turn-taking, etiquette, de-duplication, priority (`src/lib/engine/moderator.ts`) | All proposals · intensity · mode weights · habits | ≤ 1 interruption per gap · earpiece calls · debate summary |
| **Audience** (8 personas) | Simulated listeners | Preference weights over signals (`src/lib/audience.ts`) | Fresh signals each tick | Attention 0–100 + reaction per persona |
| **Analyst** | Post-session | Scoring + narrative (`src/lib/engine/scoring.ts`, `/api/debrief`) | Full session | Metrics, headline, drills |

### 8.2 Two-speed design (why it isn't annoying, and why it's fast)

```
                    FAST PATH (on device, every 250 ms, < 5 ms compute)
mic 20Hz ─┐
speech ───┼─▶ SessionEngine ─▶ Snapshot ─▶ Coach rules (8 lenses) ─▶ Moderator ─┬─▶ Earpiece call (instant)
camera ───┘                         │                                          └─▶ Interruption chosen
                                    └─▶ Audience model ─▶ attention/reactions              │
                                                                                          ▼
                    SMART PATH (server, ≤ 2.6 s budget, optional)              POST /api/coach
                                                                     Claude in that coach's persona rewrites
                                                                     the line, quoting the speaker's words
                                                                                          │
                                                                     card + voice (or engine line on timeout)
```

- **Deterministic decisions, generative words.** *Whether* and *who* is decided by code that is unit-tested (`tests/engine.test.ts`); *how it's said* can be generated. This prevents an LLM from interrupting every five seconds, and makes latency predictable.
- **Independent observation.** Each coach only sees the snapshot through its own rules and only its own memory. In debates each coach is a separate Claude call with only its own persona in Round 1, so no coach anchors on another before taking a position.
- **Memory feedback.** `deriveInsights()` turns history into `habits` (rule id → recent frequency). The moderator boosts priority by up to +60 % for a user's recurring mistakes; the memory brief is passed to every Claude call.

### 8.3 Debate protocol (`/api/debate`, NDJSON stream)

1. **Positions**: N parallel calls; each coach gets its persona + framework + topic + user memory. Structured output `{claim, reasoning}`. Streamed as each finishes.
2. **Rebuttals**: N parallel calls; each coach sees the table and returns `{kind: rebuttal|concession, target, text}`; invalid targets are dropped.
3. **Moderator**: one call returns `{agreements[], disagreements[{issue, positions[{coachId, stance}]}], recommendation}`.
4. Fallback: `localDebate()` produces the same shape on device.

### 8.4 Production agent service

```
Browser ──WebRTC──▶ SFU ──audio track──▶ Agent Worker (per session, Node)
                                          ├─ Streaming STT client (words + timings + fillers)
                                          ├─ Prosody extractor (pitch, energy, pauses)
                                          ├─ SessionEngine  (same TS package as the browser)
                                          ├─ Coach LLM pool (Claude; persona prompts cached)
                                          ├─ TTS streamer → audio back into the room (one coach voice at a time)
                                          └─ Event bus → data channel → UI (cards, calls, attention)
                                                       └→ Postgres writer (utterances, events, samples)
```

The engine package is isomorphic: the same code runs in the browser (MVP, offline demo) and in the worker (production), so behaviour is identical and testable.

---

## 6. Database schema

Full schema: [`prisma/schema.prisma`](../prisma/schema.prisma). Summary:

| Table | Purpose | Key fields |
|---|---|---|
| `User`, `Organization`, `Membership` | Identity, plans, teams | plan, role, ssoDomain |
| `Consent` | Explicit opt-in per data use | AUDIO_STORAGE, VIDEO_ANALYSIS, VOICE_CLONE, TRAINING |
| `Coach` | Versioned personas | persona, framework, voiceId, avatarId |
| `Scenario` | Custom team/company rooms | brief, audience[], coaches[], rubric |
| `Session` | One practice run | mode, metrics, stats, triggerCounts, overall, headline, drills |
| `Utterance` | Speech segments with word timings + embedding | words(json), features(json), vector(1536) |
| `SessionEvent` | The replay timeline | t, kind, label, coachId |
| `Interruption` | What each coach said + user feedback | triggerId, lines[], source, helpful |
| `AttentionSample` | Attention curve per persona | t, avg, perPerson |
| `CoachDebrief` | Per-coach notes | note, source |
| `SkillProfile` | Materialised long-term memory | metricsEma, habits, techniques, baselinePitchHz |
| `CoachMemory` | Independent memory per coach agent | kind, content, salience, embedding |
| `Goal`, `Debate` | Upcoming moments; saved debates | dueAt, targets / turns, recommendation |
| `KnowledgeDoc`, `KnowledgeChunk` | RAG library (global + org playbooks) | embedding |

---

## 7. API architecture

### 7.1 Implemented (this repo)

| Method | Path | Body | Response | Notes |
|---|---|---|---|---|
| GET | `/api/status` | — | `{llm, model}` | Lets the client enable Claude features. |
| POST | `/api/coach` | `{coachId, mode, issue, polarity, draft[], recentText, memory?}` | `{lines: string[] \| null}` | One coach agent, effort `low`, 6 s server timeout; client aborts at 2.6 s. |
| POST | `/api/debate` | `{topic, coaches[], mode, memory?}` | NDJSON stream: `turn` … `summary` · `done` | Multi-agent debate; 503 `no-llm` → client uses on-device debate. |
| POST | `/api/debrief` | `{mode, coaches[], transcript, metrics, timeline[], memory?}` | `{debrief[{coachId, note}], headline, drills[]}` | Parallel per-coach notes + analyst. |

All bodies are validated with Zod; all Claude calls use JSON-schema structured outputs and server-side refusal fallbacks (`src/lib/llm.ts`).

### 7.2 Production API (REST + realtime)

```
Auth            POST /v1/auth/session                      (provider-managed)
Sessions        POST /v1/sessions                          → {sessionId, sfuToken, agentId}
                GET  /v1/sessions?cursor=                  list
                GET  /v1/sessions/:id                      full replay payload
                POST /v1/sessions/:id/end                  finalize → scoring job
                POST /v1/interruptions/:id/feedback        {helpful: bool}
Realtime        WebRTC room `session:<id>`; data channel events:
                  snapshot · interruption · call · audience · timeline · coach.speaking
Debate          POST /v1/debates (SSE stream)              GET /v1/debates/:id
Memory          GET  /v1/me/insights                       GET /v1/me/coach-memories?coach=
                DELETE /v1/me/memories                     (right to be forgotten)
Goals           CRUD /v1/goals
Scenarios       CRUD /v1/orgs/:org/scenarios               (Teams)
Knowledge       POST /v1/orgs/:org/knowledge (upload → chunk → embed)
Billing         POST /v1/billing/checkout · webhook /v1/billing/stripe
Admin/Teams     GET  /v1/orgs/:org/analytics               cohort trends
```

Conventions: JSON, cursor pagination, idempotency keys on POST, per-plan rate limits, OpenTelemetry trace ids returned in `x-trace-id`.

---

## 9. Folder structure

```
communication-boardroom/
├─ docs/                         Product, architecture, roadmap, business deliverables
├─ prisma/schema.prisma          Production database schema
├─ src/
│  ├─ app/                       Next.js routes
│  │  ├─ page.tsx                Landing page (copy, pricing)
│  │  ├─ boardroom/page.tsx      Session setup
│  │  ├─ boardroom/live/page.tsx Live Coach Mode
│  │  ├─ debate/page.tsx         Debate Mode
│  │  ├─ replay/[id]/page.tsx    Post-session analysis + playback
│  │  ├─ progress/page.tsx       Long-term memory dashboard
│  │  └─ api/{status,coach,debate,debrief}/route.ts
│  ├─ components/
│  │  ├─ boardroom/              Avatar, BoardTable, InterruptionCard, Earpiece, AudiencePanel, Waveform, LiveMeters, Transcript
│  │  ├─ charts/                 LineChart, Sparkline, MetricBars
│  │  └─ ui/                     Nav, primitives
│  └─ lib/
│     ├─ types.ts                Domain model
│     ├─ coaches.ts              8 coach personas
│     ├─ audience.ts             8 audience personas + attention model
│     ├─ modes.ts                12 coaching modes
│     ├─ analysis/               lexicon, language analysis, voice maths (pure, tested)
│     ├─ engine/                 session (engine), rules (coach lenses), moderator, scoring, debate
│     ├─ memory.ts               MemoryStore + insights + memory brief
│     ├─ media.ts                Mic, speech recognition, camera motion, TTS (browser)
│     ├─ demo.ts                 Scripted demo speaker
│     ├─ llm.ts                  Claude client (server-only)
│     └─ pricing.ts
└─ tests/engine.test.ts          Engine, analysis, debate and memory tests
```

Production adds `services/agent-worker/` (WebRTC participant running the same `lib/engine`), `packages/engine/` (extracted), and `infra/` (Terraform).

---

## Scalability & reliability

| Concern | Approach |
|---|---|
| **Live latency** | Fast path entirely local to the audio (browser now, worker near the SFU later). p95 cue latency target 300 ms; Claude rewrite is optional with a hard client timeout. |
| **LLM cost** | ~3–8 interruption rewrites per 5-minute session at low effort; debates and debriefs on demand. Persona prompts are stable prefixes, so prompt caching applies. Free tier uses on-device lines only. |
| **Concurrency** | Stateless web tier; one agent worker per live session, autoscaled on active-room count; Postgres writes batched every 2 s. |
| **Failure modes** | Every Claude path has an on-device fallback; STT reconnects automatically; sessions are checkpointed so a dropped connection resumes. |
| **Privacy** | Raw audio/video not stored by default; camera analysis on-device; consent records per data use; per-user delete; org data isolated by `orgId`; regional hosting for Enterprise. |
| **Safety** | Coach outputs are short, schema-constrained, and checked for refusals; personas forbid personal attacks; users can flag any interruption. |

---

## 19. Technical implementation plan

| Phase | Weeks | Scope | Exit criteria |
|---|---|---|---|
| **0. Foundations** ✅ | 1–2 | Domain model, coach/audience/mode definitions, analysis maths, engine, moderator, tests | `npm test` green; deterministic demo produces sensible interruptions |
| **1. MVP app** ✅ | 3–5 | Setup, live room, earpiece, audience, replay, progress, debate; Claude routes with fallbacks; local memory | Full demo session end-to-end in a browser; production build passes |
| **2. Accounts & cloud memory** | 6–8 | Auth, Postgres via Prisma, `ApiMemoryStore` implementing `MemoryStore`, migration of local history, Stripe | A user's sessions follow them across devices; paid plan gates |
| **3. Realtime voice** | 9–12 | WebRTC + agent worker, streaming STT with fillers, server-side prosody, streaming TTS with designed coach voices, barge-in handling | p95 cue < 300 ms; coach voices never transcribed as the user |
| **4. Presence** | 13–16 | MediaPipe gaze/smile/gesture/posture; R3F boardroom with viseme lip-sync avatars | Eye-contact and smile metrics validated against labelled clips |
| **5. Intelligence** | 17–20 | Per-coach `CoachMemory` with retrieval; RAG library; interruption feedback loop tuning the moderator; evals for coach quality | Helpful-interruption rate ≥ 80 % in user feedback |
| **6. Teams** | 21–26 | Orgs, scenarios, manager dashboards, SSO/SCIM, data residency | First 3 paying team pilots |

**Quality gates throughout:** engine unit tests; recorded-session regression suite (fixed audio → expected events); an eval set for coach lines (persona fidelity, specificity, brevity) graded per release; latency dashboards; cost per session tracked.
