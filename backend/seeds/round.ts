import type { round } from "../src/db/schema";

// Times are UTC (the Z suffix) so they are stored exactly as written.
export const roundSeed: (typeof round.$inferInsert)[] = [
  { roundId: 1, roundName: "Preliminary", roundNumber: 1, startTime: new Date("2026-03-14T09:00:00Z"), endTime: new Date("2026-03-14T12:00:00Z") },
  { roundId: 2, roundName: "Final", roundNumber: 2, startTime: new Date("2026-03-14T14:00:00Z"), endTime: new Date("2026-03-14T16:00:00Z") },
];
