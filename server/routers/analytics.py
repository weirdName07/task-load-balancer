"""Analytics and reporting endpoints."""
from fastapi import APIRouter, HTTPException
from typing import List, Optional
from server.database import db
from server.models import WorkloadAnalytics, FairnessMetrics

router = APIRouter()


@router.get("/workload/{team_id}", response_model=WorkloadAnalytics)
async def get_workload_analytics(team_id: int):
    """Get workload analytics for a specific team."""
    # Verify team exists
    team_query = "SELECT id, name FROM teams WHERE id = %s"
    teams = db.execute_query(team_query, (team_id,))
    if not teams:
        raise HTTPException(status_code=404, detail="Team not found")
    
    team_name = teams[0]['name']
    
    # Get all active members in the team
    members_query = """
        SELECT id, name, current_task_count, availability_status, performance_score
        FROM team_members
        WHERE team_id = %s AND active = TRUE
    """
    members = db.execute_query(members_query, (team_id,))
    
    # Get total tasks for the team
    tasks_query = """
        SELECT COUNT(*) as total FROM tasks WHERE team_id = %s
    """
    tasks_result = db.execute_query(tasks_query, (team_id,))
    total_tasks = tasks_result[0]['total'] if tasks_result else 0
    
    # Calculate average workload
    if members:
        total_workload = sum(m['current_task_count'] for m in members)
        avg_workload = total_workload / len(members)
    else:
        avg_workload = 0.0
    
    # Build member workloads list
    member_workloads = [
        {
            "member_id": m['id'],
            "member_name": m['name'],
            "current_task_count": m['current_task_count'],
            "availability_status": float(m['availability_status']),
            "performance_score": float(m['performance_score'])
        }
        for m in members
    ]
    
    return WorkloadAnalytics(
        team_id=team_id,
        team_name=team_name,
        total_members=len(members),
        total_tasks=total_tasks,
        average_workload=avg_workload,
        member_workloads=member_workloads
    )


@router.get("/fairness/{team_id}", response_model=FairnessMetrics)
async def get_fairness_metrics(team_id: int):
    """Get fairness metrics for task distribution in a team."""
    # Verify team exists
    team_query = "SELECT id, name FROM teams WHERE id = %s"
    teams = db.execute_query(team_query, (team_id,))
    if not teams:
        raise HTTPException(status_code=404, detail="Team not found")
    
    team_name = teams[0]['name']
    
    # Get workload distribution
    members_query = """
        SELECT current_task_count
        FROM team_members
        WHERE team_id = %s AND active = TRUE
    """
    members = db.execute_query(members_query, (team_id,))
    
    if not members:
        return FairnessMetrics(
            team_id=team_id,
            team_name=team_name,
            workload_variance=0.0,
            workload_std_dev=0.0,
            gini_coefficient=0.0,
            fairness_score=1.0
        )
    
    workloads = [m['current_task_count'] for m in members]
    n = len(workloads)
    
    # Calculate mean
    mean = sum(workloads) / n if n > 0 else 0.0
    
    # Calculate variance
    variance = sum((x - mean) ** 2 for x in workloads) / n if n > 0 else 0.0
    
    # Calculate standard deviation
    std_dev = variance ** 0.5
    
    # Calculate Gini coefficient
    sorted_workloads = sorted(workloads)
    cumsum = 0
    for i, x in enumerate(sorted_workloads, 1):
        cumsum += x * (2 * i - n - 1)
    
    if mean == 0 or n == 0:
        gini = 0.0
    else:
        gini = cumsum / (n * n * mean)
    
    # Calculate fairness score (0-1, higher is better)
    # Based on inverse of coefficient of variation and Gini
    if mean > 0:
        coefficient_of_variation = std_dev / mean
        fairness_score = max(0.0, min(1.0, 1.0 - (coefficient_of_variation * 0.5) - (gini * 0.5)))
    else:
        fairness_score = 1.0  # Perfect fairness if no workload
    
    return FairnessMetrics(
        team_id=team_id,
        team_name=team_name,
        workload_variance=float(variance),
        workload_std_dev=float(std_dev),
        gini_coefficient=float(gini),
        fairness_score=float(fairness_score)
    )


@router.get("/performance/{team_id}")
async def get_performance_metrics(team_id: int):
    """Get performance metrics for team members."""
    # Verify team exists
    team_query = "SELECT id, name FROM teams WHERE id = %s"
    teams = db.execute_query(team_query, (team_id,))
    if not teams:
        raise HTTPException(status_code=404, detail="Team not found")
    
    # Get member performance data
    perf_query = """
        SELECT 
            tm.id,
            tm.name,
            tm.performance_score,
            tm.current_task_count,
            tm.availability_status,
            COUNT(DISTINCT t.id) as total_tasks_assigned,
            COUNT(DISTINCT CASE WHEN t.status = 'Completed' THEN t.id END) as completed_tasks,
            AVG(ph.quality_score) as avg_quality_score,
            AVG(ph.completion_time_hours) as avg_completion_time
        FROM team_members tm
        LEFT JOIN tasks t ON t.assigned_to = tm.id
        LEFT JOIN performance_history ph ON ph.member_id = tm.id
        WHERE tm.team_id = %s AND tm.active = TRUE
        GROUP BY tm.id, tm.name, tm.performance_score, tm.current_task_count, tm.availability_status
        ORDER BY tm.performance_score DESC
    """
    results = db.execute_query(perf_query, (team_id,))
    
    return {
        "team_id": team_id,
        "team_name": teams[0]['name'],
        "members": [
            {
                "member_id": r['id'],
                "member_name": r['name'],
                "performance_score": float(r['performance_score'] or 0),
                "current_task_count": r['current_task_count'],
                "availability_status": float(r['availability_status'] or 0),
                "total_tasks_assigned": r['total_tasks_assigned'] or 0,
                "completed_tasks": r['completed_tasks'] or 0,
                "avg_quality_score": float(r['avg_quality_score'] or 0),
                "avg_completion_time": float(r['avg_completion_time'] or 0)
            }
            for r in results
        ]
    }


