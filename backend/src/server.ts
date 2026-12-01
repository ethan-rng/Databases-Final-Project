/**
 * JSON API over the MySQL database, used by the frontend.
 * Run with: npm run api   (listens on http://localhost:3001)
 *
 * Every endpoint is a plain, parameterized SQL query against the schema in
 * src/db/schema.ts, so the queries double as documentation of the data model.
 * Built on node:http (no framework) to keep dependencies at zero.
 */
import { readdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import mysql from "mysql2/promise";
import { env } from "./env";

const PORT = Number(process.env.API_PORT ?? 3001);

const pool = mysql.createPool({
  uri: env.DATABASE_URL,
  connectionLimit: 10,
  timezone: "Z",
  decimalNumbers: true, // DECIMAL / SUM / AVG come back as numbers, not strings
  multipleStatements: false,
});
pool.pool.on("connection", (conn) => {
  conn.query("SET time_zone = '+00:00'");
});

type Row = Record<string, unknown>;
const q = async <T = Row>(sql: string, params: unknown[] = []) => (await pool.query(sql, params))[0] as T[];
const one = async <T = Row>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0] ?? null;

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
const intParam = (v: string | null | undefined, name: string) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(400, `${name} must be a positive integer`);
  return n;
};
const like = (s: string | null) => (s ? `%${s}%` : null);

// Shared SQL fragments ------------------------------------------------------

/** Penalty points per presentation (pre-aggregated so joins don't fan out). */
const PENALTY_SUMS = `(SELECT presentation_id, SUM(points_deducted) AS points FROM penalty GROUP BY presentation_id)`;

/** One row per presentation with its scores and penalties. */
const PRESENTATION_ROWS = `
  SELECT p.presentation_id, t.team_id, t.team_name,
         r.round_id, r.round_name, r.round_number,
         rm.room_id, CONCAT(rm.building, ' ', rm.room_number) AS room,
         COUNT(ja.assignment_id)                            AS judges,
         COUNT(ja.score)                                    AS scored,
         ROUND(AVG(ja.score), 1)                            AS avg_score,
         COALESCE(pen.points, 0)                            AS penalty_pts,
         ROUND(AVG(ja.score) - COALESCE(pen.points, 0), 1)  AS net_score
  FROM presentation p
  JOIN team t                    ON t.team_id = p.team_id
  JOIN round r                   ON r.round_id = p.round_id
  JOIN room rm                   ON rm.room_id = p.room_id
  LEFT JOIN judge_assignment ja  ON ja.presentation_id = p.presentation_id
  LEFT JOIN ${PENALTY_SUMS} pen  ON pen.presentation_id = p.presentation_id`;
const PRESENTATION_GROUP = `
  GROUP BY p.presentation_id, t.team_id, t.team_name, r.round_id, r.round_name, r.round_number,
           rm.room_id, rm.building, rm.room_number, pen.points`;

const PANEL_AVG = `WITH pres_avg AS (
  SELECT presentation_id, AVG(score) AS avg_score
  FROM judge_assignment WHERE score IS NOT NULL GROUP BY presentation_id)`;

// Routes --------------------------------------------------------------------

type Ctx = { params: string[]; query: URLSearchParams; body: Row };
type Handler = (ctx: Ctx) => Promise<unknown>;
const routes: { method: string; pattern: RegExp; handler: Handler }[] = [];
const route = (method: string, path: string, handler: Handler) =>
  routes.push({ method, pattern: new RegExp(`^${path.replace(/:\w+/g, "(\\d+)")}$`), handler });

