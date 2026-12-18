# The Communication Boardroom: Roadmap

Deliverables 11–14: development roadmap, MVP, Version 2, future features.

---

## 11. Development roadmap

```
2027   Q1                    Q2                      Q3                      Q4
       ├─ MVP (shipped) ─────┤
       │  Accounts, cloud memory, billing ─┤
                             ├─ V2: realtime voice + presence ─────────────┤
                                                     ├─ Teams & enterprise ───────────────┤
                                                                             ├─ V3: platform ─▶
```

| Milestone | Theme | Headline outcome |
|---|---|---|
| **M0 MVP** (this repo) | Prove the magic | A browser session where coaches interrupt intelligently, the audience reacts, and the replay teaches. |
| **M1 Launch** | Keep users | Accounts, cross-device memory, Pro subscription, share cards. |
| **M2 V2** | Feel human | Realtime voices, lip-synced 3D avatars, eye contact and smile tracking. |
| **M3 Teams** | Sell to companies | Scenarios from company playbooks, manager dashboards, SSO. |
| **M4 Platform** | Everywhere you speak | Live meeting companion, mobile, API. |

---

## 12. MVP (shipped in this repository)

**Goal:** prove that real-time, multi-coach, interrupting feedback is valuable and not annoying.

| Capability | Status | Where |
|---|---|---|
| Premium dark boardroom with 3D-perspective table and live avatars | ✅ | `components/boardroom/*` |
| 8 coaches with distinct personas, frameworks and voices | ✅ | `lib/coaches.ts`, `lib/engine/rules.ts` |
| Live Coach Mode: mic → speech + pitch + energy + pauses → interruptions | ✅ | `lib/media.ts`, `lib/engine/*` |
| Moderator etiquette (gap, breath, topic de-dupe, intensity, habits) | ✅ | `lib/engine/moderator.ts` |
| F1 earpiece radio calls | ✅ | `Earpiece.tsx` |
| AI audience (8 personas, attention + 6 reactions) | ✅ | `lib/audience.ts` |
| Debate Mode with moderator summary | ✅ on-device · ✅ multi-agent Claude | `lib/engine/debate.ts`, `/api/debate` |
| Claude-written in-character interruptions | ✅ (with API key) | `/api/coach` |
| Post-session replay: timeline, attention chart, 12 metrics, playback, transcript | ✅ | `app/replay/[id]` |
| Coach debriefs | ✅ on-device · ✅ Claude agents | `/api/debrief` |
| Long-term memory: mistakes, improvements, techniques, trends, habits feeding the moderator | ✅ (browser storage) | `lib/memory.ts`, `app/progress` |
| 12 coaching modes | ✅ | `lib/modes.ts` |
| Camera presence (fidgeting / stillness) | ✅ basic | `CameraMotion` |
| Demo speaker (works with no mic) | ✅ | `lib/demo.ts` |
| Landing page + pricing | ✅ | `app/page.tsx` |

**Known MVP limits (deliberate):** browser speech recognition varies by browser and often drops "um"; browser TTS voices are robotic; memory is per-browser; no auth or payments; body language is motion-only (no gaze/smile yet).

**MVP success metrics:** demo → real session ≥ 25 %; first session ≥ 2 minutes; "this interruption was helpful" ≥ 70 %; D7 return ≥ 30 %.

---

## 13. Version 2

**Theme: it feels like real people in a real room.**

1. **Realtime voice stack**: WebRTC + agent worker; streaming STT that keeps disfluencies; designed voices per coach with streaming TTS; barge-in (a coach stops if you keep talking); spatial audio so each coach's voice comes from their seat.
2. **Avatars**: React Three Fiber boardroom with lighting, depth of field and lip-synced busts driven by TTS visemes; coaches glance at whoever is speaking.
3. **Presence analytics**: on-device MediaPipe for eye contact (% of time looking at camera/audience), smile and warmth, head nods, gesture range, posture; "you smiled while saying something serious" becomes a real rule.
4. **Accounts + cloud memory**: Postgres, cross-device history, per-coach memories with retrieval ("Last Tuesday you nailed the opening story about your mother. Use it again.").
5. **Goals & prep plans**: "Keynote on 12 March" → a schedule of sessions and drills targeting your weakest metrics.
6. **Interruption feedback loop**: thumbs on every interruption; the moderator tunes thresholds per user.
7. **Audience Q&A**: audience personas ask follow-up questions when you finish (investor asks about CAC; journalist asks the hard one).
8. **Shareable replays**: 30-second highlight clip with score card.
9. **Mobile web + iOS** for practice on the go.

---

## 14. Future features (V3+)

| Feature | Description |
|---|---|
| **Live meeting companion** | A silent earpiece during real Zoom/Meet calls: only radio calls, never interruptions. Consent-first. |
| **Custom boards** | Build your own coach from a framework (e.g. your company's sales methodology) or a licensed expert's voice and philosophy. |
| **Your real audience** | Upload a board deck, the investor's thesis, the buyer's LinkedIn: audience personas are generated from them. |
| **"Hear it better"** | With consent, the user's own cloned voice delivers the improved version of their pitch. |
| **Multiplayer rooms** | Rehearse a team pitch together; coaches address each speaker. |
| **Language & culture packs** | Coaching in Spanish, Hindi, Japanese…, including culture-specific norms for directness and formality. |
| **VR / Vision Pro** | Stand in front of a full auditorium; gaze tracking for eye contact. |
| **Certification** | Benchmarked scores for interview and sales readiness, used by bootcamps and hiring partners. |
| **Developer API** | The engine + coaches as an API for LMS, sales-enablement and HR platforms. |
| **Therapeutic & accessibility modes** | Gentle modes for speech anxiety and stammering, designed with clinicians. |
