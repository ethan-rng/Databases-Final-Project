/**
 * Bulk seed data, generated deterministically (seeded PRNG) so every run
 * produces exactly the same rows. These rows are appended after the
 * hand-written rows in seeds/<table>.ts; IDs continue where those end.
 *
 * Tune the sizes in COUNTS to grow or shrink the dataset.
 */
import type * as s from "../src/db/schema";
import { departmentSeed } from "./department";
import { judgeSeed } from "./judge";
import { judgeAssignmentSeed } from "./judge-assignment";
import { penaltySeed } from "./penalty";
import { presentationSeed } from "./presentation";
import { prizeSeed } from "./prize";
import { roomSeed } from "./room";
import { roundSeed } from "./round";
import { schoolSeed } from "./school";
import { shiftSeed } from "./shift";
import { sponsorSeed } from "./sponsor";
import { sponsorTierSeed } from "./sponsor-tier";
import { teamSeed } from "./team";
import { userAccountSeed } from "./user-account";

const COUNTS = {
  schools: 30, // totals, including hand-written rows
  teams: 300,
  departments: 8,
  organizers: 60, // generated organizers
  sponsors: 60,
  judges: 150, // generated judges
  prizes: 60,
  rooms: 40,
  shifts: 500,
  finalists: 40, // teams presenting in round 2
  judgesPerPrelim: 4,
  judgesPerFinal: 5,
};

// ---------------------------------------------------------------------------
// Deterministic random helpers
// ---------------------------------------------------------------------------

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20260314);
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
const chance = (p: number) => rand() < p;
const shuffle = <T>(xs: T[]): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
const money = (n: number) => n.toFixed(2);
const nextId = <T>(rows: T[], key: keyof T) => Math.max(0, ...rows.map((r) => Number(r[key]))) + 1;
const utc = (day: string, minutes: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + minutes * 60_000);
const EVENT_DAY = "2026-03-14";

// ---------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------

