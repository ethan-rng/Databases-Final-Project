import type { department } from "../src/db/schema";

export const departmentSeed: (typeof department.$inferInsert)[] = [
  { departmentId: 1, departmentName: "Logistics", description: "Rooms, schedules and day-of operations." },
  { departmentId: 2, departmentName: "Judging Operations", description: "Judge onboarding, assignments and scoring." },
  { departmentId: 3, departmentName: "Sponsorship", description: "Sponsor relations and prize fulfillment." },
];
