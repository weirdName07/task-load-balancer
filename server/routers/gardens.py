"""Garden management endpoints."""
from fastapi import APIRouter, HTTPException
from typing import List
from server.database import db
from server.models import Garden, GardenCreate

router = APIRouter()


@router.get("/", response_model=List[Garden])
async def get_gardens(active_only: bool = True):
    """Get all gardens."""
    query = "SELECT * FROM gardens"
    if active_only:
        query += " WHERE active = TRUE"
    query += " ORDER BY name"
    
    gardens = db.execute_query(query)
    return gardens


@router.get("/{garden_id}", response_model=Garden)
async def get_garden(garden_id: int):
    """Get a specific garden by ID."""
    query = "SELECT * FROM gardens WHERE id = %s"
    gardens = db.execute_query(query, (garden_id,))
    
    if not gardens:
        raise HTTPException(status_code=404, detail="Garden not found")
    
    return gardens[0]


@router.post("/", response_model=Garden)
async def create_garden(garden: GardenCreate):
    """Create a new garden."""
    query = """
        INSERT INTO gardens (name, exec_sponsor, description, active)
        VALUES (%s, %s, %s, %s)
    """
    garden_id = db.execute_insert(
        query,
        (garden.name, garden.exec_sponsor, garden.description, garden.active)
    )
    
    return await get_garden(garden_id)


@router.put("/{garden_id}", response_model=Garden)
async def update_garden(garden_id: int, garden: GardenCreate):
    """Update a garden."""
    # Check if exists
    await get_garden(garden_id)
    
    query = """
        UPDATE gardens
        SET name = %s, exec_sponsor = %s, description = %s, active = %s
        WHERE id = %s
    """
    db.execute_update(
        query,
        (garden.name, garden.exec_sponsor, garden.description, garden.active, garden_id)
    )
    
    return await get_garden(garden_id)


@router.delete("/{garden_id}")
async def delete_garden(garden_id: int):
    """Delete (deactivate) a garden."""
    await get_garden(garden_id)
    
    query = "UPDATE gardens SET active = FALSE WHERE id = %s"
    db.execute_update(query, (garden_id,))
    
    return {"message": "Garden deactivated successfully"}


@router.get("/{garden_id}/overview")
async def get_garden_overview(garden_id: int):
    """Get overview statistics for a specific garden."""
    # Get garden info
    garden_query = "SELECT * FROM gardens WHERE id = %s"
    gardens = db.execute_query(garden_query, (garden_id,))
    
    if not gardens:
        raise HTTPException(status_code=404, detail="Garden not found")
    
    # Count teams in garden
    teams_query = "SELECT COUNT(*) as count FROM teams WHERE garden_id = %s"
    teams_result = db.execute_query(teams_query, (garden_id,))
    total_teams = teams_result[0]['count'] if teams_result else 0
    
    # Count tasks in garden
    tasks_query = """
        SELECT 
            COUNT(*) as total,
            SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed,
            SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) as in_progress
        FROM tasks t
        JOIN teams tm ON t.team_id = tm.id
        WHERE tm.garden_id = %s
    """
    tasks_result = db.execute_query(tasks_query, (garden_id,))
    total_tasks = tasks_result[0]['total'] if tasks_result and tasks_result[0]['total'] else 0
    completed_tasks = tasks_result[0]['completed'] if tasks_result and tasks_result[0]['completed'] else 0
    in_progress_tasks = tasks_result[0]['in_progress'] if tasks_result and tasks_result[0]['in_progress'] else 0
    
    # Count members in garden
    members_query = """
        SELECT COUNT(*) as count FROM team_members tm
        JOIN teams t ON tm.team_id = t.id
        WHERE t.garden_id = %s
    """
    members_result = db.execute_query(members_query, (garden_id,))
    total_members = members_result[0]['count'] if members_result else 0
    
    return {
        "title": gardens[0]['name'],
        "total_gardens": 1,
        "total_teams": total_teams,
        "total_tasks": total_tasks,
        "completed_tasks": completed_tasks,
        "in_progress_tasks": in_progress_tasks,
        "total_members": total_members,
        "gardens": []
    }


