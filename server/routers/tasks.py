"""Task management endpoints."""
from fastapi import APIRouter, HTTPException
from typing import List, Optional
from datetime import datetime
import json
from server.database import db
from server.models import Task, TaskCreate, TaskUpdate, TaskAssignmentResponse
from server.algorithm import assign_task_to_member, parse_skills

router = APIRouter()


@router.get("/", response_model=List[Task])
async def get_tasks(
    team_id: Optional[int] = None,
    garden_id: Optional[int] = None,
    assigned_to: Optional[int] = None,
    status: Optional[str] = None,
    include_unassigned: Optional[bool] = False
):
    """Get all tasks with optional filters.
    
    Args:
        team_id: Filter by team_id
        garden_id: Filter by garden_id (gets tasks from all teams in the garden)
        assigned_to: Filter by assigned_to member_id
        status: Filter by status
        include_unassigned: If True and team_id is provided, also include tasks from the team 
                          that may not have team_id set but are assigned to team members
    """
    # include assigned member name when available
    query = "SELECT t.*, tm.name AS assigned_member_name FROM tasks t LEFT JOIN team_members tm ON t.assigned_to = tm.id WHERE 1=1"
    conditions = []
    params = []
    
    if garden_id:
        # Get tasks from all teams in the garden
        conditions.append("""
            (t.team_id IN (SELECT id FROM teams WHERE garden_id = %s) 
             OR t.assigned_to IN (SELECT id FROM team_members WHERE team_id IN (SELECT id FROM teams WHERE garden_id = %s)))
        """)
        params.append(garden_id)
        params.append(garden_id)
    elif team_id:
        if include_unassigned:
            # Include both tasks with explicit team_id AND tasks assigned to members of this team
            conditions.append("""
                (t.team_id = %s OR t.assigned_to IN 
                    (SELECT id FROM team_members WHERE team_id = %s))
            """)
            params.append(team_id)
            params.append(team_id)
        else:
            # Only tasks with explicit team_id
            conditions.append("t.team_id = %s")
            params.append(team_id)
    
    if assigned_to:
        conditions.append("t.assigned_to = %s")
        params.append(assigned_to)
    
    if status:
        conditions.append("t.status = %s")
        params.append(status)
    
    if conditions:
        query += " AND " + " AND ".join(conditions)
    
    query += " ORDER BY t.created_at DESC"
    
    # Debug: log the final query and params to help diagnose SQL errors
    try:
        print('DEBUG: get_tasks SQL:', query, 'params=', tuple(params) if params else None)
    except Exception:
        pass
    tasks = db.execute_query(query, tuple(params) if params else None)
    return tasks


@router.get("/{task_id}", response_model=Task)
async def get_task(task_id: int):
    """Get a specific task by ID."""
    query = "SELECT t.*, tm.name AS assigned_member_name FROM tasks t LEFT JOIN team_members tm ON t.assigned_to = tm.id WHERE t.id = %s"
    tasks = db.execute_query(query, (task_id,))
    
    if not tasks:
        raise HTTPException(status_code=404, detail="Task not found")
    
    return tasks[0]


