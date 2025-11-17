"""Team member management endpoints."""
from fastapi import APIRouter, HTTPException
from typing import List, Optional
from server.database import db
from server.models import TeamMember, TeamMemberCreate, TeamMemberUpdate

router = APIRouter()


@router.get("/", response_model=List[TeamMember])
async def get_members(team_id: Optional[int] = None, active_only: bool = True):
    """Get all team members, optionally filtered by team."""
    query = "SELECT * FROM team_members"
    conditions = []
    params = []
    
    if team_id:
        conditions.append("team_id = %s")
        params.append(team_id)
    
    if active_only:
        conditions.append("active = TRUE")
    
    if conditions:
        query += " WHERE " + " AND ".join(conditions)
    
    query += " ORDER BY name"
    
    members = db.execute_query(query, tuple(params) if params else None)
    return members


@router.get("/{member_id}", response_model=TeamMember)
async def get_member(member_id: int):
    """Get a specific team member by ID."""
    query = "SELECT * FROM team_members WHERE id = %s"
    members = db.execute_query(query, (member_id,))
    
    if not members:
        raise HTTPException(status_code=404, detail="Team member not found")
    
    return members[0]


@router.post("/", response_model=TeamMember)
async def create_member(member: TeamMemberCreate):
    """Create a new team member."""
    # Verify team exists
    team_query = "SELECT id, name FROM teams WHERE id = %s AND active = TRUE"
    teams = db.execute_query(team_query, (member.team_id,))
    if not teams:
        raise HTTPException(status_code=404, detail="Team not found or inactive")
    
    # Get garden name from team
    garden_query = """
        SELECT g.name FROM gardens g
        JOIN teams t ON g.id = t.garden_id
        WHERE t.id = %s
    """
    gardens = db.execute_query(garden_query, (member.team_id,))
    if gardens:
        member.garden = gardens[0]['name']
    
    if not member.team:
        member.team = teams[0]['name']
    
    query = """
        INSERT INTO team_members 
        (team_id, name, garden, team, thread, skills, availability_status, 
         current_task_count, performance_score, active)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
    """
    member_id = db.execute_insert(
        query,
        (member.team_id, member.name, member.garden, member.team, member.thread,
         member.skills, member.availability_status, member.current_task_count,
         member.performance_score, member.active)
    )
    
    return await get_member(member_id)


@router.put("/{member_id}", response_model=TeamMember)
async def update_member(member_id: int, member: TeamMemberUpdate):
    """Update a team member."""
    # Check if exists
    current = await get_member(member_id)
    
    # Build update query dynamically
    updates = []
    params = []
    
    if member.name is not None:
        updates.append("name = %s")
        params.append(member.name)
    
    if member.skills is not None:
        updates.append("skills = %s")
        params.append(member.skills)
    
    if member.availability_status is not None:
        updates.append("availability_status = %s")
        params.append(member.availability_status)
    
    if member.current_task_count is not None:
        updates.append("current_task_count = %s")
        params.append(member.current_task_count)
    
    if member.performance_score is not None:
        updates.append("performance_score = %s")
        params.append(member.performance_score)
    
    if member.active is not None:
        updates.append("active = %s")
        params.append(member.active)
    
    if not updates:
        return current
    
    params.append(member_id)
    query = f"UPDATE team_members SET {', '.join(updates)} WHERE id = %s"
    db.execute_update(query, tuple(params))
    
    return await get_member(member_id)


@router.delete("/{member_id}")
async def delete_member(member_id: int):
    """Delete (deactivate) a team member."""
    await get_member(member_id)
    
    query = "UPDATE team_members SET active = FALSE WHERE id = %s"
    db.execute_update(query, (member_id,))
    
    return {"message": "Team member deactivated successfully"}

