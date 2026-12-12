-- Read only. Run against the intended environment via the authenticated D1 console.
-- Each count is a page load with that action, or one such action per area.
-- Browsers can refuse measurement. Do not interpret these as distinct people.
WITH last_28_days AS (
  SELECT locale, source, event, scenario, SUM(total) AS events
  FROM site_metrics
  WHERE day >= date('now', '-27 days') AND day <= date('now')
  GROUP BY locale, source, event, scenario
),
pages AS (
  SELECT locale, source, events AS page_views FROM last_28_days WHERE event = 'page' AND scenario = 'none'
)
SELECT
  e.locale, e.source, e.scenario,
  COALESCE(p.page_views, 0) AS opted_in_page_views,
  SUM(CASE WHEN e.event = 'project' THEN e.events ELSE 0 END) AS classified_requests,
  SUM(CASE WHEN e.event = 'refine' THEN e.events ELSE 0 END) AS refinements,
  SUM(CASE WHEN e.event = 'demo' THEN e.events ELSE 0 END) AS lab_interactions,
  -- Keep the historical columns, including the three shared actions. Each
  -- version has distinct scenario codes, so the report can separate them.
  SUM(CASE WHEN e.event = 'segment' THEN e.events ELSE 0 END) AS area_selections,
  SUM(CASE WHEN e.event = 'solution' THEN e.events ELSE 0 END) AS solution_clicks,
  SUM(CASE WHEN e.event = 'scenario' THEN e.events ELSE 0 END) AS examples,
  SUM(CASE WHEN e.event = 'exception' THEN e.events ELSE 0 END) AS exception_tests,
  SUM(CASE WHEN e.event = 'estimate' THEN e.events ELSE 0 END) AS estimate_edits,
  SUM(CASE WHEN e.event = 'share' THEN e.events ELSE 0 END) AS copied_links,
  SUM(CASE WHEN e.event = 'download' THEN e.events ELSE 0 END) AS pdf_downloads,
  ROUND(100.0 * SUM(CASE WHEN e.event = 'download' THEN e.events ELSE 0 END)
        / NULLIF(p.page_views, 0), 1) AS pdf_per_100_opted_in_views
FROM last_28_days e
LEFT JOIN pages p ON p.locale = e.locale AND p.source = e.source
WHERE e.scenario <> 'none'
GROUP BY e.locale, e.source, e.scenario, p.page_views
ORDER BY pdf_downloads DESC, classified_requests DESC, refinements DESC, lab_interactions DESC,
         estimate_edits DESC, examples DESC, e.locale, e.source, e.scenario;
