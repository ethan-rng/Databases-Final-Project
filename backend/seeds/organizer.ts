import type { organizer } from "../src/db/schema";

export const organizerSeed: (typeof organizer.$inferInsert)[] = [
  { accountId: 9, departmentId: 1, position: "Logistics Lead" },
  { accountId: 10, departmentId: 2, position: "Judging Coordinator" },
  { accountId: 11, departmentId: 3, position: "Sponsorship Director" },
];
