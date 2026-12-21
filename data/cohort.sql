WITH toDateTime('2024-10-01 00:00:00','UTC') AS a,
     toDateTime('2024-12-30 00:00:00','UTC') AS b,
     toDateTime('2025-01-27 00:00:00','UTC') AS c,
 candidates AS (
   SELECT repo_name,countIf(created_at < b) AS prior90,countIf(created_at >= b) AS recent28
   FROM github_events
   WHERE event_type='WatchEvent' AND created_at >= a AND created_at < c
     AND match(repo_name,'^[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+$')
   GROUP BY repo_name
   HAVING prior90 < 500 AND recent28 >= 100
 ),
 activity AS (
   SELECT repo_name, uniqExact(toDate(created_at,'UTC')) AS days
   FROM github_events
   WHERE event_type='PushEvent' AND created_at >= b AND created_at < c
     AND repo_name IN (SELECT repo_name FROM candidates)
   GROUP BY repo_name HAVING days>=4
 )
SELECT repo_name,prior90,recent28,days FROM candidates INNER JOIN activity USING (repo_name)
ORDER BY recent28 DESC,repo_name ASC
LIMIT 100 FORMAT TabSeparated
