# Load Balancing Algorithm Documentation

## Algorithm: Skill-Matched Task Distribution

### Overview

The Skill-Matched Task Distribution algorithm is a weighted fairness algorithm that assigns tasks to team members based on multiple factors:

1. **Availability Status** - How available the member is (0.0 to 1.0)
2. **Performance Score** - Historical performance metrics (0.0 to 1.0)
3. **Current Workload** - Number of tasks currently assigned
4. **Skill Match** - How well the member's skills match task requirements

### Formula

The algorithm calculates a final score for each team member using the following formula:

```
base_score = (availability × w1) + (performance_score × w2) - (current_tasks × w3)
final_score = base_score × skill_match_factor
```

Where:
- `w1` = Weight for availability (default: 0.4)
- `w2` = Weight for performance (default: 0.5)
- `w3` = Weight penalty for current tasks (default: 0.2)
- `skill_match_factor` = Skill matching factor (0.0 to 1.0)

### Skill Matching Methods

The algorithm supports three methods for calculating skill match:

#### 1. Fraction Method (Default)
Calculates the ratio of matched skills to required skills:
```
skill_match_factor = matched_skills_count / required_skills_count
```

#### 2. Binary Method
All-or-nothing matching:
```
skill_match_factor = 1.0 if all required skills present, else 0.0
```

#### 3. Weighted Method
Fraction with bonus for extra relevant skills:
```
base_score = matched_skills_count / required_skills_count
bonus = min(0.2, extra_matching_skills × 0.05)
skill_match_factor = min(1.0, base_score + bonus)
```

### Minimum Skill Match Threshold

Members with skill match factor below the minimum threshold (`min_skill_match_factor`, default: 0.2) are disqualified from assignment, receiving a final score of 0.0.

### Algorithm Flow

1. **Filter Active Members**: Only consider active members in the selected team
2. **Calculate Scores**: For each member, calculate the final score using the formula
3. **Apply Skill Threshold**: Disqualify members below minimum skill match
4. **Sort by Score**: Order members by final score (descending)
5. **Select Best Match**: Assign to member with highest score
6. **Generate Explanation**: Create human-readable explanation of selection

### Example Calculation

**Scenario:**
- Member: John
- Availability: 0.9
- Performance: 0.85
- Current Tasks: 2
- Skills: ["frontend", "react", "javascript"]
- Required Skills: ["frontend", "react"]
- Weights: w1=0.4, w2=0.5, w3=0.2
- Method: fraction

**Calculation:**
```
availability_contrib = 0.9 × 0.4 = 0.36
performance_contrib = 0.85 × 0.5 = 0.425
task_penalty = 2 × 0.2 = 0.4
base_score = 0.36 + 0.425 - 0.4 = 0.385

skill_match = 2 / 2 = 1.0 (both required skills present)
final_score = 0.385 × 1.0 = 0.385
```

**Score Breakdown:**
```json
{
  "availability": 0.9,
  "availability_w_contrib": 0.36,
  "performance_score": 0.85,
  "performance_w_contrib": 0.425,
  "current_tasks": 2,
  "current_tasks_w_contrib": -0.4,
  "skill_match_factor": 1.0,
  "base_score": 0.385,
  "final_score": 0.385
}
```

### Fairness Considerations

The algorithm ensures fairness through:

1. **Workload Balancing**: Higher current task count reduces score
2. **Performance Recognition**: Higher performers get preference
3. **Availability Respect**: Only assigns to available members
4. **Skill Matching**: Ensures tasks go to capable members
5. **Transparency**: Full score breakdown provided for each assignment

### Configuration Parameters

All algorithm parameters are configurable via the Admin Panel:

| Parameter                | Default  | Description                           |
|--------------------------|----------|---------------------------------------|
| `w1_availability`        | 0.4      | Weight for availability status        |
| `w2_performance`         | 0.5      | Weight for performance score          |
| `w3_current_tasks`       | 0.2      | Penalty weight for current tasks      |
| `min_skill_match_factor` | 0.2      | Minimum skill match to qualify        |
| `skill_match_method`     | fraction | Method: fraction, binary, or weighted |

### Rationale

This algorithm balances multiple objectives:

1. **Efficiency**: Assign tasks to high-performing members
2. **Fairness**: Distribute workload evenly across team
3. **Quality**: Match tasks to members with appropriate skills
4. **Availability**: Respect member availability status
5. **Transparency**: Provide clear explanation for assignments

### Edge Cases

1. **No Required Skills**: If task has no skill requirements, all members get skill_match_factor = 1.0
2. **Member Has No Skills**: If member has no skills but task requires skills, skill_match_factor = 0.0
3. **All Members Disqualified**: If all members score 0.0, algorithm raises an error
4. **Tie Scores**: Member with highest score wins; if exact tie, first in list is selected

### Performance

- Time Complexity: O(n × m) where n = members, m = average skills per member
- Space Complexity: O(n) for storing scores
- Suitable for teams up to 100 members with real-time assignment