@router.post("/", response_model=Task)
async def create_task(task: TaskCreate):
    """Create a new task."""
    # Verify team exists if provided
    if task.team_id:
        team_query = "SELECT id FROM teams WHERE id = %s AND active = TRUE"
        teams = db.execute_query(team_query, (task.team_id,))
        if not teams:
            raise HTTPException(status_code=404, detail="Team not found or inactive")
    
    # If manually assigned, verify member exists
    if task.assigned_to:
        member_query = "SELECT id FROM team_members WHERE id = %s AND active = TRUE"
        members = db.execute_query(member_query, (task.assigned_to,))
        if not members:
            raise HTTPException(status_code=404, detail="Team member not found or inactive")
        
        # Verify member belongs to the team if team_id is provided
        if task.team_id:
            member_team_query = "SELECT team_id FROM team_members WHERE id = %s"
            member_teams = db.execute_query(member_team_query, (task.assigned_to,))
            if member_teams and member_teams[0]['team_id'] != task.team_id:
                raise HTTPException(
                    status_code=400,
                    detail="Member does not belong to the specified team"
                )
    
    query = """
        INSERT INTO tasks 
        (title, description, priority, status, assigned_to, team_id, estimated_hours, required_skills)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
    """
    task_id = db.execute_insert(
        query,
        (task.title, task.description, task.priority, task.status,
         task.assigned_to, task.team_id, task.estimated_hours, task.required_skills)
    )
    
    # If assigned, update member's task count and create assignment record
    if task.assigned_to:
        update_member_query = """
            UPDATE team_members 
            SET current_task_count = current_task_count + 1,
                last_task_assigned = NOW()
            WHERE id = %s
        """
        db.execute_update(update_member_query, (task.assigned_to,))
        
        # Create assignment record
        assignment_query = """
            INSERT INTO task_assignments (task_id, member_id, team_id, assigned_at, algorithm_used, score_breakdown)
            VALUES (%s, %s, %s, NOW(), 'manual', %s)
        """
        score_breakdown = json.dumps({"method": "manual_assignment"})
        db.execute_insert(
            assignment_query,
            (task_id, task.assigned_to, task.team_id, score_breakdown)
        )
        
        # Update task status and assigned_at
        update_task_query = """
            UPDATE tasks 
            SET status = 'In Progress', assigned_at = NOW()
            WHERE id = %s
        """
        db.execute_update(update_task_query, (task_id,))
    else:
        # If task was not manually assigned but has a team, try automatic assignment
        if task.team_id:
            try:
                required_skills = parse_skills(task.required_skills)
                assignment_result = assign_task_to_member(task.team_id, required_skills, None)

                # Update task with automatic assignment
                update_query = """
                    UPDATE tasks 
                    SET assigned_to = %s, status = 'In Progress', assigned_at = NOW()
                    WHERE id = %s
                """
                db.execute_update(update_query, (assignment_result['assigned_member_id'], task_id))

                # Update member's task count
                update_member_query = """
                    UPDATE team_members 
                    SET current_task_count = current_task_count + 1,
                        last_task_assigned = NOW()
                    WHERE id = %s
                """
                db.execute_update(update_member_query, (assignment_result['assigned_member_id'],))

                # Create assignment record
                assignment_query = """
                    INSERT INTO task_assignments (task_id, member_id, team_id, assigned_at, algorithm_used, score_breakdown)
                    VALUES (%s, %s, %s, NOW(), %s, %s)
                """
                score_breakdown_json = json.dumps(assignment_result['score_breakdown'])
                db.execute_insert(
                    assignment_query,
                    (task_id, assignment_result['assigned_member_id'], task.team_id,
                     assignment_result['algorithm'], score_breakdown_json)
                )
            except Exception as e:
                # If auto-assignment fails, leave task unassigned but don't fail creation
                # Log error server-side
                print('Auto-assignment failed for task', task_id, 'error:', e)
    
    return await get_task(task_id)