@router.get("/overview/all")
async def get_all_gardens_overview():
    """Get overview statistics for all gardens."""
    # Count total gardens
    gardens_query = "SELECT id, name FROM gardens WHERE active = TRUE ORDER BY name"
    all_gardens = db.execute_query(gardens_query)
    
    total_tasks = 0
    completed_tasks = 0
    in_progress_tasks = 0
    total_teams = 0
    total_members = 0
    gardens_details = []
    
    for garden in all_gardens:
        garden_id = garden['id']
        
        # Count teams
        teams_query = "SELECT COUNT(*) as count FROM teams WHERE garden_id = %s"
        teams_result = db.execute_query(teams_query, (garden_id,))
        team_count = teams_result[0]['count'] if teams_result else 0
        total_teams += team_count
        
        # Count tasks
        tasks_query = """
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) as in_progress
            FROM tasks t
            JOIN teams tm ON t.team_id = tm.id
            WHERE tm.garden_id = %s
        """
        tasks_result = db.execute_query(tasks_query, (garden_id,))
        task_count = tasks_result[0]['total'] if tasks_result and tasks_result[0]['total'] else 0
        completed_count = tasks_result[0]['completed'] if tasks_result and tasks_result[0]['completed'] else 0
        in_prog_count = tasks_result[0]['in_progress'] if tasks_result and tasks_result[0]['in_progress'] else 0
        
        total_tasks += task_count
        completed_tasks += completed_count
        in_progress_tasks += in_prog_count
        
        # Count members
        members_query = """
            SELECT COUNT(*) as count FROM team_members tm
            JOIN teams t ON tm.team_id = t.id
            WHERE t.garden_id = %s
        """
        members_result = db.execute_query(members_query, (garden_id,))
        member_count = members_result[0]['count'] if members_result else 0
        total_members += member_count
        
        gardens_details.append({
            "id": garden_id,
            "name": garden['name'],
            "team_count": team_count,
            "task_count": task_count,
            "completed_count": completed_count,
            "member_count": member_count
        })
    
    return {
        "title": "All Gardens Overview",
        "total_gardens": len(all_gardens),
        "total_teams": total_teams,
        "total_tasks": total_tasks,
        "completed_tasks": completed_tasks,
        "in_progress_tasks": in_progress_tasks,
        "total_members": total_members,
        "gardens": gardens_details
    }


@router.get("/{garden_id}/analytics")
async def get_garden_analytics(garden_id: int):
    """Get detailed analytics for a specific garden including team breakdowns and task history."""
    # Get garden info
    garden_query = "SELECT * FROM gardens WHERE id = %s"
    gardens = db.execute_query(garden_query, (garden_id,))
    
    if not gardens:
        raise HTTPException(status_code=404, detail="Garden not found")
    
    garden_name = gardens[0]['name']
    
    # Get task status distribution for the garden
    task_status_query = """
        SELECT status, COUNT(*) as count
        FROM tasks t
        JOIN teams tm ON t.team_id = tm.id
        WHERE tm.garden_id = %s
        GROUP BY status
    """
    status_results = db.execute_query(task_status_query, (garden_id,))
    status_distribution = {item['status']: item['count'] for item in (status_results or [])}
    
    # Get team-level workload data
    team_workload_query = """
        SELECT 
            t.id,
            t.name,
            COUNT(DISTINCT tas.id) as total_tasks,
            COUNT(DISTINCT CASE WHEN tas.status = 'Completed' THEN tas.id END) as completed_tasks,
            COUNT(DISTINCT CASE WHEN tas.status = 'In Progress' THEN tas.id END) as in_progress_tasks,
            COUNT(DISTINCT tm.id) as member_count
        FROM teams t
        LEFT JOIN tasks tas ON t.id = tas.team_id
        LEFT JOIN team_members tm ON t.id = tm.team_id
        WHERE t.garden_id = %s
        GROUP BY t.id, t.name
    """
    team_results = db.execute_query(team_workload_query, (garden_id,))
    teams_data = team_results or []
    
    # Get recent task history for the garden
    history_query = """
        SELECT DISTINCT t.id, t.title, t.status, t.priority, t.created_at, 
               tm.name as team_name, 
               mem.name as member_name, 
               g.name as garden_name,
               t.assigned_at
        FROM tasks t
        LEFT JOIN teams tm ON t.team_id = tm.id
        LEFT JOIN team_members mem ON t.assigned_to = mem.id
        LEFT JOIN gardens g ON tm.garden_id = g.id
        WHERE tm.garden_id = %s OR (mem.id IS NOT NULL AND mem.team_id IN (SELECT id FROM teams WHERE garden_id = %s))
        ORDER BY COALESCE(t.assigned_at, t.created_at) DESC
        LIMIT 15
    """
    history_results = db.execute_query(history_query, (garden_id, garden_id))
    
    return {
        "garden_name": garden_name,
        "garden_id": garden_id,
        "status_distribution": status_distribution,
        "teams": teams_data,
        "recent_tasks": history_results or []
    }


