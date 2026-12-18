# The Communication Boardroom: Product

Deliverables 1–5: product vision, user journey, UX flows, wireframes, component hierarchy.

---

## 1. Product vision

**Make anyone a world-class communicator by putting a board of expert coaches in the room while they speak.**

Communication coaching today is either expensive (a human coach costs $300–1,000 an hour and is booked weeks out) or passive (courses, books, after-the-fact AI transcripts). Nobody gets feedback *while they are speaking*, which is the one moment it can change behaviour.

The Communication Boardroom is a real-time rehearsal space. The user walks into a premium virtual boardroom, takes the near seat, and speaks. Around the table sit eight AI coaches, each with its own philosophy, framework and memory. They listen to every word, pause and change in pitch. When something matters, one of them cuts in, the way a Formula 1 race engineer talks to a driver: short, specific, in the moment. Smaller cues arrive as "radio calls" in an earpiece rail. A simulated audience (an investor, a CEO, a student, an engineer…) reacts live, so the speaker can *see* attention rise and fall.

When the session ends, the speaker gets a full replay: a timeline of every moment that worked or didn't, audience attention over time, twelve scored dimensions, and a written debrief from each coach. Every session is remembered. Over weeks the board learns the speaker's habits and coaches them sooner and more personally.

### Principles

| Principle | What it means in the product |
|---|---|
| **In the moment, not after** | Latency budget of < 300 ms from a cue to the earpiece; interruptions at the next breath. |
| **A board, not a bot** | Eight independent agents with distinct voices. They disagree. The user never types. |
| **Intelligent, not annoying** | A moderator arbitrates: one voice at a time, a global gap, interrupt only at a breath, never the same issue twice in a row. |
| **Show, don't tell** | Attention is visible. Pitch, pace and energy are visible. The replay shows exactly where things turned. |
| **It knows you** | Long-term memory turns generic feedback into "third session in a row you've buried the lead". |
| **Premium calm** | Dark, quiet, glass and light. Motion only where it carries meaning. |

### Who it's for

1. **Founders** raising money: investor pitch, media interviews, all-hands.
2. **Sales teams**: discovery calls, objection handling, closing.
3. **Leaders and managers**: strategy updates, performance reviews, conflict.
4. **Job seekers**: behavioural interviews, networking.
5. **Speakers and creators**: TED-style talks, keynotes, podcasts.

---

## 2. User journey

```
Discover ─▶ First session (no sign-up) ─▶ "Aha" replay ─▶ Sign up to save ─▶ Habit loop ─▶ Big moment ─▶ Advocate
```

| Stage | User is thinking | What the product does | Success signal |
|---|---|---|---|
| **Discover** | "I have a pitch on Thursday and I ramble." | Landing page with the live boardroom animating; "Watch a live demo" runs a full scripted session in the browser. | Demo started |
| **First session** | "Will this be awkward?" | Mode picker → brief → 3-2-1 → speak. First interruption within ~10 s ("That opening is weak.") proves it is listening. | Session > 60 s |
| **Aha** | "It saw exactly where I lost them." | Replay: attention chart with the drop at 00:22, timeline, 12 metrics, coach debriefs. | Replay scrolled to transcript |
| **Save** | "I want to track this." | Account prompt after the first replay; history migrates from the browser. | Account created |
| **Habit loop** | "Can I beat 65?" | "What the board remembers" brief on setup, focus areas, streaks, delta vs last session, drills. | 3 sessions in 7 days |
| **Big moment** | "Thursday is tomorrow." | Goal with a date; prep plan; drill mode on weakest metric; debate mode for strategy questions. | Goal completed |
| **Advocate** | "You need to try this." | Shareable score card and replay clip; team invites. | Invite sent |

---

## 3. UX flows

### 3.1 Live Coach Mode (core loop)

```
/boardroom (setup)
  ├─ pick mode (12)            → seats default coaches + audience for that mode
  ├─ adjust seats (2–8)        → coach cards show philosophy + framework
  ├─ audience (1–8)
  ├─ intensity                 gentle · standard · drill
  ├─ input                     microphone | demo speaker   (+ camera, voices, Claude)
  └─ Enter the Boardroom
        ▼
/boardroom/live
  ├─ brief card  → Start → 3·2·1
  ├─ LIVE: every 250 ms
  │     mic frames (20 Hz) ─┐
  │     speech chunks ──────┼─▶ SessionEngine.tick()
  │     camera motion ──────┘        ├─ snapshot (pace, fillers, pitch variety, energy…)
  │                                  ├─ audience step (attention + reaction per persona)
  │                                  ├─ coaches propose → Moderator disposes
  │                                  │      ├─ ≤1 interruption → card + avatar + voice
  │                                  │      └─ earpiece calls → radio rail
  │                                  └─ timeline events
  ├─ change intensity / mute voices mid-session
  └─ End session → engine.finish() → memory.save() → /replay/:id
```

