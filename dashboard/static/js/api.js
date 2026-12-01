/**
 * ACID AI — Backend API Client
 * Preserves all existing Flask endpoints and request/response contracts.
 */

async function parseErrorResponse(res) {
  let errPayload;
  try {
    errPayload = await res.json();
  } catch (_) {
    errPayload = { error: `Server error (HTTP ${res.status}: ${res.statusText || 'Error'})` };
  }
  return errPayload;
}

export async function fetchSystemStatus() {
  const res = await fetch('/api/system-status');
  return res.json();
}

export async function fetchCurrentRepository() {
  const res = await fetch('/api/repo/current');
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

export async function validateRepositoryPath(repoPath) {
  const res = await fetch('/api/repo/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repo_path: repoPath }),
  });
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

export async function runRepositoryAnalysis({
  repoPath,
  providerMode,
  enablePublishing,
  githubToken,
}) {
  const res = await fetch('/api/repo/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repo_path: repoPath,
      provider_mode: providerMode,
      enable_publishing: enablePublishing,
      github_token: githubToken,
    }),
  });
  if (!res.ok) {
    const err = await parseErrorResponse(res);
    return { ok: false, status: res.status, error: err };
  }
  const data = await res.json();
  return { ok: true, status: res.status, data };
}

export async function fetchScenarios() {
  const res = await fetch('/api/scenarios');
  return res.json();
}

export async function runScenario({ scenarioId, providerMode }) {
  const res = await fetch('/api/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scenario_id: scenarioId,
      provider_mode: providerMode,
    }),
  });
  if (!res.ok) {
    const err = await parseErrorResponse(res);
    return { ok: false, status: res.status, error: err };
  }
  const data = await res.json();
  return { ok: true, status: res.status, data };
}

export async function fetchHistory() {
  const res = await fetch('/api/history');
  return res.json();
}

export async function resetHistory() {
  const res = await fetch('/api/reset', { method: 'POST' });
  return res.json();
}

export async function fetchRunReport(runId) {
  const res = await fetch(`/api/reports/${encodeURIComponent(runId)}`);
  if (!res.ok) {
    const err = await parseErrorResponse(res);
    return { ok: false, status: res.status, error: err };
  }
  const data = await res.json();
  return { ok: true, status: res.status, data };
}

export async function fetchReportPdfBlob(runId) {
  const res = await fetch(`/api/reports/${encodeURIComponent(runId)}/pdf`);
  if (!res.ok) {
    const err = await parseErrorResponse(res);
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.blob();
}
