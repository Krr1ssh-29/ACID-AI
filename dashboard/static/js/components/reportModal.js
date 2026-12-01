/**
 * ACID AI — Report Modal Component (Native <dialog>)
 * Displays Plain-English summary, technical metadata, full Markdown report,
 * and Copy Markdown / Export PDF / Close controls with accessible focus & Esc handling.
 */

import { downloadReportPdf, escapeHtml, setInlineFeedback } from '../utils.js';

export function initReportModal() {
  const dialog = document.getElementById('modal-report-overlay');
  const titleEl = document.getElementById('modal-report-title');
  const outcomeBadge = document.getElementById('modal-outcome-badge');
  const modalSummaryBox = document.getElementById('modal-summary-box');
  const modalSummaryContent = document.getElementById('modal-summary-content');
  const modalTechOverview = document.getElementById('modal-tech-overview');
  const modalReportContent = document.getElementById('modal-report-content');
  const modalFeedback = document.getElementById('modal-feedback');
  const btnModalPdf = document.getElementById('btn-modal-pdf');
  const btnModalCopy = document.getElementById('btn-modal-copy');
  const btnModalClose = document.getElementById('btn-modal-close');

  const outcomeBadgeClasses = {
    repaired: 'verified',
    healthy: 'verified',
    'partially repaired': 'info',
    blocked: 'blocked',
    unresolved: 'failed',
  };

  function closeReportModal() {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      dialog.classList.add('hidden');
      dialog.removeAttribute('open');
    }
  }

  function openReportModal(report) {
    if (!dialog || !modalReportContent || !report) return;

    const outcome = (report.outcome || 'unresolved').toLowerCase();
    setInlineFeedback(modalFeedback, null, '');

    if (titleEl) {
      titleEl.textContent = `Report — ${report.run_id || 'Unknown Run'}`;
    }
    if (outcomeBadge) {
      outcomeBadge.className = `badge-pill ${outcomeBadgeClasses[outcome] || 'neutral'}`;
      outcomeBadge.textContent = outcome.toUpperCase();
    }

    if (modalSummaryBox && modalSummaryContent) {
      if (report.summary) {
        modalSummaryBox.hidden = false;
        modalSummaryBox.style.display = 'block';
        const s = report.summary;
        const rows = [
          ['Outcome', s.overall_outcome_text || s.overall_outcome || outcome.toUpperCase()],
          ['What Happened', s.what_happened || '-'],
          ['Why It Happened', s.why_it_happened || '-'],
          ['What Was Attempted', s.what_acid_attempted || '-'],
          ['What Worked', s.did_repair_work || '-'],
          ['Why Stopped', s.why_agent_stopped || '-'],
          ['Recommended Next Steps', s.what_to_do_next || '-'],
        ];
        const pubVal = s.pr_url
          ? `<a href="${escapeHtml(s.pr_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.publication_status || 'View Draft PR')} (PR #${escapeHtml(String(s.pr_number || ''))})</a>`
          : escapeHtml(s.publication_status || '-');

        modalSummaryContent.innerHTML = `
          <dl class="summary-dl">
            ${rows
              .map(
                ([label, val]) => `
              <div class="summary-row">
                <dt>${escapeHtml(label)}</dt>
                <dd>${escapeHtml(val)}</dd>
              </div>
            `
              )
              .join('')}
            <div class="summary-row">
              <dt>Publication Status</dt>
              <dd>${pubVal}</dd>
            </div>
          </dl>
        `;
      } else {
        modalSummaryBox.hidden = true;
        modalSummaryBox.style.display = 'none';
      }
    }

    if (modalTechOverview) {
      const pub = report.publication || {};
      const techPairs = [
        ['Run ID', report.run_id || '-', true],
        ['Repository', report.repository || '-', true],
        ['Branch', report.branch || '-', true],
        ['Base Commit', report.short_sha || report.base_commit || '-', true],
        ['Execution Mode', report.mode || '-', true],
        ['Attempts', String(report.retry_count ?? 0), true],
        ['Duration', report.elapsed_seconds != null ? `${report.elapsed_seconds}s` : '-', true],
        ['Delivery', pub.pr_url ? `PR #${pub.pr_number || ''}` : pub.outcome || 'skipped', false],
      ];
      modalTechOverview.innerHTML = techPairs
        .map(
          ([label, val, isMono]) => `
        <div class="meta-box">
          <span class="meta-box-label">${escapeHtml(label)}</span>
          <div class="meta-box-val ${isMono ? 'is-mono' : ''}">${escapeHtml(val)}</div>
        </div>
      `
        )
        .join('');
    }

    modalReportContent.textContent = report.markdown || JSON.stringify(report, null, 2);

    if (btnModalPdf) {
      btnModalPdf.onclick = () => downloadReportPdf(report.run_id, btnModalPdf, modalFeedback);
    }

    if (btnModalCopy) {
      btnModalCopy.onclick = async () => {
        const text = modalReportContent.textContent || '';
        if (!text) return;
        try {
          await navigator.clipboard.writeText(text);
          const orig = btnModalCopy.textContent;
          btnModalCopy.textContent = 'Copied!';
          setInlineFeedback(modalFeedback, 'success', 'Markdown report copied to clipboard.');
          setTimeout(() => {
            btnModalCopy.textContent = orig || 'Copy Markdown';
          }, 2000);
        } catch (e) {
          setInlineFeedback(modalFeedback, 'error', `Failed to copy Markdown: ${e.message}`);
        }
      };
    }

    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      dialog.classList.remove('hidden');
      dialog.setAttribute('open', '');
    }
  }

  if (btnModalClose) {
    btnModalClose.addEventListener('click', closeReportModal);
  }

  // Fallback light-dismiss for browsers lacking <dialog closedby="any">
  if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
    const isOutsideDialog = (e) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutsideDialog(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutsideDialog(e)) {
        closeReportModal();
      }
      pressedOutside = false;
    });
  }

  return { openReportModal, closeReportModal };
}
