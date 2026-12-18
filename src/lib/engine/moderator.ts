import type { CoachId, Intensity, LiveSnapshot } from "../types";
import { RULES, type CoachRule, type RuleContext } from "./rules";

/**
 * The Moderator is the multi-agent arbiter. Every coach proposes; the
 * moderator decides who (if anyone) speaks. This is what keeps the room
 * feeling intelligent rather than noisy:
 *
 *  • one voice at a time, with a global gap that depends on intensity
 *  • interruptions wait for a breath (a natural pause) unless critical
 *  • the same *issue* is never raised twice in a row by different coaches
 *  • praise is cheaper than criticism, so good moments get acknowledged
 *  • habits from long-term memory boost the priority of known weaknesses
 *  • everything below the interruption bar still reaches the earpiece
 */

const TOPIC: Record<string, string> = {
  "neg.hedging": "hedge", "exec.hedge": "hedge",
  "present.no-signpost": "structure", "exec.no-bluf": "structure", "story.explaining": "structure",
  "lead.no-ask": "ask", "sales.no-next": "ask",
  "int.no-evidence": "evidence", "story.no-stakes": "evidence",
  "char.great-pause": "pause", "neg.silence": "pause",
  "int.evidence": "evidence+", "exec.authority": "evidence+",
};
const topicOf = (r: CoachRule) => TOPIC[r.id] ?? r.id;

const GAP: Record<Intensity, number> = { gentle: 28, standard: 15, drill: 8 };
const MIN_SEVERITY: Record<Intensity, { fix: number; praise: number }> = {
  gentle: { fix: 3, praise: 2 },
  standard: { fix: 2, praise: 2 },
  drill: { fix: 1, praise: 1 },
};

export interface Proposal {
  rule: CoachRule;
  priority: number;
  interrupt: boolean;
}

export class Moderator {
  private lastFired = new Map<string, number>(); // rule id → sec
  private lastTopic = new Map<string, number>(); // topic → sec
  private lastRadio = new Map<string, number>();
  private lastInterruptSec = -999;
  private lastRadioSec = -999;
  private pendingSince = new Map<string, number>();
  readonly fired = new Map<string, number>(); // rule id → count

  constructor(
    private seated: CoachId[],
    private intensity: Intensity,
    private coachWeight: Partial<Record<CoachId, number>>,
    private ctx: RuleContext,
  ) {}

  setIntensity(i: Intensity) {
    this.intensity = i;
  }

  /** Evaluate every seated coach's rules and pick at most one interruption plus earpiece calls. */
  evaluate(s: LiveSnapshot): { interrupt: CoachRule | null; radio: CoachRule[] } {
    const now = s.elapsedSec;
    const candidates: Proposal[] = [];

    for (const rule of RULES) {
      if (!this.seated.includes(rule.coachId)) continue;
      if (rule.after && now < rule.after) continue;
      if (rule.once && this.fired.has(rule.id)) continue;
      const last = this.lastFired.get(rule.id);
      if (last !== undefined && now - last < rule.cooldownSec) continue;
      const lastT = this.lastTopic.get(topicOf(rule));
      if (lastT !== undefined && now - lastT < 45) continue;
      let ok = false;
      try {
        ok = rule.when(s, this.ctx);
      } catch {
        ok = false;
      }
      if (!ok) {
        this.pendingSince.delete(rule.id);
        continue;
      }
      if (!this.pendingSince.has(rule.id)) this.pendingSince.set(rule.id, now);

      const habit = this.ctx.habits[rule.id] ?? 0;
      const habitBoost = rule.polarity === "fix" ? Math.min(habit, 5) * 0.12 : 0;
      const weight = this.coachWeight[rule.coachId] ?? 1;
      const priority = rule.severity * (rule.boost ?? 1) * weight * (1 + habitBoost) * (rule.polarity === "praise" ? 0.9 : 1);
      candidates.push({ rule, priority, interrupt: false });
    }

    candidates.sort((a, b) => b.priority - a.priority);

    let interrupt: CoachRule | null = null;
    const min = MIN_SEVERITY[this.intensity];
    const gap = GAP[this.intensity];
    const waitingForBreath = new Set<string>();
    for (const c of candidates) {
      const r = c.rule;
      const bar = r.polarity === "fix" ? min.fix : min.praise;
      if (r.severity < bar) continue;
      const effectiveGap = r.polarity === "praise" ? gap * 0.7 : gap;
      if (now - this.lastInterruptSec < effectiveGap) continue;
      // Wait for a breath, unless it's critical and has waited 4s already.
      const waited = now - (this.pendingSince.get(r.id) ?? now);
      const atBreath = s.silenceMs > 350;
      if (!atBreath && !(r.severity === 3 && waited > 4)) {
        waitingForBreath.add(r.id);
        continue;
      }
      interrupt = r;
      break;
    }

    if (interrupt) {
      this.mark(interrupt, now);
      this.lastInterruptSec = now;
    }

    // Earpiece: one short call at most every 3s, each call at most every 20s.
    const radio: CoachRule[] = [];
    if (now - this.lastRadioSec >= 3) {
      for (const c of candidates) {
        if (c.rule === interrupt || waitingForBreath.has(c.rule.id)) continue;
        const lr = this.lastRadio.get(c.rule.radio);
        if (lr !== undefined && now - lr < 20) continue;
        radio.push(c.rule);
        this.lastRadio.set(c.rule.radio, now);
        this.lastRadioSec = now;
        // A radio call consumes the rule so it does not also interrupt a moment later.
        this.mark(c.rule, now);
        break;
      }
    }
    return { interrupt, radio };
  }

  private mark(r: CoachRule, now: number) {
    this.lastFired.set(r.id, now);
    this.lastTopic.set(topicOf(r), now);
    this.fired.set(r.id, (this.fired.get(r.id) ?? 0) + 1);
    this.pendingSince.delete(r.id);
  }
}
