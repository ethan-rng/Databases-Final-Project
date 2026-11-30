import type { team } from "../src/db/schema";

export const teamSeed: (typeof team.$inferInsert)[] = [
  { teamId: 1, teamName: "Null Pointers" },
  { teamId: 2, teamName: "Query Crew" },
  { teamId: 3, teamName: "Index Out of Bounds" },
  { teamId: 4, teamName: "Foreign Keys" },
];
