import { useCallback, useEffect, useState } from "react";

// ---------------------------------------------------------------------------
// Fetch helpers
// ---------------------------------------------------------------------------

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? res.statusText);
  return data as T;
}

export const post = <T>(path: string, body: unknown) => api<T>(path, { method: "POST", body: JSON.stringify(body) });
export const del = <T>(path: string) => api<T>(path, { method: "DELETE" });

/** Load an endpoint; re-fetches when `path` changes or `reload()` is called. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return;
    let live = true;
    setLoading(true);
    setError(null);
    api<T>(path)
      .then((d) => live && setData(d))
      .catch((e: Error) => live && setError(e.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}

// ---------------------------------------------------------------------------
// Response types (mirror the SQL in backend/src/server.ts)
// ---------------------------------------------------------------------------

export interface PresentationRow {
  presentation_id: number;
  team_id: number;
  team_name: string;
  round_id: number;
  round_name: string;
  round_number: number;
  room_id: number;
  room: string;
  judges: number;
  scored: number;
  avg_score: number | null;
  penalty_pts: number;
  net_score: number | null;
}

export interface RoundSummary {
  round_id: number;
  round_name: string;
  round_number: number;
  start_time: string;
  end_time: string;
  presentations: number;
  assignments: number;
  scored: number;
  avg_score: number | null;
}

export interface Overview {
  counts: {
    competitors: number;
    teams: number;
    schools: number;
    judges: number;
    organizers: number;
    sponsors: number;
    presentations: number;
    scored: number;
    pending: number;
    raised: number;
    prize_pool: number;
  };
  rounds: RoundSummary[];
  leaderboard: PresentationRow[];
  distribution: { bucket: number; n: number }[];
  recent: number[];
  penalties: { penalty_id: number; reason: string; points_deducted: number; team_name: string; round_name: string }[];
}

export interface Round {
  round_id: number;
  round_name: string;
  round_number: number;
}

export interface Assignment {
  assignment_id: number;
  judge_id: number;
  judge: string;
  job_title: string | null;
  affiliation: string;
  score: number | null;
  comment: string | null;
  submitted_at: string | null;
}

export interface Penalty {
  penalty_id: number;
  reason: string;
  points_deducted: number;
}

export interface PresentationDetail {
  presentation: PresentationRow;
  assignments: Assignment[];
  penalties: Penalty[];
}

export interface TeamRow {
  team_id: number;
  team_name: string;
  members: number;
  schools: string | null;
  furthest_round: number | null;
  avg_score: number | null;
  prizes: number;
}

export interface TeamDetail {
  team: { team_id: number; team_name: string };
  members: {
    account_id: number;
    name: string;
    email: string;
    username: string;
    program: string | null;
    year_of_study: number | null;
    school: string;
    city: string | null;
  }[];
  presentations: PresentationRow[];
  prizes: { prize_id: number; prize_name: string; placement: number | null; cash_value: number | null; company_name: string }[];
}

export interface JudgeRow {
  account_id: number;
  name: string;
  email: string;
  job_title: string | null;
  affiliation: string;
  tier_name: string | null;
  assigned: number;
  scored: number;
  pending: number;
  avg_given: number | null;
  vs_panel: number | null;
}

export interface JudgeDetail {
  judge: { account_id: number; name: string; email: string; phone: string | null; job_title: string | null; affiliation: string };
  assignments: {
    assignment_id: number;
    presentation_id: number;
    team_name: string;
    round_name: string;
    room: string;
    score: number | null;
    comment: string | null;
    submitted_at: string | null;
  }[];
}

export interface SponsorsData {
  tiers: {
    tier_id: number;
    tier_name: string;
    min_amount: number;
    booth_included: number;
    judge_seats: number;
    sponsors: number;
    raised: number;
  }[];
  sponsors: {
    sponsor_id: number;
    company_name: string;
    contact_email: string | null;
    amount: number;
    signed_date: string | null;
    tier_name: string;
    judge_seats: number;
    judges: number;
    prizes: number;
    prize_cash: number;
  }[];
  prizes: {
    prize_id: number;
    prize_name: string;
    placement: number | null;
    cash_value: number | null;
    company_name: string;
    team_id: number | null;
    team_name: string | null;
  }[];
}

export interface OrganizersData {
  departments: { department_id: number; department_name: string; description: string | null; organizers: number }[];
  organizers: { account_id: number; name: string; email: string; position: string | null; department_name: string; shifts: number; hours: number }[];
  coverage: { hour: number; on_shift: number }[];
  shifts: { shift_id: number; shift_role: string | null; start_time: string; end_time: string; organizer: string; room: string }[];
}

export interface Report {
  id: string;
  title: string;
  sql: string;
  rows: Record<string, unknown>[];
}

export interface SearchResults {
  teams: { team_id: number; team_name: string }[];
  people: { account_id: number; name: string; role: "competitor" | "judge" | "organizer" | null; team_id: number | null }[];
  sponsors: { sponsor_id: number; company_name: string }[];
}