const FIRST = [
  "Aaliyah", "Adam", "Aiden", "Alex", "Amara", "Amir", "Ana", "Andre", "Arjun", "Ava", "Ben", "Bianca",
  "Caleb", "Camila", "Chloe", "Daniel", "Diego", "Dina", "Eli", "Emma", "Ethan", "Fatima", "Felix",
  "Gabriel", "Grace", "Hassan", "Ines", "Isaac", "Isla", "Jae", "Jasmine", "Javier", "Kai", "Kara",
  "Leah", "Leo", "Lucas", "Maya", "Mei", "Mia", "Mohammed", "Nathan", "Nia", "Noah", "Olivia", "Omar",
  "Owen", "Quinn", "Rahul", "Riley", "Rohan", "Sam", "Sara", "Sebastian", "Simone", "Tariq", "Tessa",
  "Uma", "Victor", "Wei", "Yara", "Yusuf", "Zara", "Zoe",
];
const LAST = [
  "Ali", "Anderson", "Baker", "Bose", "Campbell", "Castro", "Choi", "Clarke", "Cohen", "Das", "Diaz",
  "Dubois", "Evans", "Ferreira", "Fraser", "Gill", "Gomez", "Gupta", "Hall", "Han", "Hughes", "Ibrahim",
  "Ito", "Jensen", "Johnson", "Kaur", "Khan", "Kowalski", "Lam", "Lee", "Li", "MacDonald", "Martin",
  "Mehta", "Murphy", "Nakamura", "Novak", "Obi", "Park", "Rossi", "Roy", "Santos", "Schmidt", "Shah",
  "Silva", "Smith", "Tan", "Taylor", "Thompson", "Tremblay", "Wang", "Williams", "Wong", "Wu", "Yilmaz",
  "Young", "Zhang",
];
const SCHOOLS: [string, string][] = [
  ["Toronto Metropolitan University", "Toronto"], ["York University", "Toronto"],
  ["Queen's University", "Kingston"], ["Western University", "London"], ["University of Ottawa", "Ottawa"],
  ["Carleton University", "Ottawa"], ["University of Guelph", "Guelph"], ["Wilfrid Laurier University", "Waterloo"],
  ["Brock University", "St. Catharines"], ["Ontario Tech University", "Oshawa"], ["Trent University", "Peterborough"],
  ["Lakehead University", "Thunder Bay"], ["Laurentian University", "Sudbury"], ["University of Windsor", "Windsor"],
  ["McGill University", "Montreal"], ["Concordia University", "Montreal"], ["Université de Montréal", "Montreal"],
  ["University of British Columbia", "Vancouver"], ["Simon Fraser University", "Burnaby"],
  ["University of Alberta", "Edmonton"], ["University of Calgary", "Calgary"], ["University of Manitoba", "Winnipeg"],
  ["University of Saskatchewan", "Saskatoon"], ["Dalhousie University", "Halifax"],
  ["Memorial University", "St. John's"], ["University of Victoria", "Victoria"], ["Seneca Polytechnic", "Toronto"],
  ["Humber Polytechnic", "Toronto"], ["Sheridan College", "Oakville"], ["George Brown College", "Toronto"],
];
const PROGRAMS = [
  "Computer Science", "Software Engineering", "Computer Engineering", "Data Science", "Statistics",
  "Mathematics", "Electrical Engineering", "Commerce", "Information Systems", "Engineering Science",
  "Cognitive Science", "Economics", "Physics", "Design",
];
const ADJ = [
  "Agile", "Async", "Atomic", "Binary", "Blazing", "Byte", "Cached", "Clever", "Cloud", "Cosmic", "Crimson",
  "Curious", "Daring", "Deep", "Digital", "Dynamic", "Electric", "Fuzzy", "Golden", "Hidden", "Infinite",
  "Lambda", "Lazy", "Lucky", "Midnight", "Mighty", "Neon", "Nimble", "Pixel", "Quantum", "Quick", "Recursive",
  "Rogue", "Silent", "Sparse", "Static", "Stellar", "Swift", "Turbo", "Vector",
];
const NOUN = [
  "Algorithms", "Badgers", "Bits", "Bugs", "Builders", "Coders", "Comets", "Compilers", "Cursors", "Daemons",
  "Debuggers", "Engineers", "Falcons", "Forks", "Hackers", "Heaps", "Joins", "Kernels", "Lemurs", "Loops",
  "Monads", "Nodes", "Owls", "Packets", "Pandas", "Parsers", "Penguins", "Pipelines", "Queries", "Rockets",
  "Schemas", "Sockets", "Squirrels", "Stacks", "Threads", "Tigers", "Tuples", "Vectors", "Wizards", "Wolves",
];
const DEPARTMENTS: [string, string][] = [
  ["Marketing", "Outreach, social media and promotional material."],
  ["Hacker Experience", "Workshops, mentorship and participant support."],
  ["Finance", "Budgeting, reimbursements and sponsor invoicing."],
  ["Technology", "Website, registration system and event infrastructure."],
  ["Food & Hospitality", "Catering, dietary needs and volunteer meals."],
  ["Design", "Branding, signage and swag."],
];
const POSITIONS = ["Coordinator", "Volunteer", "Lead", "Associate", "Director", "Assistant"];
const TIERS: { tierName: string; minAmount: number; boothIncluded: boolean; judgeSeats: number }[] = [
  { tierName: "Platinum", minAmount: 25000, boothIncluded: true, judgeSeats: 4 },
  { tierName: "Community", minAmount: 250, boothIncluded: false, judgeSeats: 0 },
];
const CO_A = [
  "Aurora", "Beacon", "Cedar", "Copper", "Evergreen", "Granite", "Harbor", "Horizon", "Ironwood", "Juniper",
  "Keystone", "Lumen", "Meridian", "Nimbus", "Orchid", "Pinnacle", "Quarry", "Redwood", "Summit", "Tidal",
  "Union", "Vantage", "Willow", "Zenith",
];
const CO_B = [
  "Analytics", "Bank", "Capital", "Cloud", "Data", "Dynamics", "Energy", "Health", "Insurance", "Labs",
  "Logistics", "Media", "Networks", "Robotics", "Security", "Software", "Systems", "Telecom",
];
const JOB_TITLES = [
  "Software Engineer", "Senior Software Engineer", "Staff Engineer", "Data Scientist", "Product Manager",
  "Engineering Manager", "Solutions Architect", "CTO", "Director of Engineering", "Machine Learning Engineer",
  "UX Researcher", "Database Administrator", "Assistant Professor", "Associate Professor", "Founder",
];
const PRIZE_NAMES = [
  "Best Use of Data", "Best Beginner Hack", "Most Creative Hack", "Best UI/UX", "Best Social Impact",
  "Best Hardware Hack", "Best Use of AI", "Best Fintech Hack", "Best Health Hack", "Best Sustainability Hack",
  "Best Database Design", "Best Security Hack", "Best Accessibility Hack", "Best Open Source Project",
  "Best Pitch", "Best Mobile App", "Best Game", "People's Choice",
];
const BUILDINGS = ["Bahen Centre", "Myhal Centre", "Sandford Fleming", "Galbraith Building", "Robarts Library", "Sidney Smith Hall"];
const SHIFT_ROLES = ["Room Monitor", "Timekeeper", "Sponsor Host", "Check-in Desk", "Tech Support", "Runner", "Photographer", "Mentor Desk"];
const COMMENTS = [
  "Clear problem framing.", "Demo was a bit rushed.", "Excellent schema design.", "Good idea, weak validation.",
  "Ran over time.", "Very polished UI.", "Impressive technical depth.", "Needs a clearer business case.",
  "Great teamwork on stage.", "Strong use of the sponsor API.", "Slides were hard to read.",
  "Creative approach to a common problem.", "Would like to see more testing.", "Well-scoped for a weekend.",
  "Answered questions confidently.", "Data model could be normalized further.",
];
const PENALTY_REASONS: [string, number][] = [
  ["Exceeded time limit", 5], ["Late slide submission", 3], ["Missing team member at presentation", 2],
  ["Code committed after deadline", 10], ["Did not submit demo video", 4], ["Unapproved third-party asset", 8],
];

