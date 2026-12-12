CREATE TABLE IF NOT EXISTS site_metrics (
  day TEXT NOT NULL,
  locale TEXT NOT NULL,
  event TEXT NOT NULL,
  scenario TEXT NOT NULL,
  source TEXT NOT NULL,
  total INTEGER NOT NULL CHECK (total > 0),
  PRIMARY KEY (day, locale, event, scenario, source)
) WITHOUT ROWID;
