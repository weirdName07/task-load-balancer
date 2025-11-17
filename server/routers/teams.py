"""Team management endpoints."""
from fastapi import APIRouter, HTTPException
from typing import List, Optional
from server.database import db
from server.models import Team, TeamCreate

router = APIRouter()


@router.get("/", response_model=List[Team])
async def get_teams(garden_id: Optional[int] = None, active_only: bool = True):
    """Get all teams, optionally filtered by garden."""
    query = "SELECT * FROM teams"
    conditions = []
    params = []
    
    if garden_id:
        conditions.append("garden_id = %s")
        params.append(garden_id)
    
    if active_only:
        conditions.append("active = TRUE")
    
    if conditions:
        query += " WHERE " + " AND ".join(conditions)
    
    query += " ORDER BY name"
    
    teams = db.execute_query(query, tuple(params) if params else None)
    return teams


@router.get("/{team_id}", response_model=Team)
async def get_team(team_id: int):
    """Get a specific team by ID."""
    query = "SELECT * FROM teams WHERE id = %s"
    teams = db.execute_query(query, (team_id,))
    
    if not teams:
        raise HTTPException(status_code=404, detail="Team not found")
    
    return teams[0]


@router.post("/", response_model=Team)
async def create_team(team: TeamCreate):
    """Create a new team."""
    # Verify garden exists
    garden_query = "SELECT id FROM gardens WHERE id = %s AND active = TRUE"
    gardens = db.execute_query(garden_query, (team.garden_id,))
    if not gardens:
        raise HTTPException(status_code=404, detail="Garden not found or inactive")
    
    query = """
        INSERT INTO teams (garden_id, name, thread, team_lead, budgeted_headcount, actual_headcount, active)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
    """
    team_id = db.execute_insert(
        query,
        (team.garden_id, team.name, team.thread, team.team_lead, 
         team.budgeted_headcount, team.actual_headcount, team.active)
    )
    
    return await get_team(team_id)


@router.put("/{team_id}", response_model=Team)
async def update_team(team_id: int, team: TeamCreate):
    """Update a team."""
    # Check if exists
    await get_team(team_id)
    
    # Verify garden exists if changed
    if team.garden_id:
        garden_query = "SELECT id FROM gardens WHERE id = %s AND active = TRUE"
        gardens = db.execute_query(garden_query, (team.garden_id,))
        if not gardens:
            raise HTTPException(status_code=404, detail="Garden not found or inactive")
    
    query = """
        UPDATE teams
        SET garden_id = %s, name = %s, thread = %s, team_lead = %s,
            budgeted_headcount = %s, actual_headcount = %s, active = %s
        WHERE id = %s
    """
    db.execute_update(
        query,
        (team.garden_id, team.name, team.thread, team.team_lead,
         team.budgeted_headcount, team.actual_headcount, team.active, team_id)
    )
    
    return await get_team(team_id)


@router.delete("/{team_id}")
async def delete_team(team_id: int):
    """Delete (deactivate) a team."""
    await get_team(team_id)
    
    query = "UPDATE teams SET active = FALSE WHERE id = %s"
    db.execute_update(query, (team_id,))
    
    return {"message": "Team deactivated successfully"}