// ---------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------

const HASH = "$2b$10$seedseedseedseedseedseOq8mR0yq3Vt1Hk2QmT5x9cJ7bN4aW6e";

const usedUsernames = new Set(userAccountSeed.map((u) => u.username));
const usedEmails = new Set(userAccountSeed.map((u) => u.email));
let accountId = nextId(userAccountSeed, "accountId");

export const genUserAccount: (typeof s.userAccount.$inferInsert)[] = [];
function newAccount(): number {
  const firstName = pick(FIRST);
  const lastName = pick(LAST);
  const base = `${firstName[0]}${lastName}`.toLowerCase().replace(/[^a-z]/g, "");
  let username = base;
  for (let n = 2; usedUsernames.has(username); n++) username = `${base}${n}`;
  usedUsernames.add(username);
  let email = `${firstName}.${lastName}`.toLowerCase().replace(/[^a-z.]/g, "") + "@example.com";
  for (let n = 2; usedEmails.has(email); n++) email = email.replace(/\d*@/, `${n}@`);
  usedEmails.add(email);
  const createdAt = utc("2026-01-05", int(0, 60 * 24 * 60));
  genUserAccount.push({
    accountId,
    username,
    email,
    passwordHash: HASH,
    firstName,
    lastName,
    phone: chance(0.6) ? `${pick(["416", "647", "905", "519", "613"])}-555-${String(int(0, 9999)).padStart(4, "0")}` : null,
    createdAt,
    lastLogin: chance(0.8) ? new Date(createdAt.getTime() + int(1, 60 * 24 * 20) * 60_000) : null,
  });
  return accountId++;
}

// Schools
export const genSchool: (typeof s.school.$inferInsert)[] = [];
for (let id = nextId(schoolSeed, "schoolId"), i = 0; id <= COUNTS.schools; id++, i++) {
  const [name, city] = SCHOOLS[i % SCHOOLS.length]!;
  genSchool.push({ schoolId: id, name, city });
}
const schoolIds = [...schoolSeed, ...genSchool].map((x) => x.schoolId!);

// Teams
const usedTeamNames = new Set(teamSeed.map((t) => t.teamName));
export const genTeam: (typeof s.team.$inferInsert)[] = [];
for (let id = nextId(teamSeed, "teamId"); id <= COUNTS.teams; id++) {
  let name = `${pick(ADJ)} ${pick(NOUN)}`;
  for (let n = 2; usedTeamNames.has(name); n++) name = name.replace(/ \d+$/, "") + ` ${n}`;
  usedTeamNames.add(name);
  genTeam.push({ teamId: id, teamName: name });
}

