"""Skill-Matched Task Distribution Algorithm."""
import json
import math
from typing import List, Dict, Any, Optional
from datetime import datetime
from server.database import db


def parse_skills(skills_str: Optional[str]) -> List[str]:
    """Parse skills from JSON string or comma-separated string."""
    if not skills_str:
        return []
    try:
        # Try JSON first
        skills = json.loads(skills_str)
        if isinstance(skills, list):
            return [s.lower().strip() for s in skills]
        return []
    except (json.JSONDecodeError, TypeError):
        # Fall back to comma-separated
        return [s.lower().strip() for s in skills_str.split(',') if s.strip()]


def calculate_skill_match_factor(member_skills: List[str], required_skills: List[str], 
                                 method: str = 'fraction') -> float:
    """
    Calculate skill match factor between member skills and required skills.
    
    Args:
        member_skills: List of member's skills
        required_skills: List of required skills for the task
        method: 'fraction', 'binary', or 'weighted'
    
    Returns:
        Skill match factor (0.0 to 1.0)
    """
    if not required_skills:
        return 1.0  # No skill requirement means perfect match
    
    if not member_skills:
        return 0.0  # Member has no skills but task requires skills
    
    # Normalize skills to lowercase for comparison
    member_skills_lower = [s.lower() for s in member_skills]
    required_skills_lower = [s.lower() for s in required_skills]
    
    if method == 'binary':
        # Binary: 1.0 if all required skills present, 0.0 otherwise
        return 1.0 if all(skill in member_skills_lower for skill in required_skills_lower) else 0.0
    
    elif method == 'fraction':
        # Fraction: ratio of matched skills to required skills
        matched = sum(1 for skill in required_skills_lower if skill in member_skills_lower)
        return matched / len(required_skills_lower)
    
    elif method == 'weighted':
        # Weighted: more weight to required skills, partial credit for partial matches
        matched = sum(1 for skill in required_skills_lower if skill in member_skills_lower)
        base_score = matched / len(required_skills_lower)
        # Bonus for having extra relevant skills
        extra_bonus = min(0.2, len(set(member_skills_lower) & set(required_skills_lower)) * 0.05)
        return min(1.0, base_score + extra_bonus)
    
    else:
        return 0.0


def get_algorithm_config() -> Dict[str, Any]:
    """Retrieve algorithm configuration from database."""
    query = "SELECT `key`, `value` FROM algorithm_config"
    config_rows = db.execute_query(query)
    config = {}
    for row in config_rows:
        key = row['key']
        value = row['value']
        # Try to parse numeric values
        try:
            if '.' in value:
                config[key] = float(value)
            else:
                config[key] = int(value)
        except ValueError:
            config[key] = value
    return config


