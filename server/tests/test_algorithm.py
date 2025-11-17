"""Tests for the load balancing algorithm."""
import pytest
import json
from server.algorithm import (
    parse_skills,
    calculate_skill_match_factor,
    calculate_member_score,
    assign_task_to_member
)


class TestParseSkills:
    """Test skill parsing functionality."""
    
    def test_parse_json_skills(self):
        """Test parsing JSON formatted skills."""
        skills_str = '["frontend", "react", "javascript"]'
        result = parse_skills(skills_str)
        assert result == ["frontend", "react", "javascript"]
    
    def test_parse_comma_separated_skills(self):
        """Test parsing comma-separated skills."""
        skills_str = "frontend, react, javascript"
        result = parse_skills(skills_str)
        assert result == ["frontend", "react", "javascript"]
    
    def test_parse_empty_skills(self):
        """Test parsing empty or None skills."""
        assert parse_skills(None) == []
        assert parse_skills("") == []
        assert parse_skills("   ") == []


class TestSkillMatchFactor:
    """Test skill matching calculations."""
    
    def test_perfect_match_fraction(self):
        """Test perfect skill match with fraction method."""
        member_skills = ["frontend", "react", "javascript"]
        required_skills = ["frontend", "react"]
        result = calculate_skill_match_factor(member_skills, required_skills, "fraction")
        assert result == 1.0
    
    def test_partial_match_fraction(self):
        """Test partial skill match with fraction method."""
        member_skills = ["frontend", "react"]
        required_skills = ["frontend", "react", "javascript", "css"]
        result = calculate_skill_match_factor(member_skills, required_skills, "fraction")
        assert result == 0.5  # 2 out of 4
    
    def test_no_match_fraction(self):
        """Test no skill match with fraction method."""
        member_skills = ["backend", "python"]
        required_skills = ["frontend", "react"]
        result = calculate_skill_match_factor(member_skills, required_skills, "fraction")
        assert result == 0.0
    
    def test_binary_match_all_present(self):
        """Test binary method with all skills present."""
        member_skills = ["frontend", "react", "javascript"]
        required_skills = ["frontend", "react"]
        result = calculate_skill_match_factor(member_skills, required_skills, "binary")
        assert result == 1.0
    
    def test_binary_match_not_all_present(self):
        """Test binary method with not all skills present."""
        member_skills = ["frontend"]
        required_skills = ["frontend", "react"]
        result = calculate_skill_match_factor(member_skills, required_skills, "binary")
        assert result == 0.0
    
    def test_no_required_skills(self):
        """Test when no skills are required."""
        member_skills = ["frontend", "react"]
        required_skills = []
        result = calculate_skill_match_factor(member_skills, required_skills, "fraction")
        assert result == 1.0  # Perfect match when no requirements
    
    def test_member_no_skills_but_required(self):
        """Test when member has no skills but task requires skills."""
        member_skills = []
        required_skills = ["frontend", "react"]
        result = calculate_skill_match_factor(member_skills, required_skills, "fraction")
        assert result == 0.0


class TestMemberScore:
    """Test member score calculation."""
    
    def test_calculate_score_high_performance(self):
        """Test score calculation for high-performing member."""
        member = {
            'availability_status': 0.9,
            'performance_score': 0.95,
            'current_task_count': 1,
            'skills': '["frontend", "react"]'
        }
        required_skills = ["frontend", "react"]
        
        config = {
            'w1_availability': 0.4,
            'w2_performance': 0.5,
            'w3_current_tasks': 0.2,
            'min_skill_match_factor': 0.2,
            'skill_match_method': 'fraction'
        }
        
        result = calculate_member_score(member, required_skills, config)
        
        assert result['availability'] == 0.9
        assert result['performance_score'] == 0.95
        assert result['current_tasks'] == 1
        assert result['skill_match_factor'] == 1.0
        assert result['final_score'] > 0
    
    def test_calculate_score_low_skill_match(self):
        """Test score calculation with low skill match."""
        member = {
            'availability_status': 0.9,
            'performance_score': 0.95,
            'current_task_count': 0,
            'skills': '["backend", "python"]'
        }
        required_skills = ["frontend", "react"]
        
        config = {
            'w1_availability': 0.4,
            'w2_performance': 0.5,
            'w3_current_tasks': 0.2,
            'min_skill_match_factor': 0.5,
            'skill_match_method': 'fraction'
        }
        
        result = calculate_member_score(member, required_skills, config)
        
        # Skill match should be below minimum, so factor should be 0
        assert result['skill_match_factor'] == 0.0
        assert result['final_score'] == 0.0
    
    def test_calculate_score_high_workload_penalty(self):
        """Test that high workload reduces score."""
        member_low_workload = {
            'availability_status': 0.9,
            'performance_score': 0.9,
            'current_task_count': 0,
            'skills': '["frontend"]'
        }
        
        member_high_workload = {
            'availability_status': 0.9,
            'performance_score': 0.9,
            'current_task_count': 5,
            'skills': '["frontend"]'
        }
        
        required_skills = ["frontend"]
        config = {
            'w1_availability': 0.4,
            'w2_performance': 0.5,
            'w3_current_tasks': 0.2,
            'min_skill_match_factor': 0.2,
            'skill_match_method': 'fraction'
        }
        
        score_low = calculate_member_score(member_low_workload, required_skills, config)
        score_high = calculate_member_score(member_high_workload, required_skills, config)
        
        assert score_low['final_score'] > score_high['final_score']


class TestAssignTask:
    """Test task assignment functionality."""
    
    @pytest.fixture
    def mock_members(self):
        """Mock team members for testing."""
        return [
            {
                'id': 1,
                'name': 'Member 1',
                'availability_status': 0.9,
                'performance_score': 0.9,
                'current_task_count': 0,
                'skills': '["frontend", "react"]',
                'team_name': 'Test Team',
                'garden_name': 'Test Garden'
            },
            {
                'id': 2,
                'name': 'Member 2',
                'availability_status': 0.8,
                'performance_score': 0.8,
                'current_task_count': 2,
                'skills': '["frontend"]',
                'team_name': 'Test Team',
                'garden_name': 'Test Garden'
            }
        ]
    
    def test_assign_to_best_member(self, mock_members, mocker):
        """Test that task is assigned to member with highest score."""
        # Mock database query
        mocker.patch('server.algorithm.db.execute_query', return_value=mock_members)
        mocker.patch('server.algorithm.get_algorithm_config', return_value={
            'w1_availability': 0.4,
            'w2_performance': 0.5,
            'w3_current_tasks': 0.2,
            'min_skill_match_factor': 0.2,
            'skill_match_method': 'fraction'
        })
        
        required_skills = ["frontend", "react"]
        result = assign_task_to_member(1, required_skills)
        
        # Member 1 should be selected (better match and lower workload)
        assert result['assigned_member_id'] == 1
        assert result['algorithm'] == 'skill_matched_v1'
        assert 'score_breakdown' in result
        assert 'explanation' in result

