-- Apply only to the dedicated PROJECTS_DB binding.
CREATE TABLE project_requests (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  locale TEXT NOT NULL CHECK (locale IN ('pt-BR', 'en')),
  service TEXT NOT NULL CHECK (service IN ('geral', 'sistemas', 'visao', 'voz', 'documentos', 'previsao')),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 100),
  email TEXT NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  company TEXT NOT NULL DEFAULT '' CHECK (length(company) <= 120),
  phone TEXT NOT NULL DEFAULT '' CHECK (length(phone) <= 30),
  project TEXT NOT NULL CHECK (length(project) BETWEEN 10 AND 2000),
  notification_status TEXT NOT NULL CHECK (notification_status IN ('pending', 'accepted', 'failed', 'unconfigured')),
  notified_at TEXT
);

CREATE INDEX project_requests_recent ON project_requests (created_at);
CREATE INDEX project_requests_dedup ON project_requests (email COLLATE NOCASE, created_at);
