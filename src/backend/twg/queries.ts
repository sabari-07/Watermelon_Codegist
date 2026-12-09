// Teamwork Graph curated queries (no registration step needed).
// Field names checked against the live schema at
// https://<site>.atlassian.net/gateway/api/graphql/twg/schema on 6 Dec 2026.
//
// Rules that apply to every curated field:
// - `userId`, `goalId` and `id` take ARIs, not raw account or issue IDs.
// - Results are Relay connections: edges { node }, with node a union, so each
//   node needs an inline fragment.
// - `first` is capped at 25.
// - Operation names must look like company_operation (company >= 3 chars,
//   operation >= 4 chars); the gateway rejects anything else.
//
// Raw `cypherQuery` is unavailable to new apps. A goal -> work item traversal
// would need a persisted Cypher query registered in TWG Labs; until then the
// client walks from the work item side with `jiraWorkItemGoals`.

export const TWG_PAGE_SIZE = 25;

export const GET_USER_GOALS_AND_PROJECTS = `
  query watermelon_userGoalsAndProjects($userId: ID!, $first: Int, $after: String) {
    atlassianUserGoalsAndProjects(userId: $userId, first: $first, after: $after) {
      edges {
        node {
          __typename
          ... on AtlassianGoal {
            id
            owner {
              ... on AtlassianUser {
                accountId
              }
            }
            key
            name
            url
            archived
            createdAt
            startedAt
            dueDateEndedAt
          }
          ... on AtlassianProject {
            id
            key
            name
            url
            archived
            state
            createdAt
            startedAt
            dueDateEndedAt
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

export const GET_GOAL_UPDATES = `
  query watermelon_goalUpdates($goalId: ID!, $first: Int, $after: String) {
    atlassianGoalUpdates(goalId: $goalId, first: $first, after: $after) {
      edges {
        node {
          ... on AtlassianGoalUpdate {
            id
            createdAt
            newState
            newScore
            newDueDateEndedAt
            missedUpdate
            updateType
            url
            creator {
              ... on AtlassianUser {
                accountId
              }
            }
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

export const GET_GOAL_BY_ARI = `
  query watermelon_goalByAri($id: ID!) {
    atlassianGoalByAri(id: $id, first: 1) {
      edges {
        node {
          ... on AtlassianGoal {
            id
            key
            name
            url
            createdAt
            startedAt
            dueDateEndedAt
          }
        }
      }
    }
  }
`;

export const GET_WORK_ITEM_GOALS = `
  query watermelon_workItemGoals($id: ID!) {
    jiraWorkItemGoals(id: $id, first: 25) {
      edges {
        node {
          ... on AtlassianGoal {
            id
          }
        }
      }
    }
  }
`;
