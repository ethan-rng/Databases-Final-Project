import type { sponsorTier } from "../src/db/schema";

export const sponsorTierSeed: (typeof sponsorTier.$inferInsert)[] = [
  { tierId: 1, tierName: "Gold", minAmount: "10000.00", boothIncluded: true, judgeSeats: 2 },
  { tierId: 2, tierName: "Silver", minAmount: "5000.00", boothIncluded: true, judgeSeats: 1 },
  { tierId: 3, tierName: "Bronze", minAmount: "1000.00", boothIncluded: false, judgeSeats: 0 },
];