@router.get("/overview/all/analytics")
async def get_all_gardens_analytics():
    """Get detailed analytics for all gardens."""
    # Get all gardens
    gardens_query = "SELECT id, name FROM gardens WHERE active = TRUE ORDER BY name"
    all_gardens = db.execute_query(gardens_query)
    
    # Task status distribution across all gardens
    task_status_query = """
        SELECT status, COUNT(*) as count
        FROM tasks t
        JOIN teams tm ON t.team_id = tm.id
        WHERE tm.garden_id IN (SELECT id FROM gardens WHERE active = TRUE)
        GROUP BY status
    """
    status_results = db.execute_query(task_status_query)
    status_distribution = {item['status']: item['count'] for item in (status_results or [])}
    
    # Garden-level workload data
    garden_workload_query = """
        SELECT 
            g.id,
            g.name,
            COUNT(DISTINCT t.id) as total_tasks,
            COUNT(DISTINCT CASE WHEN t.status = 'Completed' THEN t.id END) as completed_tasks,
            COUNT(DISTINCT CASE WHEN t.status = 'In Progress' THEN t.id END) as in_progress_tasks,
            COUNT(DISTINCT tm.id) as team_count,
            COUNT(DISTINCT mem.id) as member_count
        FROM gardens g
        LEFT JOIN teams tm ON g.id = tm.garden_id
        LEFT JOIN tasks t ON tm.id = t.team_id
        LEFT JOIN team_members mem ON tm.id = mem.team_id
        WHERE g.active = TRUE
        GROUP BY g.id, g.name
        ORDER BY g.name
    """
    garden_results = db.execute_query(garden_workload_query)
    gardens_data = garden_results or []
    
    # Get recent tasks across all gardens
    history_query = """
        SELECT DISTINCT t.id, t.title, t.status, t.priority, t.created_at, 
               COALESCE(g.name, 'Unassigned Garden') as garden_name, 
               tm.name as team_name, 
               mem.name as member_name,
               t.assigned_at
        FROM tasks t
        LEFT JOIN teams tm ON t.team_id = tm.id
        LEFT JOIN gardens g ON tm.garden_id = g.id
        LEFT JOIN team_members mem ON t.assigned_to = mem.id
        WHERE COALESCE(tm.id, t.assigned_to) IS NOT NULL
        ORDER BY COALESCE(t.assigned_at, t.created_at) DESC
        LIMIT 20
    """
    history_results = db.execute_query(history_query)
    
    return {
        "total_gardens": len(all_gardens),
        "status_distribution": status_distribution,
        "gardens": gardens_data,
        "recent_tasks": history_results or []
    }