route("GET", "/api/overview", async () => {
  const counts = await one(`
    SELECT (SELECT COUNT(*) FROM competitor)   AS competitors,
           (SELECT COUNT(*) FROM team)         AS teams,
           (SELECT COUNT(*) FROM school)       AS schools,
           (SELECT COUNT(*) FROM judge)        AS judges,
           (SELECT COUNT(*) FROM organizer)    AS organizers,
           (SELECT COUNT(*) FROM sponsor)      AS sponsors,
           (SELECT COUNT(*) FROM presentation) AS presentations,
           (SELECT COUNT(*) FROM judge_assignment WHERE score IS NOT NULL) AS scored,
           (SELECT COUNT(*) FROM judge_assignment WHERE score IS NULL)     AS pending,
           (SELECT COALESCE(SUM(amount), 0) FROM sponsor)    AS raised,
           (SELECT COALESCE(SUM(cash_value), 0) FROM prize)  AS prize_pool`);
  const rounds = await q(`
    SELECT r.round_id, r.round_name, r.round_number, r.start_time, r.end_time,
           COUNT(DISTINCT p.presentation_id) AS presentations,
           COUNT(ja.assignment_id)           AS assignments,
           COUNT(ja.score)                   AS scored,
           ROUND(AVG(ja.score), 1)           AS avg_score
    FROM round r
    LEFT JOIN presentation p      ON p.round_id = r.round_id
    LEFT JOIN judge_assignment ja ON ja.presentation_id = p.presentation_id
    GROUP BY r.round_id, r.round_name, r.round_number, r.start_time, r.end_time
    ORDER BY r.round_number`);
  const leaderboard = await q(
    `${PRESENTATION_ROWS} WHERE r.round_number = (SELECT MAX(round_number) FROM round)
     ${PRESENTATION_GROUP} HAVING scored > 0 ORDER BY net_score DESC LIMIT 8`,
  );
  const distribution = await q(`
    SELECT LEAST(FLOOR(score / 10) * 10, 90) AS bucket, COUNT(*) AS n
    FROM judge_assignment WHERE score IS NOT NULL
    GROUP BY bucket ORDER BY bucket`);
  const recent = await q(`
    SELECT ja.score FROM judge_assignment ja
    WHERE ja.score IS NOT NULL ORDER BY ja.submitted_at DESC LIMIT 24`);
  const penalties = await q(`
    SELECT pe.penalty_id, pe.reason, pe.points_deducted, t.team_name, r.round_name
    FROM penalty pe
    JOIN presentation p ON p.presentation_id = pe.presentation_id
    JOIN team t         ON t.team_id = p.team_id
    JOIN round r        ON r.round_id = p.round_id
    ORDER BY pe.points_deducted DESC, pe.penalty_id DESC LIMIT 6`);
  return { counts, rounds, leaderboard, distribution, recent: recent.map((r) => r.score).reverse(), penalties };
});

route("GET", "/api/rounds", async () => q(`SELECT round_id, round_name, round_number FROM round ORDER BY round_number`));

route("GET", "/api/rooms", async () =>
  q(`
    SELECT rm.room_id, rm.building, rm.room_number, rm.capacity,
           (SELECT COUNT(*) FROM presentation p WHERE p.room_id = rm.room_id) AS presentations,
           (SELECT COUNT(*) FROM shift s WHERE s.room_id = rm.room_id)        AS shifts
    FROM room rm ORDER BY rm.building, rm.room_number`),
);

route("GET", "/api/presentations", async ({ query }) => {
  const round = intParam(query.get("round"), "round");
  const search = like(query.get("q"));
  return q(
    `${PRESENTATION_ROWS}
     WHERE (? IS NULL OR r.round_id = ?) AND (? IS NULL OR t.team_name LIKE ?)
     ${PRESENTATION_GROUP}
     ORDER BY r.round_number DESC, net_score IS NULL, net_score DESC
     LIMIT 400`,
    [round, round, search, search],
  );
});

route("GET", "/api/presentations/:id", async ({ params }) => {
  const id = intParam(params[0], "id");
  const presentation = await one(`${PRESENTATION_ROWS} WHERE p.presentation_id = ? ${PRESENTATION_GROUP}`, [id]);
  if (!presentation) throw new HttpError(404, "Presentation not found");
  const assignments = await q(
    `SELECT ja.assignment_id, ja.judge_id, CONCAT(u.first_name, ' ', u.last_name) AS judge,
            j.job_title, COALESCE(s.company_name, 'Independent') AS affiliation,
            ja.score, ja.comment, ja.submitted_at
     FROM judge_assignment ja
     JOIN judge j        ON j.account_id = ja.judge_id
     JOIN user_account u ON u.account_id = j.account_id
     LEFT JOIN sponsor s ON s.sponsor_id = j.sponsor_id
     WHERE ja.presentation_id = ?
     ORDER BY ja.score IS NULL, ja.score DESC`,
    [id],
  );
  const penalties = await q(
    `SELECT penalty_id, reason, points_deducted FROM penalty WHERE presentation_id = ? ORDER BY penalty_id`,
    [id],
  );
  return { presentation, assignments, penalties };
});

