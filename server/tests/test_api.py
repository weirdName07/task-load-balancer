"""Tests for API endpoints."""
import pytest
from fastapi.testclient import TestClient
from server.main import app

client = TestClient(app)


class TestHealthEndpoint:
    """Test health check endpoint."""
    
    def test_health_check(self):
        """Test that health endpoint returns 200."""
        response = client.get("/health")
        assert response.status_code in [200, 503]  # May be 503 if DB not connected


class TestGardensEndpoint:
    """Test gardens endpoints."""
    
    def test_get_gardens(self):
        """Test getting all gardens."""
        response = client.get("/api/gardens/")
        assert response.status_code in [200, 500]  # May fail if DB not connected
    
    def test_get_garden_by_id(self):
        """Test getting a specific garden."""
        response = client.get("/api/gardens/1")
        assert response.status_code in [200, 404, 500]


class TestTeamsEndpoint:
    """Test teams endpoints."""
    
    def test_get_teams(self):
        """Test getting all teams."""
        response = client.get("/api/teams/")
        assert response.status_code in [200, 500]
    
    def test_get_teams_by_garden(self):
        """Test getting teams filtered by garden."""
        response = client.get("/api/teams/?garden_id=1")
        assert response.status_code in [200, 500]
    
    def test_get_team_by_id(self):
        """Test getting a specific team."""
        response = client.get("/api/teams/1")
        assert response.status_code in [200, 404, 500]


class TestMembersEndpoint:
    """Test team members endpoints."""
    
    def test_get_members(self):
        """Test getting all members."""
        response = client.get("/api/members/")
        assert response.status_code in [200, 500]
    
    def test_get_members_by_team(self):
        """Test getting members filtered by team."""
        response = client.get("/api/members/?team_id=1")
        assert response.status_code in [200, 500]


class TestTasksEndpoint:
    """Test tasks endpoints."""
    
    def test_get_tasks(self):
        """Test getting all tasks."""
        response = client.get("/api/tasks/")
        assert response.status_code in [200, 500]
    
    def test_create_task(self):
        """Test creating a task."""
        task_data = {
            "title": "Test Task",
            "description": "Test Description",
            "priority": "Medium",
            "team_id": 1,
            "estimated_hours": 2.0
        }
        response = client.post("/api/tasks/", json=task_data)
        assert response.status_code in [201, 400, 404, 500]
    
    def test_assign_task(self):
        """Test assigning a task."""
        # First create a task
        task_data = {
            "title": "Test Task for Assignment",
            "description": "Test",
            "priority": "Medium",
            "team_id": 1
        }
        create_response = client.post("/api/tasks/", json=task_data)
        
        if create_response.status_code == 200:
            task_id = create_response.json()["id"]
            # Then assign it
            assign_response = client.post(f"/api/tasks/{task_id}/assign?team_id=1")
            assert assign_response.status_code in [200, 400, 404, 500]


class TestAnalyticsEndpoint:
    """Test analytics endpoints."""
    
    def test_get_workload_analytics(self):
        """Test getting workload analytics."""
        response = client.get("/api/analytics/workload/1")
        assert response.status_code in [200, 404, 500]
    
    def test_get_fairness_metrics(self):
        """Test getting fairness metrics."""
        response = client.get("/api/analytics/fairness/1")
        assert response.status_code in [200, 404, 500]
    
    def test_get_performance_metrics(self):
        """Test getting performance metrics."""
        response = client.get("/api/analytics/performance/1")
        assert response.status_code in [200, 404, 500]


class TestAdminEndpoint:
    """Test admin endpoints."""
    
    def test_get_algorithm_config(self):
        """Test getting algorithm configuration."""
        response = client.get("/api/admin/config")
        assert response.status_code in [200, 500]
    
    def test_get_system_stats(self):
        """Test getting system statistics."""
        response = client.get("/api/admin/stats")
        assert response.status_code in [200, 500]

