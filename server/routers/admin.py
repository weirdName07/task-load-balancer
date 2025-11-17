"""Admin endpoints for configuration and management."""
from fastapi import APIRouter, HTTPException
from typing import List, Dict, Any
from server.database import db
from server.models import AlgorithmConfig

router = APIRouter()


@router.get("/config", response_model=List[AlgorithmConfig])
async def get_algorithm_config():
    """Get all algorithm configuration parameters."""
    query = "SELECT `key`, `value` FROM algorithm_config ORDER BY `key`"
    configs = db.execute_query(query)
    return [AlgorithmConfig(**c) for c in configs]


@router.get("/config/{key}", response_model=AlgorithmConfig)
async def get_config_value(key: str):
    """Get a specific configuration value."""
    query = "SELECT `key`, `value` FROM algorithm_config WHERE `key` = %s"
    configs = db.execute_query(query, (key,))
    
    if not configs:
        raise HTTPException(status_code=404, detail="Configuration key not found")
    
    return AlgorithmConfig(**configs[0])


@router.put("/config/{key}", response_model=AlgorithmConfig)
async def update_config(key: str, value: str):
    """Update a configuration value."""
    # Check if exists
    existing = await get_config_value(key)
    
    query = """
        UPDATE algorithm_config 
        SET `value` = %s, updated_at = NOW()
        WHERE `key` = %s
    """
    db.execute_update(query, (value, key))
    
    return await get_config_value(key)


@router.post("/config", response_model=AlgorithmConfig)
async def create_config(key: str, value: str):
    """Create a new configuration parameter."""
    # Check if already exists
    query = "SELECT `key` FROM algorithm_config WHERE `key` = %s"
    existing = db.execute_query(query, (key,))
    
    if existing:
        raise HTTPException(status_code=400, detail="Configuration key already exists")
    
    insert_query = "INSERT INTO algorithm_config (`key`, `value`) VALUES (%s, %s)"
    db.execute_insert(insert_query, (key, value))
    
    return await get_config_value(key)


@router.get("/stats")
async def get_system_stats():
    """Get overall system statistics."""
    stats = {}
    
    # Garden stats
    garden_query = "SELECT COUNT(*) as count FROM gardens WHERE active = TRUE"
    stats['total_gardens'] = db.execute_query(garden_query)[0]['count']
    
    # Team stats
    team_query = "SELECT COUNT(*) as count FROM teams WHERE active = TRUE"
    stats['total_teams'] = db.execute_query(team_query)[0]['count']
    
    # Member stats
    member_query = "SELECT COUNT(*) as count FROM team_members WHERE active = TRUE"
    stats['total_members'] = db.execute_query(member_query)[0]['count']
    
    # Task stats
    task_query = """
        SELECT 
            COUNT(*) as total,
            COUNT(CASE WHEN status = 'Created' THEN 1 END) as created,
            COUNT(CASE WHEN status = 'In Progress' THEN 1 END) as in_progress,
            COUNT(CASE WHEN status = 'Completed' THEN 1 END) as completed,
            COUNT(CASE WHEN status = 'Reassigned' THEN 1 END) as reassigned
        FROM tasks
    """
    task_stats = db.execute_query(task_query)[0]
    stats['tasks'] = {
        'total': task_stats['total'],
        'created': task_stats['created'],
        'in_progress': task_stats['in_progress'],
        'completed': task_stats['completed'],
        'reassigned': task_stats['reassigned']
    }
    
    # Average workload
    workload_query = """
        SELECT AVG(current_task_count) as avg_workload
        FROM team_members
        WHERE active = TRUE
    """
    workload_result = db.execute_query(workload_query)[0]
    stats['average_workload'] = float(workload_result['avg_workload'] or 0)
    
    return stats