// Competitors: 3-4 per generated team, all from the same school.
export const genCompetitor: (typeof s.competitor.$inferInsert)[] = [];
for (const t of genTeam) {
  const schoolId = pick(schoolIds);
  for (let k = int(3, 4); k > 0; k--) {
    genCompetitor.push({
      accountId: newAccount(),
      schoolId: chance(0.85) ? schoolId : pick(schoolIds),
      teamId: t.teamId!,
      program: pick(PROGRAMS),
      yearOfStudy: int(1, 5),
    });
  }
}

// Departments and organizers
export const genDepartment: (typeof s.department.$inferInsert)[] = [];
for (let id = nextId(departmentSeed, "departmentId"), i = 0; id <= COUNTS.departments; id++, i++) {
  const [departmentName, description] = DEPARTMENTS[i]!;
  genDepartment.push({ departmentId: id, departmentName, description });
}
const allDepartments = [...departmentSeed, ...genDepartment];

export const genOrganizer: (typeof s.organizer.$inferInsert)[] = [];
for (let i = 0; i < COUNTS.organizers; i++) {
  const d = pick(allDepartments);
  genOrganizer.push({
    accountId: newAccount(),
    departmentId: d.departmentId!,
    position: `${d.departmentName} ${pick(POSITIONS)}`,
  });
}

// Sponsor tiers and sponsors (amount always meets the tier minimum)
export const genSponsorTier: (typeof s.sponsorTier.$inferInsert)[] = TIERS.map((t, i) => ({
  tierId: nextId(sponsorTierSeed, "tierId") + i,
  tierName: t.tierName,
  minAmount: money(t.minAmount),
  boothIncluded: t.boothIncluded,
  judgeSeats: t.judgeSeats,
}));
const allTiers = [...sponsorTierSeed, ...genSponsorTier];

const usedCompanies = new Set(sponsorSeed.map((x) => x.companyName));
export const genSponsor: (typeof s.sponsor.$inferInsert)[] = [];
for (let id = nextId(sponsorSeed, "sponsorId"); id <= COUNTS.sponsors; id++) {
  let companyName = `${pick(CO_A)} ${pick(CO_B)}`;
  for (let n = 2; usedCompanies.has(companyName); n++) companyName = `${pick(CO_A)} ${pick(CO_B)}`;
  usedCompanies.add(companyName);
  const tier = pick(allTiers);
  const min = Number(tier.minAmount);
  const slug = companyName.toLowerCase().replace(/[^a-z]+/g, "");
  genSponsor.push({
    sponsorId: id,
    tierId: tier.tierId!,
    companyName,
    contactEmail: chance(0.9) ? `${pick(["events", "partners", "community", "university"])}@${slug}.example.com` : null,
    amount: money(min + int(0, 20) * Math.max(250, Math.round(min / 10))),
    signedDate: chance(0.9) ? utc("2025-10-01", int(0, 160) * 24 * 60).toISOString().slice(0, 10) : null,
  });
}
const sponsorIds = [...sponsorSeed, ...genSponsor].map((x) => x.sponsorId!);

// Judges (about 20% independent)
export const genJudge: (typeof s.judge.$inferInsert)[] = [];
for (let i = 0; i < COUNTS.judges; i++) {
  genJudge.push({
    accountId: newAccount(),
    sponsorId: chance(0.2) ? null : pick(sponsorIds),
    jobTitle: pick(JOB_TITLES),
  });
}

// Rooms
export const genRoom: (typeof s.room.$inferInsert)[] = [];
const usedRooms = new Set(roomSeed.map((r) => `${r.building}|${r.roomNumber}`));
for (let id = nextId(roomSeed, "roomId"); id <= COUNTS.rooms; id++) {
  let building: string, roomNumber: string;
  do {
    building = pick(BUILDINGS);
    roomNumber = String(int(1, 4) * 1000 + int(1, 199));
  } while (usedRooms.has(`${building}|${roomNumber}`));
  usedRooms.add(`${building}|${roomNumber}`);
  genRoom.push({ roomId: id, building, roomNumber, capacity: pick([30, 40, 60, 80, 120, 200]) });
}
const roomIds = [...roomSeed, ...genRoom].map((r) => r.roomId!);

