"use client";
import { useEffect, useState } from "react";

/** Whether the server has a Claude key configured (coaches can think live). */
export function useLlmStatus() {
  const [s, set] = useState<{ llm: boolean; model: string | null; loaded: boolean }>({ llm: false, model: null, loaded: false });
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((j) => set({ llm: !!j.llm, model: j.model, loaded: true }))
      .catch(() => set({ llm: false, model: null, loaded: true }));
  }, []);
  return s;
}
