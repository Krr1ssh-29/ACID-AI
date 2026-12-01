/**
 * ACID AI — Execution History Table Component
 * Renders Linear-inspired session run history and opens verified full reports via GET /api/reports/<run_id>.
 */

import { fetchHistory, fetchRunReport } from '../api.js';
import { appState } from '../state.js';
import { escapeHtml, setInlineFeedback } from '../utils.js';

export function initHistoryTable({ onOpenReport }) {
  const historyTableBody = document.getElementById('history-tbody');
  const historyFeedback = document.getElementById('history-feedback');
  let activeFetchRunId = null;

  function getStatusMeta(entry) {
    const statusText = (entry.final_status || entry.status || 'unknown').toLowerCase();
    if (entry.is_healthy || statusText === 'healthy' || statusText === 'repaired') {
      return { cls: 'is-success', label: entry.final_status || entry.status };
    }
    if (statusText === 'partially repaired') {
      return { cls: 'is-info', label: entry.final_status || entry.status };
    }
    if (statusText === 'blocked') {
      return { cls: 'is-warning', label: entry.final_status || entry.status };
    }
    return { cls: 'is-failure', label: entry.final_status || entry.status };
  }

  async function openHistoryRunReport(runId) {
    if (!runId || activeFetchRunId === runId) return;
    activeFetchRunId = runId;
    setInlineFeedback(historyFeedback, 'info', `Loading report for ${runId}...`);

    try {
      const result = await fetchRunReport(runId);
      if (result.ok && result.data) {
        setInlineFeedback(historyFeedback, null, '');
        if (onOpenReport) onOpenReport(result.data);
      } else {
        const msg =
          result.status === 404
            ? `No persisted report found for run '${runId}'.`
            : result.error?.error || `Failed to load report (HTTP ${result.status}).`;
        setInlineFeedback(historyFeedback, 'error', msg);
      }
    } catch (e) {
      setInlineFeedback(historyFeedback, 'error', `Network error loading report: ${e.message}`);
    } finally {
      activeFetchRunId = null;
    }
  }

  async function loadHistory() {
    if (!historyTableBody) return;
    try {
      const data = await fetchHistory();
      const history = data.history || [];
      appState.historyCount = history.length;
      historyTableBody.innerHTML = '';

      if (!history.length) {
        historyTableBody.innerHTML =
          '<tr class="history-empty-row"><td colspan="6">No runs recorded in this session.</td></tr>';
        setInlineFeedback(historyFeedback, null, '');
        return;
      }

      history.forEach((h) => {
        const tr = document.createElement('tr');
        tr.className = 'history-row';
        const isRepo = h.failure_type === 'repository' || !h.scenario_id;
        const modeBadge = isRepo
          ? '<span class="tab-badge live">REAL REPO</span>'
          : '<span class="tab-badge mock">MOCK DEMO</span>';

        const statusMeta = getStatusMeta(h);

        tr.innerHTML = `
          <td class="cell-run-id">
            <button type="button" class="history-run-link" aria-label="Open full report for ${escapeHtml(h.run_id)}">
              <code>${escapeHtml(h.run_id)}</code>
            </button>
          </td>
          <td class="cell-target">${escapeHtml(h.scenario_name)}</td>
          <td class="cell-mode">${modeBadge}</td>
          <td class="cell-status">
            <span class="history-status-badge ${statusMeta.cls}">
              <span class="history-status-dot" aria-hidden="true"></span>
              <span>${escapeHtml(statusMeta.label)}</span>
            </span>
          </td>
          <td class="cell-verification"><code>${escapeHtml(h.verification_display)}</code></td>
          <td class="cell-timestamp tabular-nums">${escapeHtml(h.timestamp)}</td>
        `;

        const btn = tr.querySelector('.history-run-link');
        if (btn) {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            openHistoryRunReport(h.run_id);
          });
        }
        tr.addEventListener('click', (e) => {
          if (e.target.closest('button, a')) return;
          openHistoryRunReport(h.run_id);
        });

        historyTableBody.appendChild(tr);
      });
    } catch (e) {
      console.error('Failed to load history:', e);
      setInlineFeedback(historyFeedback, 'error', `Failed to load session history: ${e.message}`);
    }
  }

  return { loadHistory, openHistoryRunReport };
}
