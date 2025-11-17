"""Pydantic models for request/response validation."""
from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field


class GardenBase(BaseModel):
    name: str
    exec_sponsor: Optional[str] = None
    description: Optional[str] = None
    active: bool = True


class GardenCreate(GardenBase):
    pass


class Garden(GardenBase):
    id: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class TeamBase(BaseModel):
    garden_id: int
    name: str
    thread: Optional[str] = None
    team_lead: Optional[str] = None
    budgeted_headcount: Optional[int] = None
    actual_headcount: Optional[int] = None
    active: bool = True


class TeamCreate(TeamBase):
    pass


class Team(TeamBase):
    id: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class TeamMemberBase(BaseModel):
    team_id: int
    name: str
    garden: Optional[str] = None
    team: Optional[str] = None
    thread: Optional[str] = None
    skills: Optional[str] = None  # JSON string or comma-separated
    availability_status: float = Field(ge=0.0, le=1.0, default=1.0)
    current_task_count: int = Field(ge=0, default=0)
    performance_score: float = Field(ge=0.0, le=1.0, default=0.0)
    active: bool = True


class TeamMemberCreate(TeamMemberBase):
    pass


class TeamMemberUpdate(BaseModel):
    name: Optional[str] = None
    skills: Optional[str] = None
    availability_status: Optional[float] = Field(None, ge=0.0, le=1.0)
    current_task_count: Optional[int] = Field(None, ge=0)
    performance_score: Optional[float] = Field(None, ge=0.0, le=1.0)
    active: Optional[bool] = None


class TeamMember(TeamMemberBase):
    id: int
    last_task_assigned: Optional[datetime] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class TaskBase(BaseModel):
    title: str
    description: Optional[str] = None
    priority: str = Field(default='Medium', pattern='^(High|Medium|Low)$')
    status: str = Field(default='Created', pattern='^(Created|In Progress|Completed|Reassigned)$')
    team_id: Optional[int] = None
    estimated_hours: float = Field(ge=0.0, default=0.0)
    required_skills: Optional[str] = None  # JSON string or comma-separated


class TaskCreate(TaskBase):
    assigned_to: Optional[int] = None  # For manual assignment


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[str] = Field(None, pattern='^(High|Medium|Low)$')
    status: Optional[str] = Field(None, pattern='^(Created|In Progress|Completed|Reassigned)$')
    assigned_to: Optional[int] = None
    estimated_hours: Optional[float] = Field(None, ge=0.0)


class Task(TaskBase):
    id: int
    assigned_to: Optional[int] = None
    created_at: Optional[datetime] = None
    assigned_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class TaskAssignmentResponse(BaseModel):
    assigned_member_id: int
    assigned_member_name: str
    selected_garden: str
    selected_team: str
    algorithm: str
    score_breakdown: Dict[str, Any]
    explanation: str


class AlgorithmConfig(BaseModel):
    key: str
    value: str


class WorkloadAnalytics(BaseModel):
    team_id: int
    team_name: str
    total_members: int
    total_tasks: int
    average_workload: float
    member_workloads: List[Dict[str, Any]]


class FairnessMetrics(BaseModel):
    team_id: int
    team_name: str
    workload_variance: float
    workload_std_dev: float
    gini_coefficient: float
    fairness_score: float  # 0-1, higher is better

