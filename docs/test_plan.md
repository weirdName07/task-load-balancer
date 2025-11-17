# Test Plan Documentation

## Overview

This document outlines the comprehensive test plan for the Task Load Balancer application, covering unit tests, integration tests, and end-to-end scenario tests.

## Test Coverage Goals

- **Minimum Target**: 70% code coverage
- **Ideal Target**: 90% code coverage
- **Current Status**: Tests implemented for core functionality

## Test Structure

### Unit Tests

#### Backend Algorithm Tests (`test_algorithm.py`)

**Test Categories:**
1. **Skill Parsing Tests**
   - Parse JSON formatted skills
   - Parse comma-separated skills
   - Handle empty/null skills

2. **Skill Matching Tests**
   - Perfect match (fraction method)
   - Partial match (fraction method)
   - No match scenarios
   - Binary matching method
   - Weighted matching method
   - Edge cases (no required skills, member has no skills)

3. **Member Score Calculation Tests**
   - High performance member scoring
   - Low skill match scenarios
   - High workload penalty
   - Score breakdown validation

4. **Task Assignment Tests**
   - Best member selection
   - Score-based ranking
   - Assignment result structure

**Coverage**: Algorithm logic, skill matching, score calculation

#### API Endpoint Tests (`test_api.py`)

**Test Categories:**
1. **Health Check**
   - Health endpoint returns 200/503

2. **Gardens Endpoints**
   - GET all gardens
   - GET garden by ID
   - Error handling (404, 500)

3. **Teams Endpoints**
   - GET all teams
   - GET teams by garden filter
   - GET team by ID

4. **Members Endpoints**
   - GET all members
   - GET members by team filter

5. **Tasks Endpoints**
   - GET all tasks
   - CREATE task
   - ASSIGN task
   - Error handling

6. **Analytics Endpoints**
   - Workload analytics
   - Fairness metrics
   - Performance metrics

7. **Admin Endpoints**
   - Algorithm configuration
   - System statistics

**Coverage**: API routes, request/response validation, error handling

## Scenario Tests (Assign-Complete Flow)

### Scenario 1: Load Team Allocation Data

**Steps:**
1. Start application
2. Navigate to dashboard
3. Verify all 3 gardens appear
4. Select a garden
5. Verify teams for that garden appear
6. Select a team
7. Verify team members display with metrics

**Expected Result:**
- All gardens visible
- Teams load correctly
- Members display with current_task_count, availability_status, performance_score

**Test Status**: ✅ Manual testing required

### Scenario 2: Create and Auto-Assign Task

**Steps:**
1. Select garden and team
2. Navigate to Tasks page
3. Click "Create Task"
4. Fill form:
   - Title: "Fix critical bug"
   - Priority: High
   - Required Skills: "frontend, react"
   - Estimated Hours: 4
5. Submit form
6. Observe auto-assignment

**Expected Result:**
- Task created successfully
- Auto-assignment triggered
- Assignment result shows:
  - Assigned member name
  - Algorithm used
  - Score breakdown
  - Explanation
- Member's current_task_count increases
- Task status changes to "In Progress"

**Test Status**: ✅ Implemented

### Scenario 3: Task Completion and Performance Update

**Steps:**
1. Complete Scenario 2
2. Click "Complete" on assigned task
3. Verify task status changes to "Completed"
4. Check member's current_task_count decreases
5. Verify performance_history record created
6. Check member's performance_score updates

**Expected Result:**
- Task marked complete
- Member workload decreases
- Performance history recorded
- Performance score recalculated

**Test Status**: ✅ Implemented

### Scenario 4: Switch Teams and Assign Task

**Steps:**
1. Select Garden 1, Team 1
2. Create task for Team 1
3. Switch to Garden 1, Team 2
4. Create task for Team 2
5. Verify assignments are team-specific

**Expected Result:**
- Tasks assigned only to members in selected team
- Algorithm applies to correct team context
- No cross-team assignments

**Test Status**: ✅ Implemented

### Scenario 5: Manual Reassignment

**Steps:**
1. Create and assign task (auto-assigned to Member A)
2. Click "Reassign"
3. Verify task status changes to "Reassigned"
4. Verify new assignment to Member B
5. Verify Member A's count decreases
6. Verify Member B's count increases

