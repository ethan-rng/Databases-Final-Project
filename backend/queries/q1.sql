-- Q1. Which teams should advance from the preliminary round?
SELECT t.team_name,
       ROUND(AVG(ja.score), 1)                           AS avg_score,
       COUNT(ja.score)                                   AS scores_in,
       COALESCE(pen.points, 0)                           AS penalty_pts,
       ROUND(AVG(ja.score) - COALESCE(pen.points, 0), 1) AS net_score
FROM presentation p
JOIN team t              ON t.team_id = p.team_id
JOIN round r             ON r.round_id = p.round_id
JOIN judge_assignment ja ON ja.presentation_id = p.presentation_id
LEFT JOIN (SELECT presentation_id, SUM(points_deducted) AS points
           FROM penalty GROUP BY presentation_id) pen
       ON pen.presentation_id = p.presentation_id
WHERE r.round_number = 1
GROUP BY p.presentation_id, t.team_name, pen.points
ORDER BY net_score DESC
LIMIT 10;
