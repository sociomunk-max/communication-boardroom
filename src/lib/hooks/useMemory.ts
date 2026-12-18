"use client";
import { useEffect, useState } from "react";
import { deriveInsights, memory, type Insights } from "../memory";
import type { SessionRecord } from "../types";

export function useSessions() {
  const [sessions, setSessions] = useState<SessionRecord[] | null>(null);
  useEffect(() => {
    setSessions(memory.list());
  }, []);
  const refresh = () => setSessions(memory.list());
  return { sessions, refresh };
}

export function useInsights(): Insights | null {
  const { sessions } = useSessions();
  return sessions ? deriveInsights(sessions) : null;
}