**Interruption etiquette (the moderator):**

1. Each seated coach evaluates its rules every tick, through its own lens only.
2. Candidates are ranked by severity × the mode's weight for that coach × a habit boost from memory.
3. Fixes need severity ≥ 2 in *standard* (≥ 3 in *gentle*, ≥ 1 in *drill*). Praise has a lower bar and a shorter gap.
4. Global gap between interruptions: 28 s gentle · 15 s standard · 8 s drill.
5. An interruption waits for a breath (≥ 350 ms of silence). Critical issues may cut in after 4 s of waiting.
6. The same *issue* (e.g. hedging, raised by both Negotiation and Executive) can't be raised twice within 45 s.
7. Everything that doesn't earn an interruption can still reach the earpiece (≤ 1 call per 3 s).
8. With Claude enabled, the chosen coach rewrites the line in character within 2.6 s, quoting what the speaker just said; otherwise the engine's line is used. The avatar lights up immediately either way.

### 3.2 Debate Mode

```
/debate
  topic (free text or suggestion) + context mode + seats
  Start debate
    Round 1: every coach forms a position independently (parallel, own persona only)
    Round 2: every coach reads the table, rebuts or concedes to one colleague
    Moderator: agreements · disagreements (stance per coach) · recommendation
```

### 3.3 Replay

```
/replay/:id
  headline + overall + delta vs last session
  attention chart with event markers (click = jump, Play replay = 4× playback with coach voices)
  timeline list (00:32 Weak opening …) ↔ transcript highlight
  12 metrics with previous-session ticks
  strengths · fix next · drills
  each coach's debrief (Claude agents when available)
  → Practise again · See progress · Ask the board to debate it
```

### 3.4 Progress (long-term memory)

```
/progress
  sessions · streak · best · latest Δ
  trends: overall, confidence, speaking speed, filler rate, energy, body movement
  most common mistakes (sessions affected) · most improved · needs work · favourite techniques
  history → replay ; clear memory (confirm)
```

### Edge and error states

| Situation | Behaviour |
|---|---|
| Mic permission denied | Inline banner, suggest demo speaker; no crash. |
| Browser without speech recognition | Microphone option disabled with reason; demo speaker preselected. |
| Coach voices captured by the mic | Finals are ignored while a coach is speaking; setup recommends headphones. |
| Claude slow or unavailable | 2.6 s timeout, engine line shown; debates fall back to the on-device generator. |
| Very short session | Metrics still computed; charts show "not enough data yet". |
| Storage full | Oldest transcripts dropped, scores kept. |

---

## 4. Wireframes

### 4.1 Live Boardroom (1440 × 900)

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ ◎ Investor Pitch · Pitch your company…        ● 01:12  [gentle|STANDARD|drill] 🔊 [End] │
├───────────────┬────────────────────────────────────────────────┬─────────────────────┤
│ ● EARPIECE    │          VH        MO        CS                │ AUDIENCE    46/100  │
│ ▲ Slow down   │     JR                            AL           │ ╱╲__╱‾‾╲_╱‾ (spark) │
│ ● Great story │        ╭──────────────────────────────╮        │ 📈 Investor  Skept. │
│ ◆ Ask a q.    │       ╱  ● PRESENTATION COACH · Julian ╲       │ ████████░░░         │
│               │      │   "That opening is weak."        │      │ 🏛 CEO      Bored   │
│ BOARD         │      │   "You've not created tension."  │      │ ███░░░░░░░░         │
│ ● Julian ·Jolt│       ╲______________________________ ╱        │ 🎓 Student  Inspired│
│ ● Viktor ·Anch│          (3D table, perspective)               │ █████████░░         │
│ …             │                    ( You )                     │ …                   │
├───────────────┴────────────────────────────────────────────────┴─────────────────────┤
│ ▁▂▅▇▅▃▂▁▂▅▇█▇▅▂ waveform                 │ PACE 182▲ │FILLERS 4│PITCH 12▲│ENERGY 31│…│
│ …we basically built a scalable um platform│ wpm 140–170│3.1/100 │ monotone│         │ │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Setup

```
┌ Choose your room. ───────────────────────────────── [What the board remembers: …] ┐
│ [TED] [Investor ✓] [Sales] [Podcast G] [Podcast H] [Leadership]                    │
│ [Interview] [Media] [Keynote] [Networking] [Conflict] [Perf review]                │
│ Your brief: Pitch your company…                      Persuasion · Clarity · 140–170 │
├ AT THE TABLE · 5 ──────────────────────────┬ IN THE AUDIENCE ─────────────────────┤
│ (MO) Mira Okafor  Storytelling   "People…" │ [📈 Investor] [🏛 CEO] [🎓 Student]… │
│ (JR) Julian Reyes Presentation   "Struct…" │ INTENSITY  [Gentle][Standard][Drill] │
│ (VH) Viktor Hale  Negotiation    "Whoev…"  │ INPUT      [🎙 Microphone][▶ Demo]   │
│ …                                          │ [📷 Camera] [🔊 Voices] [✦ Claude]   │
│                                            │ [      Enter the Boardroom →       ] │
└────────────────────────────────────────────┴──────────────────────────────────────┘
```