route("POST", "/api/presentations/:id/penalties", async ({ params, body }) => {
  const id = intParam(params[0], "id");
  const reason = String(body.reason ?? "").trim();
  const points = Number(body.points);
  if (!reason) throw new HttpError(400, "reason is required");
  if (!Number.isInteger(points) || points <= 0) throw new HttpError(400, "points must be a positive integer");
  const [res] = await pool.query(`INSERT INTO penalty (presentation_id, reason, points_deducted) VALUES (?, ?, ?)`, [id, reason, points]);
  return { penalty_id: (res as mysql.ResultSetHeader).insertId };
});

route("DELETE", "/api/penalties/:id", async ({ params }) => {
  await pool.query(`DELETE FROM penalty WHERE penalty_id = ?`, [intParam(params[0], "id")]);
  return { ok: true };
});

route("POST", "/api/assignments/:id/score", async ({ params, body }) => {
  const id = intParam(params[0], "id");
  const score = Number(body.score);
  if (!Number.isInteger(score) || score < 0 || score > 100) throw new HttpError(400, "score must be an integer from 0 to 100");
  const comment = body.comment ? String(body.comment).slice(0, 2000) : null;
  const [res] = await pool.query(
    `UPDATE judge_assignment SET score = ?, comment = ?, submitted_at = UTC_TIMESTAMP() WHERE assignment_id = ?`,
    [score, comment, id],
  );
  if ((res as mysql.ResultSetHeader).affectedRows === 0) throw new HttpError(404, "Assignment not found");
  return { ok: true };
});

route("GET", "/api/teams", async ({ query }) => {
  const search = like(query.get("q"));
  return q(
    `SELECT t.team_id, t.team_name,
            (SELECT COUNT(*) FROM competitor c WHERE c.team_id = t.team_id) AS members,
            (SELECT GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ', ')
               FROM competitor c JOIN school s ON s.school_id = c.school_id
              WHERE c.team_id = t.team_id) AS schools,
            (SELECT MAX(r.round_number) FROM presentation p JOIN round r ON r.round_id = p.round_id
              WHERE p.team_id = t.team_id) AS furthest_round,
            (SELECT ROUND(AVG(ja.score), 1) FROM presentation p
               JOIN judge_assignment ja ON ja.presentation_id = p.presentation_id
              WHERE p.team_id = t.team_id) AS avg_score,
            (SELECT COUNT(*) FROM prize pz WHERE pz.winning_team_id = t.team_id) AS prizes
     FROM team t
     WHERE (? IS NULL OR t.team_name LIKE ?)
     ORDER BY furthest_round DESC, avg_score IS NULL, avg_score DESC
     LIMIT 300`,
    [search, search],
  );
});

route("GET", "/api/teams/:id", async ({ params }) => {
  const id = intParam(params[0], "id");
  const team = await one(`SELECT team_id, team_name FROM team WHERE team_id = ?`, [id]);
  if (!team) throw new HttpError(404, "Team not found");
  const members = await q(
    `SELECT u.account_id, CONCAT(u.first_name, ' ', u.last_name) AS name, u.email, u.username,
            c.program, c.year_of_study, s.name AS school, s.city
     FROM competitor c
     JOIN user_account u ON u.account_id = c.account_id
     JOIN school s       ON s.school_id = c.school_id
     WHERE c.team_id = ? ORDER BY u.last_name`,
    [id],
  );
  const presentations = await q(`${PRESENTATION_ROWS} WHERE p.team_id = ? ${PRESENTATION_GROUP} ORDER BY r.round_number`, [id]);
  const prizes = await q(
    `SELECT pz.prize_id, pz.prize_name, pz.placement, pz.cash_value, s.company_name
     FROM prize pz JOIN sponsor s ON s.sponsor_id = pz.sponsor_id
     WHERE pz.winning_team_id = ? ORDER BY pz.cash_value DESC`,
    [id],
  );
  return { team, members, presentations, prizes };
});

