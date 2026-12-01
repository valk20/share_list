USE listshare;

-- 1. Tables: boxes (nodes) and arrows (edges), split by diagram level
CREATE TABLE IF NOT EXISTS arch_nodes (
  level     ENUM('service','code') NOT NULL,   -- which diagram the box belongs to
  node_key  VARCHAR(50)  NOT NULL,             -- short id, used by edges
  title     VARCHAR(100) NOT NULL,             -- big text on the box
  subtitle  VARCHAR(100) NULL,                 -- small text under the title
  PRIMARY KEY (level, node_key)
);

CREATE TABLE IF NOT EXISTS arch_edges (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  level      ENUM('service','code') NOT NULL,
  source_key VARCHAR(50)  NOT NULL,            -- arrow starts here
  target_key VARCHAR(50)  NOT NULL,            -- arrow points here
  label      VARCHAR(100) NULL,                -- text on the arrow
  UNIQUE KEY uq_edge (level, source_key, target_key),
  FOREIGN KEY (level, source_key) REFERENCES arch_nodes (level, node_key) ON DELETE CASCADE,
  FOREIGN KEY (level, target_key) REFERENCES arch_nodes (level, node_key) ON DELETE CASCADE
);

-- 2. Service level
INSERT IGNORE INTO arch_nodes (level, node_key, title, subtitle) VALUES
  ('service','browser','Browser','user'),
  ('service','frontend','frontend','nginx :8080'),
  ('service','api','api_v1','Express :3000'),
  ('service','db','main_database','MySQL 8.4 :3306'),
  ('service','grafana','grafana','Grafana :3001');

INSERT IGNORE INTO arch_edges (level, source_key, target_key, label) VALUES
  ('service','browser','frontend','HTTP'),
  ('service','frontend','api','proxy /api/'),
  ('service','api','db','SQL'),
  ('service','grafana','db','SELECT (read-only)');

-- 3. Code level (backend/src imports: arrow = "uses")
INSERT IGNORE INTO arch_nodes (level, node_key, title, subtitle) VALUES
  ('code','server','server.js','entry point'),
  ('code','health','healthRouter.js','routes'),
  ('code','users','usersRouter.js','routes'),
  ('code','lists','listsRouter.js','routes'),
  ('code','auth','authMiddleware.js','middleware'),
  ('code','dbjs','db.js','config'),
  ('code','config','config.js','config (.env)'),
  ('code','mysql','MySQL','external');

INSERT IGNORE INTO arch_edges (level, source_key, target_key) VALUES
  ('code','server','health'), ('code','server','users'), ('code','server','lists'),
  ('code','server','config'), ('code','health','dbjs'),  ('code','users','dbjs'),
  ('code','users','config'),  ('code','users','auth'),   ('code','lists','dbjs'),
  ('code','lists','config'),  ('code','lists','auth'),   ('code','auth','config'),
  ('code','dbjs','config'),   ('code','dbjs','mysql');

-- 4. Let Grafana read them
GRANT SELECT ON listshare.arch_nodes TO 'grafana_reader'@'%';
GRANT SELECT ON listshare.arch_edges TO 'grafana_reader'@'%';