### 4.3 Replay

```
┌ REPLAY · Investor Pitch                                                OVERALL  65 ┐
│ Promising: the fixes below are worth points next time.                  ▲ 7 vs last │
├ AUDIENCE ATTENTION ─────────────────────────────── ▲fix ●praise ◆milestone [▶ Play] ┤
│ 100┤                                                          ●╱                    │
│  50┤‾‾▲‾‾▲‾‾╲▲      ●▲◆ ◆ ●  ●╱‾‾╲__╱‾‾‾‾‾╱‾‾‾                                       │
│   0┼──────╲▲__▲___╱──────────────────────────────────────── 00:00 … 01:36           │
├ TIMELINE ──────────────────┬ METRICS ──────────────────────────────────────────────┤
│ 00:06 ▲ Weak opening  Julian│ Confidence  ████████░ 83 │ Clarity ★  █████░░ 57    │
│ 00:22 ▼ Attention drops     │ Persuasion★ █████████ 88 │ Energy     ███████░ 73   │
│ 00:38 ● Great story   Mira  │ … 12 metrics, tick = previous session                │
├ STRENGTHS / FIX NEXT / DRILLS ┬ THE BOARD'S DEBRIEF (one card per coach) ──────────┤
├ TRANSCRIPT (highlighted at playhead) ──────────────────────────────────────────────┤
```

### 4.4 Debate

```
┌ Put a question to the board. ─────────────────────────────────────────────────────┐
│ [How should I open my investor pitch?            ] [Investor Pitch ▾] [Start debate]│
│ seats: [● Mira][● Julian][● Amara]…                               [🔊] ✦ agents    │
├ (3D table, speaking coach lit, claim on table) ─┬ TRANSCRIPT ──────────────────────┤
│                                                 │ (MO) Begin with a story.         │
│                                                 │ (JR) No. Begin with a statistic. │
│                                                 │ (AL) Neither. Begin with purpose.│
│                                                 │ (VH) → Julian: …                 │
├ WHERE EVERYONE AGREES ┬ WHERE OPINIONS DIFFER ──┴┬ THE MODERATOR RECOMMENDS ────────┤
```

---

## 5. Component hierarchy

```
RootLayout (app/layout.tsx)
├─ Nav                                   components/ui/Nav.tsx  (hidden in /boardroom/live)
└─ routes
   ├─ Landing                            app/page.tsx
   │   ├─ HeroRoom → BoardTable, InterruptionCard (cycling)
   │   ├─ Feature grid · Coach grid (Avatar) · Mode strip · Pricing (lib/pricing.ts)
   ├─ BoardroomSetup                     app/boardroom/page.tsx
   │   ├─ Mode grid · Brief · Coach cards (Avatar) · Audience pills · Intensity · Input toggles
   ├─ LiveBoardroom                      app/boardroom/live/page.tsx
   │   ├─ TopBar (timer, intensity, voices, end)
   │   ├─ Earpiece                       components/boardroom/Earpiece.tsx
   │   ├─ BoardTable                     components/boardroom/BoardTable.tsx
   │   │   └─ Avatar ×N                  components/boardroom/Avatar.tsx
   │   ├─ InterruptionCard               components/boardroom/InterruptionCard.tsx
   │   ├─ AudiencePanel                  components/boardroom/AudiencePanel.tsx
   │   │   └─ Sparkline                  components/charts/Sparkline.tsx
   │   ├─ Waveform                       components/boardroom/Waveform.tsx
   │   ├─ Transcript                     components/boardroom/Transcript.tsx
   │   └─ LiveMeters                     components/boardroom/LiveMeters.tsx
   │   (non-visual) SessionEngine · MicAnalyser · Recogniser · CameraMotion · DemoSpeaker · speakAs
   ├─ Replay                             app/replay/[id]/page.tsx
   │   ├─ LineChart (attention + markers + playhead)   components/charts/LineChart.tsx
   │   ├─ Timeline list · MetricBars (components/charts/MetricBars.tsx)
   │   ├─ Debrief cards (Avatar) · InterruptionCard (playback) · Transcript
   ├─ Debate                             app/debate/page.tsx
   │   ├─ Topic bar · Seat pills · BoardTable · Turn list (Avatar) · Summary panels
   └─ Progress                           app/progress/page.tsx
       ├─ Stat tiles · Trend (LineChart) ×6 · Mistakes · Improved · Techniques · History
```
