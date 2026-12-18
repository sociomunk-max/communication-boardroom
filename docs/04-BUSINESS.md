# The Communication Boardroom: Business

Deliverables 15–18: business model, landing page copy, pricing, investor pitch.

> Market sizes and unit economics below are planning assumptions to validate, not researched figures.

---

## 15. Business model

**B2C subscription with a B2B expansion engine.**

| Stream | Customer | Mechanism |
|---|---|---|
| **Pro / Executive subscriptions** | Founders, sales reps, managers, job seekers, speakers | Monthly/annual self-serve via Stripe. Free tier is the acquisition channel. |
| **Teams seats** | Sales orgs, leadership programmes, consultancies | Per-seat annual contracts, manager dashboards, company scenarios. |
| **Enterprise** | Large companies, universities, bootcamps | Custom boards (company methodology), SSO, data residency, API. |
| **Event packs** (later) | Individuals with a big moment | One-off "Keynote prep" or "Interview week" bundles. |
| **Licensed expert boards** (later) | Consumers | Revenue share with well-known coaches who license their philosophy and voice. |

**Why it works**
- **Clear willingness to pay:** human coaching is expensive and scarce; this is available at 11pm the night before.
- **Habit and memory create retention:** the board gets more useful with every session; history is the moat.
- **Bottom-up into teams:** individual Pro users at a company become the champions for a Teams pilot.
- **Gross margin:** live coaching runs on-device; LLM spend is concentrated in short, cached calls. Target cost of goods per active Pro user under ~15 % of price (assumption to validate with real usage).

**Key metrics:** activation (first session ≥ 2 min), helpful-interruption rate, sessions per user per week, D30 retention, free→paid conversion, seat expansion in Teams.

---

## 16. Landing page copy

*(Implemented in `src/app/page.tsx`.)*

**Eyebrow:** Real-time communication coaching

**Headline:** Eight world-class coaches. One table. Every word you say.

**Subhead:** Step into The Communication Boardroom. Speak, and a table of AI coaches listens, interrupts, argues with each other and makes you a better communicator in real time.

**CTAs:** Enter the Boardroom · ▶ Watch a live demo
*Free to try. Runs in your browser. No sign-up for your first session.*

**Positioning strip**
- **Not a chatbot.** You don't type to it. You speak, and it coaches you while you're still speaking.
- **Not one voice.** Eight independent coaches with different philosophies, memories and opinions.
- **Not after the fact.** Feedback lands in the moment, like an engineer in a driver's ear at 300 km/h.

**Features**
- **Live Coach Mode: Coaches who interrupt, intelligently.** Eight expert agents listen to every word, pause and pitch. A moderator decides who speaks and when: one voice at a time, at a breath, only when it matters.
- **The Earpiece: Your race engineer, in real time.** Slow down. Pause. Great story. Short radio calls arrive the instant they're useful, and vanish before they're noise.
- **AI Audience: Watch attention rise and fall.** An investor, a CEO, a student, an engineer. Each reacts differently, live: interested, confused, skeptical, inspired, bored.
- **Debate Mode: Experts who disagree.** Story or statistic? Each coach is an independent agent with its own framework. They argue it out, then the moderator shows you the consensus and the split.
- **Replay: Every second, analysed.** A full timeline of what worked and what didn't, attention over time, twelve scored dimensions and a written debrief from every coach.
- **Long-term memory: Coaching that knows you.** Your habits, your best techniques, your confidence over months. Recurring mistakes get flagged sooner; every session is more personal than the last.

**The board:** No two coaches sound alike. *(8 coach cards with philosophy quotes.)*

**Twelve rooms:** TED Talk · Investor Pitch · Sales Call · Podcast Guest · Podcast Host · Leadership Meeting · Job Interview · Media Interview · Keynote · Networking · Conflict Resolution · Performance Review

**Pricing headline:** Cheaper than one hour with a human coach.

**Closing:** The best communicators practise. Now you have a board. → Enter the Boardroom

**Footer:** Practise anything. Fear nothing.

---

## 17. Pricing

*(Implemented in `src/lib/pricing.ts`.)*

| Plan | Price | For | Includes |
|---|---|---|---|
| **Starter** | $0 | Trying it | 3 live sessions/week · 3 coaches · on-device coaching · replay & 12 metrics |
| **Pro** | $29/mo ($24/mo annual) | People who present, pitch or lead weekly | Unlimited sessions · all 8 coaches + 12 modes · Claude-powered coach agents · Debate · long-term memory · written debriefs & drills |
| **Executive** | $99/mo | High-stakes moments | Everything in Pro · lifelike voice & video avatars · camera body-language analytics · custom audience personas · event prep plans |
| **Teams** | $49/seat/mo, min 5 | Sales & leadership orgs | Pro per seat · manager dashboards & cohorts · company scenarios & playbooks (RAG) · SSO/SCIM · data residency |
| **Enterprise** | Custom | Large orgs, universities | Custom boards, API, dedicated region, SLAs |

**Pricing logic:** anchor against human coaching (one hour ≈ several months of Pro); free tier fully demonstrates the magic but limits frequency; Executive monetises the expensive parts (video avatars, vision) only for users who value them.

---

## 18. Investor pitch

**1. The moment.** Every career-defining moment (the pitch, the interview, the all-hands, the keynote) is a communication moment. Most people walk in under-rehearsed, because the only feedback that changes behaviour is *in the moment*, and that has only ever come from an expensive human coach.

**2. The problem.** Human coaching is costly, scarce and not there at 11pm the night before. Courses are passive. AI transcription tools give feedback after you've finished, as a chatbot report. Nobody practises with a live, expert audience.

**3. The product.** The Communication Boardroom: you speak, and eight AI coaches with distinct philosophies listen in real time. They interrupt intelligently, argue with each other, and a simulated audience reacts so you can *see* attention. Then a full replay, and a board that remembers you.

**4. Demo.** (Live: a weak pitch opening gets "That opening is weak. You've not created tension." within ten seconds; the speaker restarts with a story; audience attention climbs from 25 to 80; the replay shows exactly where.)

**5. Why now.** Frontier models can now hold distinct expert personas and reason about a transcript in seconds; streaming speech and voice tech makes sub-second loops feasible; on-device signal processing makes it private and cheap.

**6. Why us / the moat.**
- *Orchestration, not prompts:* a tested moderator decides who speaks and when. That's the difference between "intelligent" and "annoying", and it's hard to copy.
- *Memory compounding:* every session improves personalisation; switching costs grow with history.
- *Two-speed architecture:* live coaching runs on-device at near-zero marginal cost; LLM spend is targeted.

**7. Market (assumptions to validate).** Individuals who present, sell or interview professionally number in the tens of millions; corporate spend on communication, sales and leadership training is a large existing budget line. We start bottom-up with founders and sales reps, then expand into teams.

**8. Business model.** Freemium → Pro ($29) → Executive ($99) → Teams ($49/seat). Bottom-up adoption feeds team pilots.

**9. Traction plan.** MVP live → 1,000 weekly active rehearsers → 10 Teams pilots → retention and helpful-interruption metrics as the core proof points.

**10. Roadmap.** Realtime voices and avatars (V2), presence analytics, team scenarios, then a live meeting companion and API (V3).

**11. The ask.** A seed round to fund 18 months: realtime voice infrastructure, avatar and presence work, and go-to-market for Teams. *(Amount to be set with the founding team.)*

**12. Vision.** Everyone deserves a world-class coach in the room. We're building the room.