// Shifts on event day, 07:00-19:00, 1-5 hours long
const organizerIds = genOrganizer.map((o) => o.accountId!);
export const genShift: (typeof s.shift.$inferInsert)[] = [];
for (let id = nextId(shiftSeed, "shiftId"); id <= COUNTS.shifts; id++) {
  const start = int(7 * 2, 17 * 2) * 30; // half-hour slots
  const length = int(2, 10) * 30;
  genShift.push({
    shiftId: id,
    organizerId: pick(organizerIds),
    roomId: pick(roomIds),
    shiftRole: pick(SHIFT_ROLES),
    startTime: utc(EVENT_DAY, start),
    endTime: utc(EVENT_DAY, Math.min(start + length, 20 * 60)),
  });
}

// Presentations: every generated team in round 1; some go to round 2.
const [prelim, final] = roundSeed;
const roundWindow = (r: typeof prelim) => [r!.startTime!.getTime(), r!.endTime!.getTime()] as const;
export const genPresentation: (typeof s.presentation.$inferInsert)[] = [];
let presentationId = nextId(presentationSeed, "presentationId");
for (const t of genTeam) {
  genPresentation.push({ presentationId: presentationId++, teamId: t.teamId!, roundId: prelim!.roundId!, roomId: pick(roomIds) });
}
const alreadyInFinal = new Set(presentationSeed.filter((p) => p.roundId === final!.roundId).map((p) => p.teamId));
const finalists = shuffle(genTeam.map((t) => t.teamId!)).slice(0, COUNTS.finalists - alreadyInFinal.size);
const finalRooms = shuffle(roomIds).slice(0, 4);
for (const teamId of finalists) {
  genPresentation.push({ presentationId: presentationId++, teamId, roundId: final!.roundId!, roomId: pick(finalRooms) });
}

// Judge assignments: distinct judges per presentation, scored inside the round window.
const judgeIds = [...judgeSeed, ...genJudge].map((j) => j.accountId!);
export const genJudgeAssignment: (typeof s.judgeAssignment.$inferInsert)[] = [];
let assignmentId = nextId(judgeAssignmentSeed, "assignmentId");
for (const p of genPresentation) {
  const isFinal = p.roundId === final!.roundId;
  const [from, to] = roundWindow(isFinal ? final : prelim);
  const quality = int(55, 92); // team's "true" quality, judges score around it
  for (const judgeId of shuffle(judgeIds).slice(0, isFinal ? COUNTS.judgesPerFinal : COUNTS.judgesPerPrelim)) {
    const pending = chance(0.03);
    genJudgeAssignment.push({
      assignmentId: assignmentId++,
      judgeId,
      presentationId: p.presentationId!,
      score: pending ? null : Math.max(0, Math.min(100, quality + int(-10, 10))),
      comment: pending || chance(0.4) ? null : pick(COMMENTS),
      submittedAt: pending ? null : new Date(from + rand() * (to - from)),
    });
  }
}

// Penalties on roughly 15% of generated presentations
export const genPenalty: (typeof s.penalty.$inferInsert)[] = [];
let penaltyId = nextId(penaltySeed, "penaltyId");
for (const p of genPresentation) {
  if (!chance(0.15)) continue;
  const [reason, points] = pick(PENALTY_REASONS);
  genPenalty.push({ penaltyId: penaltyId++, presentationId: p.presentationId!, reason, pointsDeducted: points });
}

// Prizes: most awarded to a finalist, a few still unawarded.
const finalTeamIds = [...alreadyInFinal, ...finalists] as number[];
export const genPrize: (typeof s.prize.$inferInsert)[] = [];
for (let id = nextId(prizeSeed, "prizeId"); id <= COUNTS.prizes; id++) {
  genPrize.push({
    prizeId: id,
    sponsorId: pick(sponsorIds),
    winningTeamId: chance(0.85) ? pick(finalTeamIds) : null,
    prizeName: pick(PRIZE_NAMES),
    placement: chance(0.5) ? int(1, 3) : null,
    cashValue: money(int(1, 40) * 125),
  });
}
