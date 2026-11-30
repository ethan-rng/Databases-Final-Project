import type { presentation } from "../src/db/schema";

// Round 1: every team presents. Round 2: top two teams.
export const presentationSeed: (typeof presentation.$inferInsert)[] = [
  { presentationId: 1, teamId: 1, roundId: 1, roomId: 1 },
  { presentationId: 2, teamId: 2, roundId: 1, roomId: 1 },
  { presentationId: 3, teamId: 3, roundId: 1, roomId: 2 },
  { presentationId: 4, teamId: 4, roundId: 1, roomId: 2 },
  { presentationId: 5, teamId: 1, roundId: 2, roomId: 3 },
  { presentationId: 6, teamId: 2, roundId: 2, roomId: 3 },
];