@router.post("/{task_id}/assign", response_model=TaskAssignmentResponse)
async def assign_task(task_id: int, team_id: Optional[int] = None, second_fairest: Optional[bool] = False):
    """Automatically assign a task using the load balancing algorithm.
    
    Args:
        task_id: ID of the task to assign
        team_id: Optional team ID (uses task's team_id if not provided)
        second_fairest: If True, assign to member with second highest fairness score
    """
    print(f"DEBUG: assign_task called with task_id={task_id}, team_id={team_id}, second_fairest={second_fairest}")
    # Get task
    task = await get_task(task_id)
    
    # Use task's team_id or provided team_id
    # Note: task is a dict, not an object, so use dict access
    target_team_id = team_id or task.get('team_id') if isinstance(task, dict) else task.team_id
    if not target_team_id:
        raise HTTPException(
            status_code=400,
            detail="Team ID required for assignment. Either set task.team_id or provide team_id parameter."
        )
    
    # Verify task is not already assigned
    task_assigned_to = task.get('assigned_to') if isinstance(task, dict) else task.assigned_to
    task_status = task.get('status') if isinstance(task, dict) else task.status
    
    # Only allow assign_task for unassigned tasks (use reassign_task for changing assignments)
    if task_assigned_to:
        raise HTTPException(
            status_code=400,
            detail="Task is already assigned. Use reassign endpoint to change assignment."
        )
    
    # Parse required skills
    task_skills = task.get('required_skills') if isinstance(task, dict) else task.required_skills
    required_skills = parse_skills(task_skills)
    
    # No exclusion needed since task is not yet assigned
    exclude_member_id = None
    print(f"DEBUG: exclude_member_id={exclude_member_id}, required_skills={required_skills}")
    
    # Run algorithm with second_fairest parameter
    try:
        print(f"DEBUG: calling assign_task_to_member with second_fairest={second_fairest}")
        assignment_result = assign_task_to_member(target_team_id, required_skills, exclude_member_id, second_fairest=second_fairest)
        print(f"DEBUG: assignment_result={assignment_result}")
    except ValueError as e:
        print(f"DEBUG: ValueError in assign_task_to_member: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    
    # Update task
    update_query = """
        UPDATE tasks 
        SET assigned_to = %s, team_id = %s, status = 'In Progress', assigned_at = NOW()
        WHERE id = %s
    """
    db.execute_update(update_query, (assignment_result['assigned_member_id'], target_team_id, task_id))
    
    # Update member's task count
    update_member_query = """
        UPDATE team_members 
        SET current_task_count = current_task_count + 1,
            last_task_assigned = NOW()
        WHERE id = %s
    """
    db.execute_update(update_member_query, (assignment_result['assigned_member_id'],))
    
    # If reassigning, decrease previous member's count
    if exclude_member_id:
        decrease_query = """
            UPDATE team_members 
            SET current_task_count = GREATEST(0, current_task_count - 1)
            WHERE id = %s
        """
        db.execute_update(decrease_query, (exclude_member_id,))
    
    # Create assignment record
    assignment_query = """
        INSERT INTO task_assignments (task_id, member_id, team_id, assigned_at, algorithm_used, score_breakdown)
        VALUES (%s, %s, %s, NOW(), %s, %s)
    """
    score_breakdown_json = json.dumps(assignment_result['score_breakdown'])
    db.execute_insert(
        assignment_query,
        (task_id, assignment_result['assigned_member_id'], target_team_id,
         assignment_result['algorithm'], score_breakdown_json)
    )
    
    # Filter assignment_result to only include fields expected by TaskAssignmentResponse
    response_data = {
        'assigned_member_id': assignment_result['assigned_member_id'],
        'assigned_member_name': assignment_result['assigned_member_name'],
        'selected_garden': assignment_result['selected_garden'],
        'selected_team': assignment_result['selected_team'],
        'algorithm': assignment_result['algorithm'],
        'score_breakdown': assignment_result['score_breakdown'],
        'explanation': assignment_result['explanation']
    }
    
    return TaskAssignmentResponse(**response_data)


@router.put("/{task_id}/reassign", response_model=TaskAssignmentResponse)
async def reassign_task(task_id: int, team_id: Optional[int] = None, second_fairest: Optional[bool] = False):
    """Reassign a task to a different member.
    
    Args:
        task_id: ID of the task to reassign
        team_id: Optional team ID (uses task's team_id if not provided)
        second_fairest: If True, reassign to member with second highest fairness score
    """
    print(f"DEBUG: reassign_task called with task_id={task_id}, team_id={team_id}, second_fairest={second_fairest}")
    task = await get_task(task_id)
    
    # Get the current assigned member (to exclude from new assignment)
    current_assigned = task.get('assigned_to') if isinstance(task, dict) else task.assigned_to
    target_team_id = team_id or (task.get('team_id') if isinstance(task, dict) else task.team_id)
    
    if not target_team_id:
        raise HTTPException(
            status_code=400,
            detail="Team ID required for reassignment. Either set task.team_id or provide team_id parameter."
        )
    
    # Parse required skills
    task_skills = task.get('required_skills') if isinstance(task, dict) else task.required_skills
    required_skills = parse_skills(task_skills)
    
    # Run algorithm to find best new member (excluding current assignee)
    try:
        print(f"DEBUG: calling assign_task_to_member to reassign (excluding member {current_assigned})")
        assignment_result = assign_task_to_member(target_team_id, required_skills, current_assigned, second_fairest=second_fairest)
        print(f"DEBUG: reassignment_result={assignment_result}")
    except ValueError as e:
        print(f"DEBUG: ValueError in assign_task_to_member: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    
    # Update task with new assignment and set status to 'In Progress' (NOT 'Reassigned')
    update_query = """
        UPDATE tasks 
        SET assigned_to = %s, team_id = %s, status = 'In Progress', assigned_at = NOW()
        WHERE id = %s
    """
    db.execute_update(update_query, (assignment_result['assigned_member_id'], target_team_id, task_id))
    
    # Only update member task counts if reassigned to a DIFFERENT member
    new_assigned = assignment_result['assigned_member_id']
    
    if current_assigned != new_assigned:
        # Update new member's task count (increment)
        update_member_query = """
            UPDATE team_members 
            SET current_task_count = current_task_count + 1,
                last_task_assigned = NOW()
            WHERE id = %s
        """
        db.execute_update(update_member_query, (new_assigned,))
        
        # Decrease previous member's count (decrement)
        if current_assigned:
            decrease_query = """
                UPDATE team_members 
                SET current_task_count = GREATEST(0, current_task_count - 1)
                WHERE id = %s
            """
            db.execute_update(decrease_query, (current_assigned,))
    else:
        # Same person: just update last_task_assigned timestamp
        update_member_query = """
            UPDATE team_members 
            SET last_task_assigned = NOW()
            WHERE id = %s
        """
        db.execute_update(update_member_query, (new_assigned,))
    
    # Create assignment audit record
    assignment_query = """
        INSERT INTO task_assignments (task_id, member_id, team_id, assigned_at, algorithm_used, score_breakdown)
        VALUES (%s, %s, %s, NOW(), %s, %s)
    """
    score_breakdown_json = json.dumps(assignment_result['score_breakdown'])
    db.execute_insert(
        assignment_query,
        (task_id, assignment_result['assigned_member_id'], target_team_id,
         assignment_result['algorithm'], score_breakdown_json)
    )
    
    # Return assignment result
    response_data = {
        'assigned_member_id': assignment_result['assigned_member_id'],
        'assigned_member_name': assignment_result['assigned_member_name'],
        'selected_garden': assignment_result['selected_garden'],
        'selected_team': assignment_result['selected_team'],
        'algorithm': assignment_result['algorithm'],
        'score_breakdown': assignment_result['score_breakdown'],
        'explanation': assignment_result['explanation']
    }
    
    return TaskAssignmentResponse(**response_data)


@router.put("/{task_id}", response_model=Task)
async def update_task(task_id: int, task_update: TaskUpdate):
    """Update a task."""
    current = await get_task(task_id)
    
    updates = []
    params = []
    
    if task_update.title is not None:
        updates.append("title = %s")
        params.append(task_update.title)
    
    if task_update.description is not None:
        updates.append("description = %s")
        params.append(task_update.description)
    
    if task_update.priority is not None:
        updates.append("priority = %s")
        params.append(task_update.priority)
    
    if task_update.status is not None:
        updates.append("status = %s")
        params.append(task_update.status)
        
        # Handle status changes
        if task_update.status == 'Completed' and current['status'] != 'Completed':
            updates.append("completed_at = NOW()")
        elif task_update.status != 'Completed':
            updates.append("completed_at = NULL")
    
    if task_update.assigned_to is not None:
        # Verify member exists
        member_query = "SELECT id, team_id FROM team_members WHERE id = %s AND active = TRUE"
        members = db.execute_query(member_query, (task_update.assigned_to,))
        if not members:
            raise HTTPException(status_code=404, detail="Team member not found or inactive")
        
        old_assigned = current['assigned_to']
        new_assigned = task_update.assigned_to
        
        # Update task counts
        if old_assigned and old_assigned != new_assigned:
            decrease_query = """
                UPDATE team_members 
                SET current_task_count = GREATEST(0, current_task_count - 1)
                WHERE id = %s
            """
            db.execute_update(decrease_query, (old_assigned,))
        
        if new_assigned != old_assigned:
            increase_query = """
                UPDATE team_members 
                SET current_task_count = current_task_count + 1,
                    last_task_assigned = NOW()
                WHERE id = %s
            """
            db.execute_update(increase_query, (new_assigned,))
        
        updates.append("assigned_to = %s")
        params.append(task_update.assigned_to)
        
        if current['assigned_at'] is None:
            updates.append("assigned_at = NOW()")
    
    if task_update.estimated_hours is not None:
        updates.append("estimated_hours = %s")
        params.append(task_update.estimated_hours)
    
    if not updates:
        return current
    
    params.append(task_id)
    query = f"UPDATE tasks SET {', '.join(updates)} WHERE id = %s"
    db.execute_update(query, tuple(params))
    
    return await get_task(task_id)


@router.post("/{task_id}/complete")
async def complete_task(task_id: int, completion_time_hours: Optional[float] = None, 
                       quality_score: Optional[float] = None):
    """Mark a task as completed and update performance metrics."""
    task = await get_task(task_id)
    
    if not task.assigned_to:
        raise HTTPException(status_code=400, detail="Task is not assigned to anyone")
    
    # Update task status
    update_query = """
        UPDATE tasks 
        SET status = 'Completed', completed_at = NOW()
        WHERE id = %s
    """
    db.execute_update(update_query, (task_id,))
    
    # Decrease member's task count
    decrease_query = """
        UPDATE team_members 
        SET current_task_count = GREATEST(0, current_task_count - 1)
        WHERE id = %s
    """
    db.execute_update(decrease_query, (task.assigned_to,))
    
    # Record performance history if metrics provided
    if completion_time_hours is not None or quality_score is not None:
        # Calculate actual completion time if not provided
        if completion_time_hours is None and task.completed_at and task.assigned_at:
            # This would require datetime parsing, simplified here
            completion_time_hours = task.estimated_hours or 0.0
        
        if quality_score is None:
            quality_score = 0.85  # Default quality score
        
        perf_query = """
            INSERT INTO performance_history 
            (member_id, task_id, completion_time_hours, quality_score, recorded_at)
            VALUES (%s, %s, %s, %s, NOW())
        """
        db.execute_insert(
            perf_query,
            (task.assigned_to, task_id, completion_time_hours, quality_score)
        )
        
        # Update member's performance score (weighted average of recent tasks)
        # Simplified: average of last 10 tasks
        perf_avg_query = """
            SELECT AVG(quality_score) as avg_score
            FROM performance_history
            WHERE member_id = %s
            ORDER BY recorded_at DESC
            LIMIT 10
        """
        perf_results = db.execute_query(perf_avg_query, (task.assigned_to,))
        if perf_results and perf_results[0]['avg_score']:
            new_perf_score = float(perf_results[0]['avg_score'])
            update_perf_query = """
                UPDATE team_members 
                SET performance_score = %s
                WHERE id = %s
            """
            db.execute_update(update_perf_query, (new_perf_score, task.assigned_to))
    
    return {"message": "Task completed successfully", "task_id": task_id}


@router.delete("/{task_id}")
async def delete_task(task_id: int):
    """Delete a task."""
    task = await get_task(task_id)
    
    # If assigned, decrease member's count
    if task['assigned_to']:
        decrease_query = """
            UPDATE team_members 
            SET current_task_count = GREATEST(0, current_task_count - 1)
            WHERE id = %s
        """
        db.execute_update(decrease_query, (task['assigned_to'],))
    
    query = "DELETE FROM tasks WHERE id = %s"
    db.execute_update(query, (task_id,))
    
    return {"message": "Task deleted successfully"}

