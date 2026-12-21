SELECT repo_name AS repo, groupArray((d,n)) AS series
FROM
(
  SELECT repo_name, toUInt16(dateDiff('day',toDate('2025-01-27'),toDate(created_at,'UTC'))) AS d, count() AS n
  FROM github_events
  WHERE event_type='WatchEvent'
    AND created_at >= toDateTime('2025-01-27 00:00:00','UTC')
    AND created_at < toDateTime('2025-05-19 00:00:00','UTC')
    AND repo_name IN ({NAMES})
  GROUP BY repo_name,d ORDER BY repo_name,d
)
GROUP BY repo_name ORDER BY repo_name FORMAT JSONEachRow
