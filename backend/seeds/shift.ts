import type { shift } from "../src/db/schema";

export const shiftSeed: (typeof shift.$inferInsert)[] = [
  { shiftId: 1, organizerId: 9, roomId: 1, shiftRole: "Room Monitor", startTime: new Date("2026-03-14T08:30:00Z"), endTime: new Date("2026-03-14T12:00:00Z") },
  { shiftId: 2, organizerId: 10, roomId: 2, shiftRole: "Timekeeper", startTime: new Date("2026-03-14T08:30:00Z"), endTime: new Date("2026-03-14T12:00:00Z") },
  { shiftId: 3, organizerId: 11, roomId: 3, shiftRole: "Sponsor Host", startTime: new Date("2026-03-14T13:00:00Z"), endTime: new Date("2026-03-14T17:00:00Z") },
  { shiftId: 4, organizerId: 9, roomId: 3, shiftRole: "Room Monitor", startTime: new Date("2026-03-14T13:30:00Z"), endTime: new Date("2026-03-14T16:30:00Z") },
];