def calculate_member_score(member: Dict[str, Any], required_skills: List[str], 
                          config: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """
    Calculate assignment score for a team member.
    
    Formula: score = (availability * w1 + performance_score * w2 - current_tasks * w3) * skill_match_factor
    
    Args:
        member: Team member dictionary from database
        required_skills: List of required skills for the task
        config: Algorithm configuration (if None, fetched from DB)
    
    Returns:
        Dictionary with score breakdown
    """
    if config is None:
        config = get_algorithm_config()
    
    # Get weights
    w1 = config.get('w1_availability', 0.4)
    w2 = config.get('w2_performance', 0.5)
    w3 = config.get('w3_current_tasks', 0.2)
    min_skill_match = config.get('min_skill_match_factor', 0.2)
    skill_method = config.get('skill_match_method', 'fraction')
    
    # Extract member attributes
    availability = float(member.get('availability_status', 1.0))
    performance_score = float(member.get('performance_score', 0.0))
    current_tasks = int(member.get('current_task_count', 0))
    
    # Parse skills
    member_skills = parse_skills(member.get('skills'))
    
    # Calculate skill match factor
    skill_match_factor = calculate_skill_match_factor(member_skills, required_skills, skill_method)
    
    # Apply minimum skill match threshold
    if skill_match_factor < min_skill_match:
        skill_match_factor = 0.0  # Disqualify if below minimum
    
    # Calculate weighted components
    availability_contrib = availability * w1
    performance_contrib = performance_score * w2
    task_penalty = current_tasks * w3
    
    # Base score before skill matching
    base_score = availability_contrib + performance_contrib - task_penalty
    
    # Apply skill match factor
    final_score = base_score * skill_match_factor
    
    # Ensure non-negative score
    final_score = max(0.0, final_score)
    
    return {
        'availability': availability,
        'availability_w_contrib': availability_contrib,
        'performance_score': performance_score,
        'performance_w_contrib': performance_contrib,
        'current_tasks': current_tasks,
        'current_tasks_w_contrib': -task_penalty,
        'skill_match_factor': skill_match_factor,
        'base_score': base_score,
        'final_score': final_score,
        'member_skills': member_skills,
        'required_skills': required_skills
    }


def assign_task_to_member(team_id: int, required_skills: List[str], 
                          exclude_member_id: Optional[int] = None,
                          second_fairest: bool = False) -> Dict[str, Any]:
    """
    Assign a task to the best matching team member using skill-matched algorithm.
    
    Args:
        team_id: ID of the team to assign within
        required_skills: List of required skills for the task
        exclude_member_id: Optional member ID to exclude from assignment
        second_fairest: If True, assign to member with second highest fairness score
    
    Returns:
        Dictionary with assignment details and score breakdown
    """
    # Get all active members in the team
    query = """
        SELECT tm.*, t.name as team_name, g.name as garden_name
        FROM team_members tm
        JOIN teams t ON tm.team_id = t.id
        JOIN gardens g ON t.garden_id = g.id
        WHERE tm.team_id = %s AND tm.active = TRUE
    """
    
    if exclude_member_id:
        query += " AND tm.id != %s"
        params = (team_id, exclude_member_id)
    else:
        params = (team_id,)
    
    members = db.execute_query(query, params)
    
    if not members:
        raise ValueError(f"No active members found in team {team_id}")
    
    # Calculate scores for all members
    config = get_algorithm_config()
    scored_members = []
    
    for member in members:
        score_breakdown = calculate_member_score(member, required_skills, config)
        scored_members.append({
            'member': member,
            'score_breakdown': score_breakdown
        })
    
    # Sort by final score (descending)
    scored_members.sort(key=lambda x: x['score_breakdown']['final_score'], reverse=True)
    
    if not scored_members or scored_members[0]['score_breakdown']['final_score'] <= 0:
        raise ValueError("No suitable member found with positive score")
    
    # Get the best match or second best if requested
    if second_fairest and len(scored_members) > 1:
        best_match = scored_members[1]
    else:
        best_match = scored_members[0]
    
    member = best_match['member']
    score_breakdown = best_match['score_breakdown']
    
    # Generate explanation
    explanation_parts = []
    if score_breakdown['availability'] >= 0.9:
        explanation_parts.append("High availability")
    elif score_breakdown['availability'] >= 0.7:
        explanation_parts.append("Good availability")
    
    if score_breakdown['performance_score'] >= 0.9:
        explanation_parts.append("excellent performance")
    elif score_breakdown['performance_score'] >= 0.7:
        explanation_parts.append("good performance")
    
    if score_breakdown['current_tasks'] == 0:
        explanation_parts.append("no current tasks")
    elif score_breakdown['current_tasks'] <= 2:
        explanation_parts.append("low current workload")
    
    if score_breakdown['skill_match_factor'] >= 0.8:
        explanation_parts.append("strong skill match")
    elif score_breakdown['skill_match_factor'] >= 0.5:
        explanation_parts.append("adequate skill match")
    
    explanation = ", ".join(explanation_parts) if explanation_parts else "Selected based on algorithm scoring"
    
    return {
        'assigned_member_id': member['id'],
        'assigned_member_name': member['name'],
        'selected_garden': member['garden_name'],
        'selected_team': member['team_name'],
        'algorithm': 'skill_matched_v1',
        'score_breakdown': {
            'availability': score_breakdown['availability'],
            'performance_score': score_breakdown['performance_score'],
            'current_tasks': score_breakdown['current_tasks'],
            'skill_match_factor': score_breakdown['skill_match_factor'],
            'final_score': score_breakdown['final_score']
        },
        'explanation': explanation,
        'all_scores': [
            {
                'member_id': m['member']['id'],
                'member_name': m['member']['name'],
                'final_score': m['score_breakdown']['final_score']
            }
            for m in scored_members[:5]  # Top 5 for transparency
        ]
    }

