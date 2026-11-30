import type { school } from "../src/db/schema";

export const schoolSeed: (typeof school.$inferInsert)[] = [
  { schoolId: 1, name: "University of Toronto", city: "Toronto" },
  { schoolId: 2, name: "University of Waterloo", city: "Waterloo" },
  { schoolId: 3, name: "McMaster University", city: "Hamilton" },
];
