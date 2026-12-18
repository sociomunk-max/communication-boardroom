"use client";
import { motion } from "framer-motion";
import { COACHES } from "@/lib/coaches";
import type { CoachId } from "@/lib/types";
import { Avatar } from "./Avatar";

/**
 * The 3D boardroom: a perspective-tilted table with the seated coaches on an
 * ellipse around the far side, and the speaker's seat (you) at the near end.
 */
export function BoardTable({
  seated,
  speaking,
  moods,
  centre,
  you,
}: {
  seated: CoachId[];
  speaking: CoachId | null;
  moods: Partial<Record<CoachId, "fix" | "praise" | null>>;
  centre?: React.ReactNode;
  you?: React.ReactNode;
}) {
  const n = seated.length;
  return (
    <div className="room relative mx-auto h-full w-full">
      {/* table */}
      <div className="absolute left-1/2 top-[30%] h-[62%] w-[86%] -translate-x-1/2">
        <div className="table-surface relative h-full w-full rounded-[50%]">
          <div className="table-grid absolute inset-0 rounded-[50%]" />
          <div className="absolute inset-[18%] rounded-[50%] border border-white/[0.06]" />
        </div>
      </div>
      {centre && <div className="pointer-events-none absolute left-1/2 top-[52%] w-[46%] -translate-x-1/2 -translate-y-1/2">{centre}</div>}

      {/* coaches on an arc */}
      {seated.map((id, i) => {
        const a = Math.PI + ((i + 0.5) / n) * Math.PI; // left → right across the far side
        const x = 50 + Math.cos(a) * 44;
        const y = 42 + Math.sin(a) * 30;
        const depth = (Math.sin(a) + 1) / 2; // 0 = far, 1 = near
        const size = 56 + (1 - depth) * -4 + depth * 14;
        const isSpeaking = speaking === id;
        return (
          <motion.div
            key={id}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
            style={{ left: `${x}%`, top: `${y}%`, zIndex: isSpeaking ? 30 : 10 }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: speaking && !isSpeaking ? 0.55 : 1, y: 0, scale: isSpeaking ? 1.12 : 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 20, delay: i * 0.05 }}
          >
            <Avatar id={id} size={size} speaking={isSpeaking} mood={moods[id]} />
            <div className="mt-4 text-center">
              <div className="text-[12px] font-medium leading-tight">{COACHES[id].name.split(" ")[0]}</div>
              <div className="text-[10px] leading-tight text-faint">{COACHES[id].title.replace(" Coach", "")}</div>
            </div>
          </motion.div>
        );
      })}

      {you && <div className="absolute bottom-[2%] left-1/2 -translate-x-1/2">{you}</div>}
    </div>
  );
}
