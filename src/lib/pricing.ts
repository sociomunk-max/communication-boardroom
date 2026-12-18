export interface Plan {
  id: string;
  name: string;
  price: string;
  per: string;
  blurb: string;
  features: string[];
  cta: string;
  highlight?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: "free", name: "Starter", price: "$0", per: "forever",
    blurb: "Feel the room before you commit.",
    features: ["3 live sessions a week", "3 coaches at the table", "On-device real-time coaching", "Session replay & 12 metrics"],
    cta: "Start free",
  },
  {
    id: "pro", name: "Pro", price: "$29", per: "/ month", highlight: true,
    blurb: "For people who present, pitch or lead every week.",
    features: ["Unlimited sessions", "All 8 coaches + all 12 modes", "Claude-powered coach agents", "Debate mode", "Long-term memory & trends", "Written debriefs and drills"],
    cta: "Go Pro",
  },
  {
    id: "exec", name: "Executive", price: "$99", per: "/ month",
    blurb: "Board-level preparation for high-stakes moments.",
    features: ["Everything in Pro", "Lifelike voice & video coach avatars", "Camera body-language analytics", "Custom audience personas (your board, your buyer)", "Event prep plans with deadlines"],
    cta: "Upgrade",
  },
  {
    id: "teams", name: "Teams", price: "$49", per: "/ seat / month",
    blurb: "Raise the bar for a whole sales or leadership org.",
    features: ["Everything in Pro, per seat", "Manager dashboards & cohorts", "Company-specific scenarios & playbooks (RAG)", "SSO, SCIM, data residency", "Min. 5 seats · Enterprise on request"],
    cta: "Talk to us",
  },
];
