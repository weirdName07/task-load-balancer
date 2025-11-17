-- Migration script to update tasks without team_id based on assigned member's team
-- This fixes the issue where existing tasks don't appear in TaskManagement or Analytics

USE task_balancer;

-- First, let's see what tasks don't have a team_id
SELECT COUNT(*) as orphaned_tasks 
FROM tasks 
WHERE team_id IS NULL;

-- Update tasks that have an assigned_to member - set team_id from member's team
UPDATE tasks t
SET t.team_id = (
    SELECT team_id 
    FROM team_members tm 
    WHERE tm.id = t.assigned_to 
    LIMIT 1
)
WHERE t.team_id IS NULL AND t.assigned_to IS NOT NULL;

-- For tasks that don't have assigned_to, try to match based on garden if possible
-- This is a fallback - these tasks might need manual review
-- If a task has no assigned_to, it's harder to determine which team it belongs to

-- Show remaining orphaned tasks (these need manual intervention)
SELECT id, title, assigned_to, team_id 
FROM tasks 
WHERE team_id IS NULL;

-- Optional: If all remaining orphaned tasks have no assignments, you might want to:
-- 1. Manually assign them to a team, or
-- 2. Delete them if they're test data

-- Verify the update worked
SELECT COUNT(*) as tasks_with_team_id
FROM tasks
WHERE team_id IS NOT NULL;

SELECT COUNT(*) as tasks_without_team_id
FROM tasks
WHERE team_id IS NULL;