route("GET", "/api/judges", async ({ query }) => {
  const search = like(query.get("q"));
  return q(
    `${PANEL_AVG}
     SELECT j.account_id, CONCAT(u.first_name, ' ', u.last_name) AS name, u.email, j.job_title,
            COALESCE(s.company_name, 'Independent') AS affiliation, st.tier_name,
            COUNT(ja.assignment_id)               AS assigned,
            COUNT(ja.score)                       AS scored,
            COUNT(ja.assignment_id) - COUNT(ja.score) AS pending,
            ROUND(AVG(ja.score), 1)               AS avg_given,
            ROUND(AVG(ja.score - pa.avg_score), 1) AS vs_panel
     FROM judge j
     JOIN user_account u         ON u.account_id = j.account_id
     LEFT JOIN sponsor s         ON s.sponsor_id = j.sponsor_id
     LEFT JOIN sponsor_tier st   ON st.tier_id = s.tier_id
     LEFT JOIN judge_assignment ja ON ja.judge_id = j.account_id
     LEFT JOIN pres_avg pa       ON pa.presentation_id = ja.presentation_id
     WHERE (? IS NULL OR CONCAT(u.first_name, ' ', u.last_name) LIKE ? OR s.company_name LIKE ?)
     GROUP BY j.account_id, u.first_name, u.last_name, u.email, j.job_title, s.company_name, st.tier_name
     ORDER BY pending DESC, assigned DESC
     LIMIT 300`,
    [search, search, search],
  );
});

route("GET", "/api/judges/:id", async ({ params }) => {
  const id = intParam(params[0], "id");
  const judge = await one(
    `SELECT j.account_id, CONCAT(u.first_name, ' ', u.last_name) AS name, u.email, u.phone, j.job_title,
            COALESCE(s.company_name, 'Independent') AS affiliation
     FROM judge j JOIN user_account u ON u.account_id = j.account_id
     LEFT JOIN sponsor s ON s.sponsor_id = j.sponsor_id
     WHERE j.account_id = ?`,
    [id],
  );
  if (!judge) throw new HttpError(404, "Judge not found");
  const assignments = await q(
    `SELECT ja.assignment_id, ja.presentation_id, t.team_name, r.round_name,
            CONCAT(rm.building, ' ', rm.room_number) AS room, ja.score, ja.comment, ja.submitted_at
     FROM judge_assignment ja
     JOIN presentation p ON p.presentation_id = ja.presentation_id
     JOIN team t         ON t.team_id = p.team_id
     JOIN round r        ON r.round_id = p.round_id
     JOIN room rm        ON rm.room_id = p.room_id
     WHERE ja.judge_id = ?
     ORDER BY ja.score IS NOT NULL, r.round_number, t.team_name`,
    [id],
  );
  return { judge, assignments };
});

route("GET", "/api/sponsors", async () => {
  const tiers = await q(`
    SELECT st.tier_id, st.tier_name, st.min_amount, st.booth_included, st.judge_seats,
           COUNT(s.sponsor_id) AS sponsors, COALESCE(SUM(s.amount), 0) AS raised
    FROM sponsor_tier st LEFT JOIN sponsor s ON s.tier_id = st.tier_id
    GROUP BY st.tier_id, st.tier_name, st.min_amount, st.booth_included, st.judge_seats
    ORDER BY st.min_amount DESC`);
  const sponsors = await q(`
    SELECT s.sponsor_id, s.company_name, s.contact_email, s.amount, s.signed_date, st.tier_name, st.judge_seats,
           COALESCE(j.judges, 0) AS judges, COALESCE(pz.prizes, 0) AS prizes, COALESCE(pz.prize_cash, 0) AS prize_cash
    FROM sponsor s
    JOIN sponsor_tier st ON st.tier_id = s.tier_id
    LEFT JOIN (SELECT sponsor_id, COUNT(*) AS judges FROM judge GROUP BY sponsor_id) j ON j.sponsor_id = s.sponsor_id
    LEFT JOIN (SELECT sponsor_id, COUNT(*) AS prizes, SUM(cash_value) AS prize_cash FROM prize GROUP BY sponsor_id) pz
           ON pz.sponsor_id = s.sponsor_id
    ORDER BY s.amount DESC`);
  const prizes = await q(`
    SELECT pz.prize_id, pz.prize_name, pz.placement, pz.cash_value, s.company_name, t.team_id, t.team_name
    FROM prize pz
    JOIN sponsor s    ON s.sponsor_id = pz.sponsor_id
    LEFT JOIN team t  ON t.team_id = pz.winning_team_id
    ORDER BY pz.cash_value DESC`);
  return { tiers, sponsors, prizes };
});

