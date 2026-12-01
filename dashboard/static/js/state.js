/**
 * ACID AI — Centralized Frontend State Store
 */

export const appState = {
  providerMode: 'mock',
  activeTab: 'repo',
  activeScenarioId: 'missing_dependency',
  scenarios: [],
  systemStatus: {
    docker_available: false,
    docker_reason: '',
    disk_quota_enforced: false,
    has_gemini_key: false,
    gemini_model: 'gemini-3.8-flash',
    has_anthropic_key: false,
    has_github_token: false,
  },
  repoMeta: null,
  historyCount: 0,
  isRunning: false,
};
