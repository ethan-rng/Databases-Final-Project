import type { sponsor } from "../src/db/schema";

export const sponsorSeed: (typeof sponsor.$inferInsert)[] = [
  { sponsorId: 1, tierId: 1, companyName: "Northwind Analytics", contactEmail: "events@northwind.example.com", amount: "15000.00", signedDate: "2026-01-12" },
  { sponsorId: 2, tierId: 2, companyName: "Bluepeak Software", contactEmail: "partners@bluepeak.example.com", amount: "7500.00", signedDate: "2026-01-20" },
  { sponsorId: 3, tierId: 2, companyName: "Lakeshore Bank", contactEmail: "community@lakeshore.example.com", amount: "5000.00", signedDate: "2026-02-02" },
  { sponsorId: 4, tierId: 3, companyName: "Maple Cloud", contactEmail: null, amount: "1500.00", signedDate: null },
];