route("GET", "/api/organizers", async () => {
  const departments = await q(`
    SELECT d.department_id, d.department_name, d.description, COUNT(o.account_id) AS organizers
    FROM department d LEFT JOIN organizer o ON o.department_id = d.department_id
    GROUP BY d.department_id, d.department_name, d.description ORDER BY organizers DESC`);
  const organizers = await q(`
    SELECT o.account_id, CONCAT(u.first_name, ' ', u.last_name) AS name, u.email, o.position, d.department_name,
           COUNT(sh.shift_id) AS shifts,
           ROUND(COALESCE(SUM(TIMESTAMPDIFF(MINUTE, sh.start_time, sh.end_time)), 0) / 60, 1) AS hours
    FROM organizer o
    JOIN user_account u   ON u.account_id = o.account_id
    JOIN department d     ON d.department_id = o.department_id
    LEFT JOIN shift sh    ON sh.organizer_id = o.account_id
    GROUP BY o.account_id, u.first_name, u.last_name, u.email, o.position, d.department_name
    ORDER BY hours DESC`);
  // Organizers on shift during each hour of event day (coverage chart).
  const coverage = await q(`
    WITH RECURSIVE hours (h) AS (SELECT 7 UNION ALL SELECT h + 1 FROM hours WHERE h < 19)
    SELECT h AS hour, COUNT(sh.shift_id) AS on_shift
    FROM hours
    LEFT JOIN shift sh ON HOUR(sh.start_time) <= h AND HOUR(sh.end_time) > h
    GROUP BY h ORDER BY h`);
  const shifts = await q(`
    SELECT sh.shift_id, sh.shift_role, sh.start_time, sh.end_time,
           CONCAT(u.first_name, ' ', u.last_name) AS organizer, CONCAT(rm.building, ' ', rm.room_number) AS room
    FROM shift sh
    JOIN user_account u ON u.account_id = sh.organizer_id
    JOIN room rm        ON rm.room_id = sh.room_id
    ORDER BY sh.start_time, rm.building, rm.room_number
    LIMIT 200`);
  return { departments, organizers, coverage, shifts };
});

// The managerial-question queries from backend/queries/*.sql, run live.
const QUERY_DIR = new URL("../queries/", import.meta.url);
route("GET", "/api/reports", async () => {
  const files = readdirSync(QUERY_DIR).filter((f) => f.endsWith(".sql")).sort();
  return Promise.all(
    files.map(async (file) => {
      const text = readFileSync(new URL(file, QUERY_DIR), "utf8");
      const [first, ...rest] = text.split("\n");
      const sql = rest.join("\n").trim();
      return { id: file.replace(/\.sql$/, ""), title: first.replace(/^--\s*/, ""), sql, rows: await q(sql) };
    }),
  );
});

route("GET", "/api/search", async ({ query }) => {
  const term = like(query.get("q")?.trim() || null);
  if (!term) return { teams: [], people: [], sponsors: [] };
  const [teams, people, sponsors] = await Promise.all([
    q(`SELECT team_id, team_name FROM team WHERE team_name LIKE ? ORDER BY team_name LIMIT 5`, [term]),
    q(
      `SELECT u.account_id, CONCAT(u.first_name, ' ', u.last_name) AS name,
              CASE WHEN c.account_id IS NOT NULL THEN 'competitor'
                   WHEN j.account_id IS NOT NULL THEN 'judge'
                   WHEN o.account_id IS NOT NULL THEN 'organizer' END AS role,
              c.team_id
       FROM user_account u
       LEFT JOIN competitor c ON c.account_id = u.account_id
       LEFT JOIN judge j      ON j.account_id = u.account_id
       LEFT JOIN organizer o  ON o.account_id = u.account_id
       WHERE CONCAT(u.first_name, ' ', u.last_name) LIKE ? OR u.email LIKE ?
       ORDER BY u.last_name LIMIT 6`,
      [term, term],
    ),
    q(`SELECT sponsor_id, company_name FROM sponsor WHERE company_name LIKE ? ORDER BY company_name LIMIT 4`, [term]),
  ]);
  return { teams, people, sponsors };
});

// Server --------------------------------------------------------------------

async function readBody(req: IncomingMessage): Promise<Row> {
  if (req.method !== "POST" && req.method !== "PUT") return {};
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Body must be JSON");
  }
}

function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
  res.end(JSON.stringify(data));
}

createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    return res.end();
  }
  const url = new URL(req.url ?? "/", "http://localhost");
  const match = routes.find((r) => r.method === req.method && r.pattern.test(url.pathname));
  if (!match) return send(res, 404, { error: "Not found" });
  try {
    const params = url.pathname.match(match.pattern)!.slice(1);
    send(res, 200, await match.handler({ params, query: url.searchParams, body: await readBody(req) }));
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(err);
    send(res, status, { error: err instanceof Error ? err.message : String(err) });
  }
}).listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