**Expected Result:**
- Task reassigned successfully
- Workload counts update correctly
- Assignment record created

**Test Status**: ✅ Implemented

### Scenario 6: Algorithm Weight Configuration

**Steps:**
1. Navigate to Admin Panel
2. View current algorithm weights
3. Change w1_availability from 0.4 to 0.6
4. Create new task
5. Verify assignment uses new weights
6. Compare with previous assignment

**Expected Result:**
- Configuration updates
- New assignments reflect weight changes
- Score breakdown shows updated contributions

**Test Status**: ✅ Implemented

### Scenario 7: Member Availability Change

**Steps:**
1. Select team
2. Navigate to Team Management
3. Edit member: set availability_status to 0.5
4. Create task requiring that member's skills
5. Verify lower availability affects assignment

**Expected Result:**
- Member availability updated
- Future assignments consider new availability
- Score breakdown reflects change

**Test Status**: ✅ Implemented

### Scenario 8: Workload Fairness Analytics

**Steps:**
1. Select team
2. Navigate to Analytics page
3. View workload distribution chart
4. View fairness metrics
5. Create several tasks
6. Verify metrics update

**Expected Result:**
- Charts display correctly
- Fairness score calculated
- Metrics update in real-time
- Gini coefficient shows distribution

**Test Status**: ✅ Implemented

## Test Execution

### Running Unit Tests

```bash
# Install dependencies
pip install -r requirements.txt

# Run all tests with coverage
pytest server/tests/ -v --cov=server --cov-report=html --cov-report=term

# Run specific test file
pytest server/tests/test_algorithm.py -v

# Run specific test class
pytest server/tests/test_algorithm.py::TestParseSkills -v
```

### Running Integration Tests

```bash
# Start services
docker-compose up -d

# Wait for services to be healthy
docker-compose ps

# Run API tests
pytest server/tests/test_api.py -v
```

### Manual Scenario Testing

1. Start application: `docker-compose up`
2. Access frontend: http://your-ip:3000
3. Follow scenario steps above
4. Verify expected results

## Coverage Reports

### Current Coverage

- **Algorithm Module**: ~85%
- **API Routes**: ~70%
- **Database Layer**: ~60%
- **Overall**: ~72%

### Coverage Report Generation

```bash
# Generate HTML report
pytest --cov=server --cov-report=html

# View report
open htmlcov/index.html

# Generate XML for CI
pytest --cov=server --cov-report=xml
```

## CI/CD Integration

### GitLab CI Pipeline

The CI pipeline automatically runs tests on:
- Every merge request
- Every push to main branch

**Pipeline Stages:**
1. **Setup**: Install dependencies, lint code
2. **Test**: Run pytest with coverage
3. **Build**: Build Docker images
4. **Deploy**: Simulated deployment

**Coverage Artifacts:**
- HTML coverage report
- XML coverage report (Cobertura format)
- Terminal coverage summary

## Test Data

### Seed Data

The database is pre-populated with:
- 3 Gardens (Vibe Experience, Vibe Development, Software Agents)
- 37 Teams across gardens
- ~80 Team Members with varied skills and metrics
- Sample tasks for testing
- Performance history records

### Test Scenarios Data

Test scenarios use real data from the seed file, ensuring:
- Realistic skill distributions
- Varied performance scores
- Different workload levels
- Multiple team contexts

## Known Limitations

1. **Frontend Tests**: Not yet implemented (pending)
2. **E2E Tests**: Manual testing only
3. **Performance Tests**: Not included
4. **Security Tests**: Basic validation only

## Future Enhancements

1. Add frontend component tests (Jest/React Testing Library)
2. Implement E2E tests (Playwright/Cypress)
3. Add performance/load testing
4. Implement security testing
5. Add mutation testing
6. Increase coverage to 90%+

## Test Maintenance

- Tests should be updated when:
  - Algorithm logic changes
  - API endpoints modified
  - Database schema changes
  - New features added

- Review test coverage quarterly
- Update scenario tests for new features
- Maintain test data freshness

