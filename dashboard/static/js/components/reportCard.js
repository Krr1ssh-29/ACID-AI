/**
 * ACID AI — Final Report Card Component
 * Manages Level 1 (Plain-English 8-field Summary), Level 2 (Technical Overview),
 * Verification Scope, and Report Export Actions (Modal, PDF, Markdown, JSON).
 */

import {
  downloadFile,
  downloadReportPdf,
  escapeHtml,
  setInlineFeedback,
} from '../utils.js';
import { showToast } from './toast.js';

export function initReportCard({ onOpenModal }) {
  const reportOutcomeBadge = document.getElementById('report-outcome-badge');
  const reportValRunId = document.getElementById('report-val-run-id');
  const reportValOutcome = document.getElementById('report-val-outcome');
  const reportValAttempts = document.getElementById('report-val-attempts');
  const reportValDelivery = document.getElementById('report-val-delivery');
  const reportValScope = document.getElementById('report-val-scope');
  const exportFeedback = document.getElementById('report-export-feedback');

  const btnViewReport = document.getElementById('btn-view-report');
  const btnExportPdf = document.getElementById('btn-export-pdf');
  const btnExportMarkdown = document.getElementById('btn-export-markdown');
  const btnExportJson = document.getElementById('btn-export-json');

  const outcomeLabels = {
    repaired: 'REPAIRED',
    healthy: 'HEALTHY',
    'partially repaired': 'PARTIALLY REPAIRED',
    blocked: 'BLOCKED',
    unresolved: 'UNRESOLVED',
  };

  const outcomeTones = {
    repaired: 'tone-success',
    healthy: 'tone-success',
    'partially repaired': 'tone-info',
    blocked: 'tone-warning',
    unresolved: 'tone-failure',
  };

  const outcomeBadgeClasses = {
    repaired: 'verified',
    healthy: 'verified',
    'partially repaired': 'info',
    blocked: 'blocked',
    unresolved: 'failed',
  };

  function setButtonsDisabled(disabled) {
    if (btnViewReport) btnViewReport.disabled = disabled;
    if (btnExportPdf) btnExportPdf.disabled = disabled;
    if (btnExportMarkdown) btnExportMarkdown.disabled = disabled;
    if (btnExportJson) btnExportJson.disabled = disabled;
  }

  function resetReportCardState() {
    const summaryOutcome = document.getElementById('summary-outcome');
    const summaryWhat = document.getElementById('summary-what');
    const summaryWhy = document.getElementById('summary-why');
    const summaryAttempted = document.getElementById('summary-attempted');
    const summaryWorked = document.getElementById('summary-worked');
    const summaryStopped = document.getElementById('summary-stopped');
    const summaryNext = document.getElementById('summary-next');
    const summaryPub = document.getElementById('summary-pub');

    if (summaryOutcome) summaryOutcome.innerHTML = '<dt>Outcome</dt><dd>Awaiting run...</dd>';
    if (summaryWhat) summaryWhat.innerHTML = '<dt>What Happened</dt><dd>-</dd>';
    if (summaryWhy) summaryWhy.innerHTML = '<dt>Why It Happened</dt><dd>-</dd>';
    if (summaryAttempted) summaryAttempted.innerHTML = '<dt>What Was Attempted</dt><dd>-</dd>';
    if (summaryWorked) summaryWorked.innerHTML = '<dt>What Worked</dt><dd>-</dd>';
    if (summaryStopped) summaryStopped.innerHTML = '<dt>Why Execution Stopped</dt><dd>-</dd>';
    if (summaryNext) summaryNext.innerHTML = '<dt>Recommended Next Steps</dt><dd>-</dd>';
    if (summaryPub) summaryPub.innerHTML = '<dt>Publication Status</dt><dd>-</dd>';

    if (reportOutcomeBadge) {
      reportOutcomeBadge.className = 'badge-pill neutral';
      reportOutcomeBadge.textContent = 'AWAITING RUN';
    }
    if (reportValRunId) reportValRunId.textContent = 'None';
    if (reportValOutcome) {
      reportValOutcome.textContent = '-';
      reportValOutcome.className = 'meta-box-val';
    }
    if (reportValAttempts) reportValAttempts.textContent = '0';
    if (reportValDelivery) {
      reportValDelivery.textContent = 'Disabled';
      reportValDelivery.className = 'meta-box-val';
    }
    if (reportValScope) {
      reportValScope.textContent =
        'Awaiting run completion to render evidence-based verification scope statement.';
    }

    setInlineFeedback(exportFeedback, null, '');
    setButtonsDisabled(true);
  }

  function renderReportCard(data) {
    const finalRep = data.final_report;
    if (!finalRep) return;

    const pub = data.publication || {};
    const pubStatus = (pub.status || 'none').toLowerCase();
    const isPubSuccess = pubStatus === 'published' || pubStatus === 'success';
    const outcome = (finalRep.outcome || 'unresolved').toLowerCase();
    const toneClass = outcomeTones[outcome] || '';
    const runId = finalRep.run_id || data.run_id;

    if (reportValRunId) reportValRunId.textContent = runId;
    if (reportValOutcome) {
      reportValOutcome.textContent = outcomeLabels[outcome] || outcome.toUpperCase();
      reportValOutcome.className = `meta-box-val ${toneClass}`.trim();
    }
    if (reportOutcomeBadge) {
      reportOutcomeBadge.className = `badge-pill ${outcomeBadgeClasses[outcome] || 'blocked'}`;
      reportOutcomeBadge.textContent = outcomeLabels[outcome] || outcome.toUpperCase();
    }
    if (reportValAttempts) {
      reportValAttempts.textContent = `${finalRep.retry_count || 0} / ${data.max_attempts || 3}`;
    }
    if (reportValDelivery) {
      if (isPubSuccess) {
        reportValDelivery.textContent = `Published (PR #${pub.pr_number || ''})`;
        reportValDelivery.className = 'meta-box-val tone-success';
      } else if (pubStatus.includes('skipped')) {
        reportValDelivery.textContent = 'Skipped';
        reportValDelivery.className = 'meta-box-val tone-muted';
      } else {
        reportValDelivery.textContent = 'Blocked';
        reportValDelivery.className = 'meta-box-val tone-warning';
      }
    }
    if (reportValScope) {
      reportValScope.textContent =
        finalRep.verification_scope_statement || 'Truthful verification scope active.';
    }

    const summary = finalRep.summary ? finalRep.summary : data.summary || null;
    if (summary) {
      const summaryOutcome = document.getElementById('summary-outcome');
      const summaryWhat = document.getElementById('summary-what');
      const summaryWhy = document.getElementById('summary-why');
      const summaryAttempted = document.getElementById('summary-attempted');
      const summaryWorked = document.getElementById('summary-worked');
      const summaryStopped = document.getElementById('summary-stopped');
      const summaryNext = document.getElementById('summary-next');
      const summaryPub = document.getElementById('summary-pub');

      if (summaryOutcome) {
        const outText =
          summary.overall_outcome_text ||
          summary.overall_outcome ||
          outcomeLabels[outcome] ||
          outcome.toUpperCase();
        summaryOutcome.innerHTML = `<dt>Outcome</dt><dd class="summary-outcome-val ${escapeHtml(toneClass)}">${escapeHtml(outText)}</dd>`;
      }
      if (summaryWhat) {
        summaryWhat.innerHTML = `<dt>What Happened</dt><dd>${escapeHtml(summary.what_happened || '-')}</dd>`;
      }
      if (summaryWhy) {
        summaryWhy.innerHTML = `<dt>Why It Happened</dt><dd>${escapeHtml(summary.why_it_happened || '-')}</dd>`;
      }
      if (summaryAttempted) {
        summaryAttempted.innerHTML = `<dt>What Was Attempted</dt><dd>${escapeHtml(summary.what_acid_attempted || '-')}</dd>`;
      }
      if (summaryWorked) {
        summaryWorked.innerHTML = `<dt>What Worked</dt><dd>${escapeHtml(summary.did_repair_work || '-')}</dd>`;
      }
      if (summaryStopped) {
        summaryStopped.innerHTML = `<dt>Why Execution Stopped</dt><dd>${escapeHtml(summary.why_agent_stopped || '-')}</dd>`;
      }
      if (summaryNext) {
        summaryNext.innerHTML = `<dt>Recommended Next Steps</dt><dd>${escapeHtml(summary.what_to_do_next || '-')}</dd>`;
      }
      if (summaryPub) {
        if (summary.pr_url) {
          summaryPub.innerHTML = `<dt>Publication Status</dt><dd><a href="${escapeHtml(summary.pr_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(summary.publication_status)} (PR #${escapeHtml(String(summary.pr_number || ''))})</a></dd>`;
        } else {
          summaryPub.innerHTML = `<dt>Publication Status</dt><dd>${escapeHtml(summary.publication_status || '-')}</dd>`;
        }
      }
    }

    setInlineFeedback(exportFeedback, null, '');
    setButtonsDisabled(false);

    if (btnViewReport) {
      btnViewReport.onclick = () => {
        if (onOpenModal) onOpenModal(finalRep);
      };
    }
    if (btnExportPdf) {
      btnExportPdf.onclick = () => downloadReportPdf(runId, btnExportPdf, exportFeedback);
    }
    if (btnExportMarkdown) {
      btnExportMarkdown.onclick = () => {
        try {
          const filename = `${finalRep.run_id}-report.md`;
          downloadFile(filename, finalRep.markdown || '', 'text/markdown');
          const msg = `Exported ${filename}`;
          setInlineFeedback(exportFeedback, 'success', msg);
          showToast(msg, 'success');
        } catch (e) {
          const err = `Failed to export Markdown: ${e.message}`;
          setInlineFeedback(exportFeedback, 'error', err);
          showToast(err, 'error');
        }
      };
    }
    if (btnExportJson) {
      btnExportJson.onclick = () => {
        try {
          const filename = `${finalRep.run_id}-report.json`;
          downloadFile(filename, JSON.stringify(finalRep, null, 2), 'application/json');
          const msg = `Exported ${filename}`;
          setInlineFeedback(exportFeedback, 'success', msg);
          showToast(msg, 'success');
        } catch (e) {
          const err = `Failed to export JSON: ${e.message}`;
          setInlineFeedback(exportFeedback, 'error', err);
          showToast(err, 'error');
        }
      };
    }
  }

  return { resetReportCardState, renderReportCard };
}
