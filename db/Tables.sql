CREATE DATABASE IF NOT EXISTS task_balancer CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE task_balancer;

-- gardens
CREATE TABLE IF NOT EXISTS gardens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  exec_sponsor VARCHAR(255),
  description TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- teams
CREATE TABLE IF NOT EXISTS teams (
  id INT AUTO_INCREMENT PRIMARY KEY,
  garden_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  thread VARCHAR(255),
  team_lead VARCHAR(255),
  budgeted_headcount INT,
  actual_headcount INT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- team_members
CREATE TABLE IF NOT EXISTS team_members (
  id INT AUTO_INCREMENT PRIMARY KEY,
  team_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  garden VARCHAR(255),
  team VARCHAR(255),
  thread VARCHAR(255),
  skills TEXT, -- comma separated or JSON string of skills
  availability_status DECIMAL(4,2) DEFAULT 1.00, -- 0.0 - 1.0
  current_task_count INT DEFAULT 0,
  performance_score DECIMAL(5,3) DEFAULT 0.0, -- e.g., 0.0-1.0
  last_task_assigned DATETIME,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- tasks
CREATE TABLE IF NOT EXISTS tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(512) NOT NULL,
  description TEXT,
  priority ENUM('High','Medium','Low') DEFAULT 'Medium',
  status ENUM('Created','In Progress','Completed','Reassigned') DEFAULT 'Created',
  assigned_to INT NULL,
  team_id INT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  assigned_at DATETIME NULL,
  completed_at DATETIME NULL,
  estimated_hours DECIMAL(6,2) DEFAULT 0.0,
  required_skills TEXT, -- comma-separated or JSON
  FOREIGN KEY (assigned_to) REFERENCES team_members(id) ON DELETE SET NULL,
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- task_assignments (audit trail)
CREATE TABLE IF NOT EXISTS task_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  task_id INT NOT NULL,
  member_id INT NOT NULL,
  team_id INT NOT NULL,
  assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  algorithm_used VARCHAR(255),
  score_breakdown JSON,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (member_id) REFERENCES team_members(id) ON DELETE CASCADE,
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- performance_history
CREATE TABLE IF NOT EXISTS performance_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  member_id INT NOT NULL,
  task_id INT,
  completion_time_hours DECIMAL(6,2),
  quality_score DECIMAL(4,2),
  recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (member_id) REFERENCES team_members(id) ON DELETE CASCADE,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- algorithm_config: store weights & params
CREATE TABLE IF NOT EXISTS algorithm_config (
  `key` VARCHAR(255) PRIMARY KEY,
  `value` TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Example default config (insert after creating table)
INSERT INTO algorithm_config (`key`, `value`) VALUES
('w1_availability','0.4'),
('w2_performance','0.5'),
('w3_current_tasks','0.2'),
('min_skill_match_factor','0.5'),
('skill_match_method','fraction'); -- or 'binary' or 'weighted'

-- ==========================
-- Seed data for task_balancer
-- ==========================

-- ---------- Gardens ----------
INSERT INTO gardens (id, name, exec_sponsor, description, active) VALUES
(1, 'Vibe Experience', 'Amaresh', 'Vibe Experience garden', TRUE),
(2, 'Vibe Development', 'Anand', 'Vibe Development garden', TRUE),
(3, 'Software Agents', 'Srini', 'Software Agents garden', TRUE);

-- ---------- Teams ----------
-- We'll set explicit team IDs so member rows can reference them easily
INSERT INTO teams (id, garden_id, name, thread, team_lead, budgeted_headcount, actual_headcount, active) VALUES
(1, 1, 'Delivery Support', 'Stark Initiative', 'Ankita', 4, 4, TRUE),
(2, 1, 'pEoC Support', NULL, 'Ashwini', 3, 3, TRUE),
(3, 1, 'Content Creation and Visit', NULL, 'Samriti', 3, 3, TRUE),
(4, 1, 'muCongnitron', NULL, 'Isha Chandranath', 4, 4, TRUE),
(5, 1, 'Wadhwani (Platform Team)', NULL, 'Harini', 2, 2, TRUE),
(6, 1, 'Dashboard', NULL, 'Isha', 3, 3, TRUE),
(7, 1, 'Content Ingestion', NULL, 'Dhriti', 3, 3, TRUE),
(8, 1, 'Cloud', NULL, 'Surya', 3, 3, TRUE),
(9, 1, 'Testing', NULL, 'Rohith', 3, 3, TRUE),
(10, 1, 'Chatbot UI', NULL, 'Rohan', 3, 3, TRUE),
(11, 1, 'BIAL (Infra Team)', NULL, 'Mayank Pathak', 2, 2, TRUE),
(12, 1, 'Data Science Team', NULL, 'Hariharan E', 3, 3, TRUE),
(13, 1, 'Training (Phase 1 Operations)', NULL, 'Aparna KS', 4, 4, TRUE),
(14, 1, 'Evaluations & Question Paper', NULL, 'Prabhu Amarnath', 3, 3, TRUE),
(15, 1, 'Phase 0 Operations', NULL, 'Nirupama Shetty', 3, 3, TRUE),
(16, 1, 'Recruitment (Lateral)', NULL, 'Chandana', 3, 3, TRUE),
(17, 1, 'Fresher', NULL, 'Sujeeth', 2, 2, TRUE),

(18, 2, 'muNerva Frontend', 'Development', 'Mounika', 3, 2, TRUE),
(19, 2, 'muAoPS Research', NULL, 'Vama Pugalia', 3, 3, TRUE),
(20, 2, 'SDLC', NULL, 'Shraddha Shetty', 2, 2, TRUE),
(21, 2, 'muFlow', NULL, 'Anand M', 1, 1, TRUE),
(22, 2, 'AI4NS (muAoPS Auto Generation)', NULL, 'Sreekar Tamanna', 3, 2, TRUE),
(23, 2, 'muQI Frontend', NULL, 'Karanam Sai Preethi', 1, 1, TRUE),
(24, 2, 'muQI Prompt and muPDNA', NULL, 'Bhanu Teja / Garima Srivastava', 3, 3, TRUE),
(25, 2, 'Data Quality using muQI', NULL, 'Manish T', 2, 2, TRUE),
(26, 2, 'DevOps (Deployment Ops)', NULL, 'Abhishek AB', 2, 2, TRUE),
(27, 2, 'LLM Ops', NULL, 'Hariharan.M', 3, 3, TRUE),

(28, 3, 'muTalos', 'muTalos Challenger UI', 'Suba', 3, 3, TRUE),
(29, 3, 'Delivery Support Requests', NULL, 'Gokulraj KS', 3, 3, TRUE),
(30, 3, 'Analysing Obvious Gap', NULL, 'Bishal Mohari', 3, 3, TRUE),
(31, 3, 'Algos (RL + LLM Research)', NULL, 'Vishwavani', 3, 3, TRUE),
(32, 3, 'muNerva Backend', NULL, 'Vipin AP', 2, 2, TRUE),
(33, 3, 'muImpromptu', NULL, 'Tharanies KP', 2, 2, TRUE),
(34, 3, 'Labs (Lazarus)', NULL, 'Sridhar M', 3, 3, TRUE),
(35, 3, 'Bucky', NULL, 'Srini', 1, 1, TRUE),
(36, 3, 'Digital Assistant', NULL, 'Harshita Gupta', 3, 3, TRUE),
(37, 3, 'DA apps - Minutes Bot', NULL, 'Sayujaya Sharma', 3, 2, TRUE);

-- NOTE: For teams 17..27 I continued the numbering; ensure your DB supports these explicit IDs.
-- If your teams table already has rows or non-empty auto_increment, you can remove id column and use simple INSERTs.

-- ---------- Team Members ----------
-- For skills I used plausible skill tags. availability_status range [0.6..1.0], current_task_count small ints, performance_score [0.7..0.98].
INSERT INTO team_members (team_id, name, skills, availability_status, current_task_count, performance_score, active) VALUES
-- Garden 1 / Team 1 Delivery Support
(1, 'Amaresh Kalavara', '["ops","communication","customer_support"]', 0.95, 0, 0.96, TRUE),
(1, 'Yasaswini Dolla', '["ops","testing"]', 0.85, 1, 0.88, TRUE),
(1, 'Shivansh Sharma', '["automation","ops"]', 0.9, 2, 0.80, TRUE),

-- Team 2 pEoC Support
(2, 'Gorla Keerthi Chandana', '["support","ops"]', 0.9, 1, 0.87, TRUE),
(2, 'Nila A S', '["support","communication"]', 0.92, 0, 0.90, TRUE),

-- Team 3 Content Creation and Visit
(3, 'Gokulraj R', '["content","editing","seo"]', 0.88, 1, 0.85, TRUE),
(3, 'Soubhik Biswas', '["content","design"]', 0.8, 2, 0.78, TRUE),

-- Team 4 muCongnitron
(4, 'Gokul V R', '["ml","nlp","backend"]', 0.9, 0, 0.92, TRUE),
(4, 'Keerthi', '["data","etl"]', 0.85, 1, 0.83, TRUE),
(4, 'Chaitanya Naik', '["backend","qa"]', 0.9, 1, 0.86, TRUE),

-- Team 5 Wadhwani (Platform)
(5, 'Shivam Tripathi', '["platform","devops"]', 0.92, 0, 0.89, TRUE),

-- Team 6 Dashboard
(6, 'Meetul Kumar', '["frontend","react","dashboard"]', 0.9, 1, 0.88, TRUE),
(6, 'Sooraj P', '["frontend","ux"]', 0.87, 0, 0.84, TRUE),

-- Team 7 Content Ingestion
(7, 'Christina Divyalekha', '["ingestion","etl"]', 0.86, 1, 0.82, TRUE),
(7, 'Kanchan Prem', '["ingestion","data"]', 0.9, 0, 0.88, TRUE),

-- Team 8 Cloud
(8, 'Sreehari Pranesh', '["cloud","aws","infra"]', 0.93, 1, 0.91, TRUE),
(8, 'Lavanya', '["cloud","azure"]', 0.9, 0, 0.87, TRUE),

-- Team 9 Testing
(9, 'Tripti Singh', '["testing","automation","qa"]', 0.9, 1, 0.86, TRUE),
(9, 'Afrin Shaik', '["testing","manual"]', 0.88, 0, 0.84, TRUE),

-- Team 10 Chatbot UI
(10, 'Manish', '["frontend","react","chatbot-ui"]', 0.9, 0, 0.89, TRUE),
(10, 'Vijay Kumar G', '["frontend","ux"]', 0.86, 1, 0.83, TRUE),

-- Team 11 BIAL Infra
(11, 'Samarth Rajesh Athani', '["infra","network"]', 0.9, 0, 0.88, TRUE),

-- Team 12 Data Science Team
(12, 'Shubham Chauhan', '["data-science","ml","python"]', 0.92, 1, 0.9, TRUE),
(12, 'Shaik Mahaboob Roshan', '["data","analysis"]', 0.88, 0, 0.85, TRUE),

-- Team 13 Training Phase 1
(13, 'Lakshan Kumaran', '["ops","training"]', 0.93, 1, 0.9, TRUE),
(13, 'Swetank', '["ops","training"]', 0.9, 1, 0.86, TRUE),
(13, 'Shivani R', '["ops"]', 0.88, 0, 0.83, TRUE),
(13, 'Ananya', '["ops","support"]', 0.9, 0, 0.87, TRUE),

-- Team 14 Evaluations & Question Paper
(14, 'Soumyadip', '["qc","content"]', 0.88, 1, 0.85, TRUE),
(14, 'Deepak', '["paper","analysis"]', 0.86, 0, 0.82, TRUE),

-- Team 15 Phase 0 Operations
(15, 'Khushi Gupta', '["ops","support"]', 0.9, 1, 0.86, TRUE),
(15, 'Supriya V', '["ops","coordination"]', 0.88, 0, 0.84, TRUE),

-- Team 16 Recruitment Lateral
(16, 'Leena R', '["recruitment","coordination"]', 0.9, 0, 0.89, TRUE),
(16, 'Vineeth Vijayakumar', '["recruitment"]', 0.85, 1, 0.82, TRUE),

-- Team 17 Fresher
(17, 'Rishit Basu', '["junior","ops"]', 0.8, 0, 0.75, TRUE),

-- ------------- Garden 2 / Vibe Development -------------
-- Team 18 muNerva Frontend
(18, 'Prakash Singh', '["frontend","react","js"]', 0.88, 1, 0.86, TRUE),

-- Team 19 muAoPS Research (several names provided)
(19, 'Archand K', '["research","algorithms"]', 0.9, 1, 0.89, TRUE),
(19, 'Tharanies KP', '["research","ml"]', 0.92, 0, 0.9, TRUE),
(19, 'Yadapalli Anusha Devi', '["research","nlp"]', 0.9, 1, 0.88, TRUE),
(19, 'Harshita Gupta', '["research","nlp","deployment"]', 0.88, 0, 0.85, TRUE),
(19, 'Saastha Sree Nandan P', '["research","ml"]', 0.87, 0, 0.84, TRUE),

-- Team 20 SDLC
(20, 'Souhardya Hazra', '["process","sdlc"]', 0.9, 0, 0.88, TRUE),

-- Team 21 muFlow
(21, 'Anand M', '["workflow","backend"]', 0.9, 0, 0.9, TRUE),

-- Team 22 AI4NS
(22, 'Pravin N', '["ml","auto-generation"]', 0.88, 1, 0.86, TRUE),
(22, 'Naveen.RM', '["ml","data"]', 0.9, 0, 0.88, TRUE),
(22, 'Sai Rohit Varma Ganaraju', '["ml","research"]', 0.87, 0, 0.85, TRUE),

-- Team 23 muQI Frontend
(23, 'Shaik Afrin Sultana', '["frontend","react"]', 0.9, 0, 0.87, TRUE),

-- Team 24 muQI Prompt and muPDNA
(24, 'Samreen Ahmad', '["prompting","nlp"]', 0.9, 0, 0.88, TRUE),

-- Team 25 Data Quality using muQI
(25, 'Archana V', '["data-quality","qa"]', 0.88, 0, 0.86, TRUE),

-- Team 26 DevOps
(26, 'Tanooj Boyapally', '["devops","infra"]', 0.92, 0, 0.9, TRUE),
(26, 'Rishi Sundar', '["devops","ci-cd"]', 0.9, 1, 0.88, TRUE),

-- Team 27 LLM Ops
(27, 'Murala.Manohar', '["llm","ops"]', 0.9, 1, 0.89, TRUE),
(27, 'Jayaram.M', '["llm","deployment"]', 0.88, 0, 0.86, TRUE),

-- ------------- Garden 3 / Software Agents -------------
-- Team 28 muTalos
(28, 'Poojary Karunakar Ramatha', '["agents","ui"]', 0.9, 1, 0.87, TRUE),
(28, 'B Manasa', '["agents","backend"]', 0.89, 0, 0.86, TRUE),

-- Team 29 Delivery Support Requests
(29, 'Riya Biswas', '["support","ops"]', 0.9, 1, 0.86, TRUE),
(29, 'Sumayya P A', '["support","coordination"]', 0.88, 0, 0.85, TRUE),
(29, 'Varnikaa DT', '["support","ops"]', 0.87, 0, 0.83, TRUE),

-- Team 30 Analysing Obvious Gap
(30, 'Tushar Singh', '["analysis","data"]', 0.9, 1, 0.88, TRUE),
(30, 'Sofia Sharon Angel S', '["analysis","research"]', 0.85, 0, 0.82, TRUE),

-- Team 31 Algos (RL + LLM Research)
(31, 'Sindhu H', '["rl","llm","research"]', 0.92, 1, 0.9, TRUE),
(31, 'Lakkaraju Mishma Celestica', '["rl","algorithms"]', 0.88, 0, 0.86, TRUE),
(31, 'Shailu G', '["llm","research"]', 0.9, 0, 0.87, TRUE),
(31, 'Bandaru Vikasreddy', '["rl","engineering"]', 0.87, 0, 0.84, TRUE),

-- Team 32 muNerva Backend
(32, 'Sujith Srinivas', '["backend","java","microservices"]', 0.9, 1, 0.89, TRUE),
(32, 'Balaji H', '["backend","db"]', 0.88, 0, 0.86, TRUE),
(32, 'Eshan Modh', '["backend","performance"]', 0.87, 0, 0.85, TRUE),

-- Team 33 muImpromptu
(33, 'Sujith Srinivas', '["agents","backend"]', 0.88, 0, 0.85, TRUE),

-- Team 34 Labs (Lazarus)
(34, 'Vignesh', '["research","ml"]', 0.9, 1, 0.87, TRUE),
(34, 'Pranav Saravanan', '["research","dev"]', 0.88, 0, 0.85, TRUE),
(34, 'Prathiba S', '["qa","testing"]', 0.86, 0, 0.82, TRUE),

-- Team 35 Bucky
(35, 'Mummareddy N', '["devops","infra"]', 0.9, 0, 0.88, TRUE),

-- Team 36 Digital Assistant
(36, 'Yadapalli Anusha Devi', '["assistant","nlp"]', 0.88, 0, 0.86, TRUE),
(36, 'Shaik Afrin Sultana', '["assistant","frontend"]', 0.87, 1, 0.84, TRUE),

-- Team 37 DA apps - Minutes Bot
(37, 'Savikar Garg', '["bot","automation"]', 0.9, 1, 0.88, TRUE)
;

-- ---------- Sample Tasks ----------
INSERT INTO tasks (title, description, priority, status, assigned_to, team_id, estimated_hours, required_skills, created_at) VALUES
('Process customer refund', 'Refund workflow - urgent', 'High', 'Created', NULL, 1, 2.0, '["ops"]', NOW()),
('Run content ingestion batch', 'Daily ingestion', 'Medium', 'Created', NULL, 7, 3.5, '["ingestion","etl"]', NOW()),
('LLM prompt tuning', 'Tune prompts for muQI', 'High', 'Created', NULL, 24, 5.0, '["prompting","nlp"]', NOW()),
('Frontend bugfix', 'Fix crash on dashboard', 'High', 'Created', NULL, 6, 4.0, '["frontend","react"]', NOW()),
('Deploy infra patch', 'Security patch rollout', 'High', 'Created', NULL, 26, 6.0, '["devops","infra"]', NOW());

-- ---------- Algorithm config (weights) ----------
-- If algorithm_config already has these keys, you may want to UPDATE instead of INSERT
INSERT INTO algorithm_config (`key`,`value`) VALUES
('w1_availability','0.4'),
('w2_performance','0.5'),
('w3_current_tasks','0.2'),
('min_skill_match_factor','0.2'),
('skill_match_method','fraction')
ON DUPLICATE KEY UPDATE `value`=VALUES(`value`);

USE task_balancer;

-- =========================
-- Seed: performance_history
-- =========================
-- NOTE: each INSERT uses scalar subqueries to resolve member_id and task_id.
INSERT INTO performance_history (member_id, task_id, completion_time_hours, quality_score, recorded_at)
VALUES
((SELECT id FROM team_members WHERE name='Amaresh Kalavara' LIMIT 1),
 (SELECT id FROM tasks WHERE title='Process customer refund' LIMIT 1),
 1.25, 0.96, NOW()),

((SELECT id FROM team_members WHERE name='Yasaswini Dolla' LIMIT 1),
 (SELECT id FROM tasks WHERE title='Run content ingestion batch' LIMIT 1),
 3.50, 0.88, NOW()),

((SELECT id FROM team_members WHERE name='Shivansh Sharma' LIMIT 1),
 NULL,
 2.00, 0.79, NOW()),

((SELECT id FROM team_members WHERE name='Gokul V R' LIMIT 1),
 (SELECT id FROM tasks WHERE title='LLM prompt tuning' LIMIT 1),
 4.75, 0.91, NOW()),

((SELECT id FROM team_members WHERE name='Meetul Kumar' LIMIT 1),
 (SELECT id FROM tasks WHERE title='Frontend bugfix' LIMIT 1),
 2.50, 0.87, NOW()),

((SELECT id FROM team_members WHERE name='Tanooj Boyapally' LIMIT 1),
 (SELECT id FROM tasks WHERE title='Deploy infra patch' LIMIT 1),
 5.75, 0.90, NOW()),

((SELECT id FROM team_members WHERE name='Pravin N' LIMIT 1),
 NULL,
 3.20, 0.85, NOW()),

((SELECT id FROM team_members WHERE name='Shaik Mahaboob Roshan' LIMIT 1),
 NULL,
 1.80, 0.84, NOW())
;

-- ===================================
-- Seed: task_assignments (audit entries)
-- ===================================
-- We'll create a few assignment audit rows for the existing sample tasks.
-- Use JSON for score_breakdown; ensure your MySQL version supports JSON type.

INSERT INTO task_assignments (task_id, member_id, team_id, assigned_at, algorithm_used, score_breakdown)
VALUES
(
  (SELECT id FROM tasks WHERE title='Process customer refund' LIMIT 1),
  (SELECT id FROM team_members WHERE name='Amaresh Kalavara' LIMIT 1),
  (SELECT team_id FROM tasks WHERE title='Process customer refund' LIMIT 1),
  DATE_SUB(NOW(), INTERVAL 2 DAY),
  'skill_matched_v1',
  JSON_OBJECT(
    'availability', 0.95,
    'availability_w_contrib', 0.95 * 0.4,
    'performance_score', 0.96,
    'performance_w_contrib', 0.96 * 0.5,
    'current_tasks', 0,
    'current_tasks_w_contrib', - (0 * 0.2),
    'skill_match_factor', 1.0,
    'final_score', (0.95*0.4 + 0.96*0.5 - 0*0.2) * 1.0
  )
),

(
  (SELECT id FROM tasks WHERE title='Run content ingestion batch' LIMIT 1),
  (SELECT id FROM team_members WHERE name='Christina Divyalekha' LIMIT 1),
  (SELECT team_id FROM tasks WHERE title='Run content ingestion batch' LIMIT 1),
  DATE_SUB(NOW(), INTERVAL 1 DAY),
  'skill_matched_v1',
  JSON_OBJECT(
    'availability', 0.86,
    'availability_w_contrib', 0.86 * 0.4,
    'performance_score', 0.82,
    'performance_w_contrib', 0.82 * 0.5,
    'current_tasks', 1,
    'current_tasks_w_contrib', - (1 * 0.2),
    'skill_match_factor', 1.0,
    'final_score', (0.86*0.4 + 0.82*0.5 - 1*0.2) * 1.0
  )
),

(
  (SELECT id FROM tasks WHERE title='LLM prompt tuning' LIMIT 1),
  (SELECT id FROM team_members WHERE name='Samreen Ahmad' LIMIT 1),
  (SELECT team_id FROM tasks WHERE title='LLM prompt tuning' LIMIT 1),
  DATE_SUB(NOW(), INTERVAL 3 DAY),
  'skill_matched_v1',
  JSON_OBJECT(
    'availability', 0.90,
    'availability_w_contrib', 0.90 * 0.4,
    'performance_score', 0.88,
    'performance_w_contrib', 0.88 * 0.5,
    'current_tasks', 0,
    'current_tasks_w_contrib', - (0 * 0.2),
    'skill_match_factor', 1.0,
    'final_score', (0.90*0.4 + 0.88*0.5 - 0*0.2) * 1.0
  )
),

(
  (SELECT id FROM tasks WHERE title='Frontend bugfix' LIMIT 1),
  (SELECT id FROM team_members WHERE name='Meetul Kumar' LIMIT 1),
  (SELECT team_id FROM tasks WHERE title='Frontend bugfix' LIMIT 1),
  DATE_SUB(NOW(), INTERVAL 5 HOUR),
  'skill_matched_v1',
  JSON_OBJECT(
    'availability', 0.90,
    'availability_w_contrib', 0.90 * 0.4,
    'performance_score', 0.88,
    'performance_w_contrib', 0.88 * 0.5,
    'current_tasks', 1,
    'current_tasks_w_contrib', - (1 * 0.2),
    'skill_match_factor', 1.0,
    'final_score', (0.90*0.4 + 0.88*0.5 - 1*0.2) * 1.0
  )
),

(
  (SELECT id FROM tasks WHERE title='Deploy infra patch' LIMIT 1),
  (SELECT id FROM team_members WHERE name='Tanooj Boyapally' LIMIT 1),
  (SELECT team_id FROM tasks WHERE title='Deploy infra patch' LIMIT 1),
  DATE_SUB(NOW(), INTERVAL 10 HOUR),
  'skill_matched_v1',
  JSON_OBJECT(
    'availability', 0.92,
    'availability_w_contrib', 0.92 * 0.4,
    'performance_score', 0.90,
    'performance_w_contrib', 0.90 * 0.5,
    'current_tasks', 0,
    'current_tasks_w_contrib', - (0 * 0.2),
    'skill_match_factor', 1.0,
    'final_score', (0.92*0.4 + 0.90*0.5 - 0*0.2) * 1.0
  )
);

-- ============================================
-- OPTIONAL: make tasks table reflect these assignments
-- (keeps assigned_to/status consistent with audit rows)
-- ============================================
UPDATE tasks t
JOIN task_assignments ta ON ta.task_id = t.id
SET t.assigned_to = ta.member_id, t.status = 'In Progress', t.assigned_at = ta.assigned_at
WHERE t.title IN (
  'Process customer refund',
  'Run content ingestion batch',
  'LLM prompt tuning',
  'Frontend bugfix',
  'Deploy infra patch'
);

-- Fix threads for known teams (based on the sheet)
UPDATE teams
SET thread = CASE
  WHEN name = 'Delivery Support' THEN 'Stark Initiative'
  WHEN name = 'pEoC Support' THEN 'pEoC Support'
  WHEN name = 'Content Creation and Visit' THEN 'Content Creation and Visit'
  WHEN name = 'muCongnitron' THEN 'muCongnitron'
  WHEN name = 'Wadhwani (Platform Team)' THEN 'Platform Team'
  WHEN name = 'Dashboard' THEN 'Dashboard'
  WHEN name = 'Content Ingestion' THEN 'Content Ingestion'
  WHEN name = 'Cloud' THEN 'Cloud'
  WHEN name = 'Testing' THEN 'Testing'
  WHEN name = 'Chatbot UI' THEN 'Chatbot UI'
  WHEN name = 'BIAL (Infra Team)' THEN 'Infra Team'
  WHEN name = 'Data Science Team' THEN 'Data Science Team'
  WHEN name = 'Training (Phase 1 Operations)' THEN 'Phase 1 Operations'
  WHEN name = 'Evaluations & Question Paper' THEN 'Evaluations & Question Paper'
  WHEN name = 'Phase 0 Operations' THEN 'Phase 0 Operations'
  WHEN name = 'Recruitment (Lateral)' THEN 'Lateral'
  WHEN name = 'Fresher' THEN 'Fresher'
  WHEN name = 'muNerva Frontend' THEN 'muNerva Frontend'
  WHEN name = 'muAoPS Research' THEN 'muAoPS Research'
  WHEN name = 'SDLC' THEN 'SDLC'
  WHEN name = 'muFlow' THEN 'muFlow'
  WHEN name = 'AI4NS (muAoPS Auto Generation)' THEN 'muAoPS Auto Generation'
  WHEN name = 'muQI Frontend' THEN 'muQI Frontend'
  WHEN name = 'muQI Prompt and muPDNA' THEN 'muQI Prompt and muPDNA Creation'
  WHEN name = 'Data Quality using muQI' THEN 'Data Quality using muQI'
  WHEN name = 'DevOps (Deployment Ops)' THEN 'Deployment Ops'
  WHEN name = 'LLM Ops' THEN 'LLM Ops'
  WHEN name = 'muTalos' THEN 'muTalos Challenger UI'
  WHEN name = 'Delivery Support Requests' THEN 'Delivery Support Requests'
  WHEN name = 'Analysing Obvious Gap' THEN 'Analysing Obvious Gap'
  WHEN name = 'Algos (RL + LLM Research)' THEN 'RL + LLM Research'
  WHEN name = 'muNerva Backend' THEN 'muNerva Backend'
  WHEN name = 'muImpromptu' THEN 'muImpromptu'
  WHEN name = 'Labs (Lazarus)' THEN 'Lazarus'
  WHEN name = 'Bucky' THEN 'Bucky'
  WHEN name = 'Digital Assistant' THEN 'Digital Assistant'
  WHEN name = 'DA apps - Minutes Bot' THEN 'DA apps - Minutes Bot'
  ELSE thread -- leave unchanged if not in CASE
END
WHERE name IN (
  'Delivery Support','pEoC Support','Content Creation and Visit','muCongnitron',
  'Wadhwani (Platform Team)','Dashboard','Content Ingestion','Cloud','Testing','Chatbot UI',
  'BIAL (Infra Team)','Data Science Team','Training (Phase 1 Operations)',
  'Evaluations & Question Paper','Phase 0 Operations','Recruitment (Lateral)','Fresher',
  'muNerva Frontend','muAoPS Research','SDLC','muFlow','AI4NS (muAoPS Auto Generation)',
  'muQI Frontend','muQI Prompt and muPDNA','Data Quality using muQI','DevOps (Deployment Ops)',
  'LLM Ops','muTalos','Delivery Support Requests','Analysing Obvious Gap',
  'Algos (RL + LLM Research)','muNerva Backend','muImpromptu','Labs (Lazarus)',
  'Bucky','Digital Assistant','DA apps - Minutes Bot'
);

-- 3) Populate the textual team and garden fields in team_members to reflect the current relations:
UPDATE team_members tm
JOIN teams t ON tm.team_id = t.id
JOIN gardens g ON t.garden_id = g.id
SET tm.team = t.name,
    tm.garden = g.name;

-- 4) Optional: Ensure team_lead text is populated from teams where missing (if you want)
--    (only updates where team_lead is NULL or empty)
UPDATE teams
JOIN (
  SELECT id, team_lead FROM teams
) src ON src.id = teams.id
SET teams.team_lead = COALESCE(NULLIF(teams.team_lead,''), src.team_lead)
WHERE teams.team_lead IS NULL OR teams.team_lead = '';
-- 4) Optional: Ensure team_lead text is populated from teams where missing (if you want)
--    (only updates where team_lead is NULL or empty)

