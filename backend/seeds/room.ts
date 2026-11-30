import type { room } from "../src/db/schema";

export const roomSeed: (typeof room.$inferInsert)[] = [
  { roomId: 1, building: "Bahen Centre", roomNumber: "1180", capacity: 120 },
  { roomId: 2, building: "Bahen Centre", roomNumber: "2135", capacity: 40 },
  { roomId: 3, building: "Myhal Centre", roomNumber: "150", capacity: 200 },
];