@router.get("/garden/{garden_id}")
async def get_garden_analytics(garden_id: int):
    """Get analytics for a specific garden."""
    # Verify garden exists
    garden_query = "SELECT id, name FROM gardens WHERE id = %s"
    gardens = db.execute_query(garden_query, (garden_id,))
    if not gardens:
        raise HTTPException(status_code=404, detail="Garden not found")
    
    garden_name = gardens[0]['name']
    
    # Get all teams in the garden
    teams_query = """
        SELECT id, name FROM teams WHERE garden_id = %s AND active = TRUE
    """
    teams = db.execute_query(teams_query, (garden_id,))
    team_ids = [t['id'] for t in teams]
    
    # Get total members in garden
    if team_ids:
        placeholders = ','.join(['%s'] * len(team_ids))
        members_query = f"""
            SELECT COUNT(*) as count, AVG(current_task_count) as avg_workload,
                   AVG(availability_status) as avg_availability,
                   AVG(performance_score) as avg_performance
            FROM team_members
            WHERE team_id IN ({placeholders}) AND active = TRUE
        """
        members_result = db.execute_query(members_query, tuple(team_ids))
    else:
        members_result = [{'count': 0, 'avg_workload': 0, 'avg_availability': 0, 'avg_performance': 0}]
    
    # Get total tasks in garden
    if team_ids:
        placeholders = ','.join(['%s'] * len(team_ids))
        tasks_query = f"""
            SELECT 
                COUNT(*) as total,
                COUNT(CASE WHEN status = 'Created' THEN 1 END) as created,
                COUNT(CASE WHEN status = 'In Progress' THEN 1 END) as in_progress,
                COUNT(CASE WHEN status = 'Completed' THEN 1 END) as completed
            FROM tasks
            WHERE team_id IN ({placeholders})
        """
        tasks_result = db.execute_query(tasks_query, tuple(team_ids))
    else:
        tasks_result = [{'total': 0, 'created': 0, 'in_progress': 0, 'completed': 0}]
    
    # Get team-level summary
    team_summaries = []
    for team in teams:
        team_members_query = """
            SELECT COUNT(*) as member_count, 
                   SUM(current_task_count) as total_tasks,
                   AVG(current_task_count) as avg_workload
            FROM team_members
            WHERE team_id = %s AND active = TRUE
        """
        team_members = db.execute_query(team_members_query, (team['id'],))
        team_summaries.append({
            'team_id': team['id'],
            'team_name': team['name'],
            'member_count': team_members[0]['member_count'] if team_members else 0,
            'total_tasks': team_members[0]['total_tasks'] if team_members and team_members[0]['total_tasks'] else 0,
            'avg_workload': float(team_members[0]['avg_workload'] or 0) if team_members else 0
        })
    
    return {
        'garden_id': garden_id,
        'garden_name': garden_name,
        'total_teams': len(teams),
        'total_members': members_result[0]['count'] if members_result else 0,
        'average_workload': float(members_result[0]['avg_workload'] or 0) if members_result else 0,
        'average_availability': float(members_result[0]['avg_availability'] or 0) if members_result else 0,
        'average_performance': float(members_result[0]['avg_performance'] or 0) if members_result else 0,
        'tasks': {
            'total': tasks_result[0]['total'] if tasks_result else 0,
            'created': tasks_result[0]['created'] if tasks_result else 0,
            'in_progress': tasks_result[0]['in_progress'] if tasks_result else 0,
            'completed': tasks_result[0]['completed'] if tasks_result else 0
        },
        'teams': team_summaries
    }


@router.get("/history/{team_id}")
async def get_task_history(team_id: int, limit: int = 50):
    """Get task completion history for a team."""
    # Join only the latest assignment row per task to avoid duplicate rows when a task has
    # multiple assignment audit entries. We select the ta record with the latest assigned_at
    # for each task using a correlated subquery.
    query = """
        SELECT 
            t.id,
            t.title,
            t.priority,
            t.status,
            t.created_at,
            t.assigned_at,
            t.completed_at,
            tm.id as member_id,
            tm.name as member_name,
            ta.algorithm_used,
            ta.score_breakdown
        FROM tasks t
        LEFT JOIN team_members tm ON t.assigned_to = tm.id
        LEFT JOIN task_assignments ta ON ta.id = (
            SELECT id FROM task_assignments WHERE task_id = t.id ORDER BY assigned_at DESC LIMIT 1
        )
        WHERE t.team_id = %s
        ORDER BY COALESCE(t.assigned_at, t.created_at) DESC
        LIMIT %s
    """
    results = db.execute_query(query, (team_id, limit))
    
    return {
        "team_id": team_id,
        "tasks": results
    }

