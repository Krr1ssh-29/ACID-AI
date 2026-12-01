/**
 * ACID AI — Execution Workspace Bridge (ES Module)
 * Coordinates refined terminal log highlighting/filtering, truthful pipeline stepper,
 * diagnosis/patch/verification/delivery panels, report card, modal, and history table.
 */

import { initHistoryTable } from './components/historyTable.js';
import { initReportCard } from './components/reportCard.js';
import { initReportModal } from './components/reportModal.js';
import { showToast } from './components/toast.js';
import { escapeHtml, formatFileList } from './utils.js';

export function initWorkspaceBridge() {
  const terminalLogs = document.getElementById('terminal-logs');
  const logFilterInput = document.getElementById('input-log-filter');
  const logFilterCount = document.getElementById('log-filter-count');
  const stagePills = document.getElementById('stage-pills');
  const aiProviderBadge = document.getElementById('ai-provider-badge');
  const diagnosisRootCause = document.getElementById('diagnosis-root-cause');
  const diagnosisMeta = document.getElementById('diagnosis-meta');
  const diagnosisFixes = document.getElementById('diagnosis-fixes');
  const diagnosisEvidence = document.getElementById('diagnosis-evidence');
  const patchDiffContainer = document.getElementById('patch-diff');
  const patchPolicyChecks = document.getElementById('patch-policy-checks');
  const patchFilesList = document.getElementById('patch-files-list');
  const patchStateBadge = document.getElementById('patch-state-badge');
  const patchDiffStats = document.getElementById('patch-diff-stats');
  const verifStatusBadge = document.getElementById('verif-status-badge');
  const verifAlert = document.getElementById('verif-alert');
  const pubStatusBadge = document.getElementById('pub-status-badge');
  const pubAlert = document.getElementById('pub-alert');
  const badgeFinalStatus = document.getElementById('badge-final-status');
  const valLoopFinalStatus = document.getElementById('val-loop-final-status');
  const valLoopAttemptsCount = document.getElementById('val-loop-attempts-count');
  const valLoopVerifiedPatches = document.getElementById('val-loop-verified-patches');
  const stopReasonBox = document.getElementById('stop-reason-box');
  const valStopReason = document.getElementById('val-stop-reason');
  const attemptsTimeline = document.getElementById('attempts-timeline');
  const btnCopyLogs = document.getElementById('btn-copy-logs');
  const logsCopyFeedback = document.getElementById('logs-copy-feedback');

  let currentRawLogs = '';

  const reportModal = initReportModal();
  const reportCard = initReportCard({
    onOpenModal: reportModal.openReportModal,
  });
  const historyTable = initHistoryTable({
    onOpenReport: reportModal.openReportModal,
  });

  function classifyLogLine(line) {
    const trimmed = line.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('===') && trimmed.endsWith('===')) return 'log-line-section';
    if (
      /\b(ERROR|FAILED|FATAL|AssertionError|ModuleNotFoundError|ImportError|SyntaxError|Traceback)\b/i.test(
        trimmed
      ) ||
      /^E\d{3}:/.test(trimmed)
    ) {
      return 'log-line-error';
    }
    if (/\b(WARNING|BLOCKED|SKIPPED|TIMEOUT)\b/i.test(trimmed)) return 'log-line-warn';
    if (/\b(PASSED|VERIFIED|SUCCESS)\b/i.test(trimmed) || trimmed.endsWith(': success')) {
      return 'log-line-success';
    }
    return '';
  }

  function renderTerminalLogs(rawText) {
    currentRawLogs = rawText || '';
    if (!terminalLogs) return;

    const query = logFilterInput ? logFilterInput.value.trim().toLowerCase() : '';
    const lines = (currentRawLogs || 'No logs captured.').split('\n');
    const matched = query ? lines.filter((l) => l.toLowerCase().includes(query)) : lines;

    if (logFilterCount) {
      logFilterCount.textContent = query ? `${matched.length} / ${lines.length} lines` : `${lines.length} lines`;
    }

    if (matched.length === 0) {
      terminalLogs.innerHTML = `<span class="log-line-muted">No log lines match "${escapeHtml(query)}".</span>`;
      return;
    }

    terminalLogs.innerHTML = matched
      .map((line) => {
        const cls = classifyLogLine(line);
        const safe = escapeHtml(line) || ' ';
        return cls ? `<span class="log-line ${cls}">${safe}</span>` : `<span class="log-line">${safe}</span>`;
      })
      .join('\n');
  }

  if (logFilterInput) {
    logFilterInput.addEventListener('input', () => {
      if (currentRawLogs) {
        renderTerminalLogs(currentRawLogs);
      }
    });
  }

  if (btnCopyLogs && terminalLogs) {
    btnCopyLogs.addEventListener('click', async () => {
      const text = currentRawLogs || terminalLogs.innerText || terminalLogs.textContent || '';
      try {
        await navigator.clipboard.writeText(text);
        const label = btnCopyLogs.querySelector('span:last-child');
        if (label) label.textContent = 'Copied';
        if (logsCopyFeedback) logsCopyFeedback.textContent = 'Copied';
        showToast('Console output copied to clipboard.', 'success');
        setTimeout(() => {
          if (label) label.textContent = 'Copy';
          if (logsCopyFeedback) logsCopyFeedback.textContent = '';
        }, 2000);
      } catch (e) {
        if (logsCopyFeedback) logsCopyFeedback.textContent = 'Copy failed';
        showToast(`Unable to copy console output: ${e.message}`, 'error');
      }
    });
  }

  const STEP_LABELS = [
    'Log Detection',
    'AI Diagnosis',
    'Policy Validation',
    'Isolated Verification',
    'Draft PR Delivery',
  ];

  function updateStepper(stepStates) {
    for (let i = 1; i <= 5; i++) {
      const node = document.getElementById(`step-node-${i}`);
      if (!node) continue;
      node.className = 'step-node';
      const state = stepStates[i - 1] || 'idle';
      if (state !== 'idle') {
        node.classList.add(state);
      }
      if (state === 'active') {
        node.setAttribute('aria-current', 'step');
      } else {
        node.removeAttribute('aria-current');
      }
      const readableState = state === 'idle' ? 'waiting' : state;
      node.setAttribute('aria-label', `Step ${i}: ${STEP_LABELS[i - 1]} — ${readableState}`);
    }
  }

  function computeFailureStepperStates(data) {
    const patch = data.patch || {};
    const verif = data.verification || {};
    const pub = data.publication || {};
    const pubStatus = (pub.status || 'none').toLowerCase();
    const errCodes = (patch.validation_errors || []).map((e) => e.code);

    const step1 = 'completed';
    const providerBlocked =
      errCodes.includes('PROVIDER_UNAVAILABLE') || errCodes.includes('PROVIDER_ERROR');
    const step2 = providerBlocked ? 'blocked' : 'completed';

    let step3 = 'blocked';
    if (!providerBlocked) {
      if (patch.is_valid) {
        step3 = 'completed';
      } else if (errCodes.includes('LIVE_AI_REQUIRED') || errCodes.includes('CONTRACT_AMBIGUITY')) {
        step3 = 'blocked';
      } else if (patch.diff || errCodes.length > 0) {
        step3 = 'failed';
      }
    }

    let step4 = 'blocked';
    if (verif.is_verified) {
      step4 = 'completed';
    } else if (
      step3 !== 'completed' ||
      verif.status === 'infrastructure_failure' ||
      verif.badge_type === 'blocked'
    ) {
      step4 = 'blocked';
    } else {
      step4 = 'failed';
    }

    let step5 = 'blocked';
    if (pubStatus === 'published' || pubStatus === 'skipped_already_exists') {
      step5 = 'completed';
    } else if (pubStatus === 'skipped_phase_4' && verif.is_verified) {
      step5 = 'skipped';
    } else if (pubStatus === 'permission_error' || pubStatus === 'fork_limitation') {
      step5 = 'failed';
    }

    return [step1, step2, step3, step4, step5];
  }

  function renderSyntaxDiff(diffText) {
    if (!diffText || !diffText.trim()) {
      return '<span class="diff-line-header">// No patch generated (Pipeline healthy or triage bypassed)</span>';
    }

    const lines = diffText.split('\n');
    return lines
      .map((line) => {
        const escaped = escapeHtml(line);
        if (line.startsWith('---') || line.startsWith('+++')) {
          return `<span class="diff-line-header">${escaped}</span>`;
        } else if (line.startsWith('@@')) {
          return `<span class="diff-line-hunk">${escaped}</span>`;
        } else if (line.startsWith('+')) {
          return `<span class="diff-line-add">${escaped}</span>`;
        } else if (line.startsWith('-')) {
          return `<span class="diff-line-del">${escaped}</span>`;
        }
        return `<span>${escaped}</span>`;
      })
      .join('\n');
  }

  function computeDiffStats(diffText) {
    if (!diffText || !diffText.trim()) return { additions: 0, deletions: 0 };
    let additions = 0;
    let deletions = 0;
    for (const line of diffText.split('\n')) {
      if (line.startsWith('+') && !line.startsWith('+++')) additions += 1;
      else if (line.startsWith('-') && !line.startsWith('---')) deletions += 1;
    }
    return { additions, deletions };
  }

  function renderRunResult(data) {
    renderTerminalLogs(data.logs_raw || 'No logs captured.');

    if (stagePills) {
      stagePills.innerHTML = '';
      (data.stages || []).forEach((st) => {
        const pill = document.createElement('div');
        pill.className = `stage-badge ${st.status}`;
        pill.innerHTML = `
          <span class="sb-name">${escapeHtml(st.name)}</span>
          <span class="sb-status">${escapeHtml(st.status)}</span>
        `;
        stagePills.appendChild(pill);
      });
    }

    if (aiProviderBadge) {
      aiProviderBadge.textContent = data.truthfulness?.ai_provider || 'N/A';
    }

    const finalStatus = data.final_status || (data.is_healthy ? 'healthy' : 'unresolved');
    const attempts = data.attempts || [];
    const retryCount = data.retry_count != null ? data.retry_count : attempts.length;
    const maxAttempts = data.max_attempts || 3;
    const verifiedPatches = data.verified_patches || [];
    const patch = data.patch || {};

    if (valLoopFinalStatus) {
      valLoopFinalStatus.textContent = finalStatus.toUpperCase();
      valLoopFinalStatus.className = 'meta-box-val';
      if (finalStatus === 'repaired' || finalStatus === 'healthy') {
        valLoopFinalStatus.classList.add('tone-success');
      } else if (finalStatus === 'partially repaired') {
        valLoopFinalStatus.classList.add('tone-info');
      } else if (finalStatus === 'blocked') {
        valLoopFinalStatus.classList.add('tone-warning');
      } else {
        valLoopFinalStatus.classList.add('tone-failure');
      }
    }

    if (valLoopAttemptsCount) {
      valLoopAttemptsCount.textContent = `${retryCount} / ${maxAttempts}`;
    }

    if (valLoopVerifiedPatches) {
      valLoopVerifiedPatches.textContent = `${verifiedPatches.length}`;
    }

    if (badgeFinalStatus) {
      const badgeClasses = {
        repaired: 'verified',
        healthy: 'verified',
        'partially repaired': 'info',
        blocked: 'blocked',
        unresolved: 'failed',
      };
      badgeFinalStatus.className = `badge-pill ${badgeClasses[finalStatus] || 'blocked'}`;
      badgeFinalStatus.textContent = finalStatus.toUpperCase();
    }

    if (stopReasonBox && valStopReason) {
      if (data.stop_reason) {
        stopReasonBox.style.display = 'block';
        valStopReason.textContent = data.stop_reason;
      } else {
        stopReasonBox.style.display = 'none';
      }
    }

    if (attemptsTimeline) {
      attemptsTimeline.innerHTML = '';
      if (data.is_healthy) {
        attemptsTimeline.innerHTML =
          '<p class="empty-note">No repair attempts needed (repository healthy).</p>';
      } else if (attempts.length === 0) {
        attemptsTimeline.innerHTML =
          '<p class="empty-note">No repair attempts executed.</p>';
      } else {
        attempts.forEach((att) => {
          const item = document.createElement('div');
          const statusClass =
            att.status === 'VERIFIED_SUCCESS' || att.status === 'VERIFIED'
              ? 'verified'
              : att.status === 'VERIFIED_FAILED' || att.status === 'TEST_FAILED'
                ? 'verification_failed'
                : 'blocked';
          item.className = `attempt-item ${statusClass}`;
          const badgeClass =
            att.status === 'VERIFIED_SUCCESS' || att.status === 'VERIFIED'
              ? 'verified'
              : att.status === 'VERIFIED_FAILED' || att.status === 'TEST_FAILED'
                ? 'failed'
                : 'blocked';
          const patchFiles = formatFileList(att.patch && att.patch.files);
          const rootCause = att.diagnosis
            ? att.diagnosis.root_cause || 'Diagnosis completed'
            : 'Diagnosis unavailable';

          item.innerHTML = `
            <div class="attempt-header">
              <span class="attempt-title">Attempt #${att.attempt}: <code>${escapeHtml(att.failure_category || 'actionable_failure')}</code></span>
              <span class="badge-pill ${badgeClass}">${escapeHtml(att.status)}</span>
            </div>
            <div class="attempt-details">
              <div><strong>Diagnosis:</strong> ${escapeHtml(rootCause)}</div>
              <div><strong>Candidate Files:</strong> <code>${escapeHtml(patchFiles)}</code></div>
              <div><strong>Outcome:</strong> ${escapeHtml(att.reason || 'Verification completed')}</div>
            </div>
          `;
          attemptsTimeline.appendChild(item);
        });
      }
    }

    if (data.is_healthy) {
      updateStepper(['completed', 'skipped', 'skipped', 'skipped', 'skipped']);

      if (diagnosisRootCause) {
        diagnosisRootCause.innerHTML = `<strong>Pipeline Healthy:</strong> ${escapeHtml(data.classification.message)}`;
      }
      if (diagnosisMeta) {
        diagnosisMeta.innerHTML = `
          <div class="meta-box"><span class="meta-box-label">Status</span><div class="meta-box-val tone-success">HEALTHY</div></div>
          <div class="meta-box"><span class="meta-box-label">Token Spend</span><div class="meta-box-val tabular-nums">0 Tokens</div></div>
          <div class="meta-box"><span class="meta-box-label">PR Comments</span><div class="meta-box-val tabular-nums">0 Comments</div></div>
        `;
      }
      if (diagnosisFixes) {
        diagnosisFixes.innerHTML = '<p class="empty-note">No remediation needed.</p>';
      }
      if (diagnosisEvidence) diagnosisEvidence.textContent = 'None (healthy bypass active)';

      if (patchStateBadge) {
        patchStateBadge.className = 'badge-pill neutral';
        patchStateBadge.textContent = 'SKIPPED';
      }
      if (patchDiffStats) patchDiffStats.textContent = '';
      if (patchDiffContainer) patchDiffContainer.innerHTML = renderSyntaxDiff('');
      if (patchFilesList) patchFilesList.textContent = 'None';
      if (patchPolicyChecks) {
        patchPolicyChecks.innerHTML = '<span class="policy-chip">No modifications required</span>';
      }

      if (verifStatusBadge) {
        verifStatusBadge.className = 'badge-pill verified';
        verifStatusBadge.textContent = 'Bypassed (Healthy)';
      }
      if (verifAlert) {
        verifAlert.className = 'safety-alert healthy';
        verifAlert.innerHTML = `
          <div class="alert-text">
            <h4>Silent Healthy-Run Bypass</h4>
            <p>Zero tokens spent. Candidate patch generation and container verification were safely skipped.</p>
          </div>
        `;
      }

      if (pubStatusBadge) {
        pubStatusBadge.className = 'badge-pill verified';
        pubStatusBadge.textContent = 'Skipped';
      }
      if (pubAlert) {
        pubAlert.className = 'safety-alert healthy';
        pubAlert.innerHTML = `
          <div class="alert-text">
            <h4>Zero Superfluous Comments</h4>
            <p>Healthy CI jobs do not trigger PR comments or repair branches.</p>
          </div>
        `;
      }

      reportCard.renderReportCard(data);
      return;
    }

    // Failure Triaged Render
    updateStepper(computeFailureStepperStates(data));

    const diag = data.diagnosis || {};
    if (diagnosisRootCause) {
      diagnosisRootCause.innerHTML = `<strong>Root Cause:</strong> ${escapeHtml(diag.root_cause || 'Diagnosing root cause...')}`;
    }
    if (diagnosisMeta) {
      const sevTone =
        diag.severity === 'high' || diag.severity === 'critical' ? 'tone-failure' : 'tone-warning';
      diagnosisMeta.innerHTML = `
        <div class="meta-box"><span class="meta-box-label">Category</span><div class="meta-box-val">${escapeHtml((diag.failure_types || []).join(', ') || 'N/A')}</div></div>
        <div class="meta-box"><span class="meta-box-label">Severity</span><div class="meta-box-val ${sevTone}">${escapeHtml((diag.severity || 'unknown').toUpperCase())}</div></div>
        <div class="meta-box"><span class="meta-box-label">Confidence</span><div class="meta-box-val tone-success">${escapeHtml((diag.confidence || 'medium').toUpperCase())}</div></div>
      `;
    }

    const verif = data.verification || {};
    const fixActionStateLabel = verif.is_verified
      ? 'Verified in sandbox — eligible for Draft PR review'
      : 'Proposed action only — not applied to repository';

    if (diagnosisFixes) {
      diagnosisFixes.innerHTML = '';
      if (diag.fixes && diag.fixes.length > 0) {
        diag.fixes.forEach((f) => {
          const fixBox = document.createElement('div');
          fixBox.className = 'fix-item';
          fixBox.innerHTML = `
            <div class="fix-header-row">
              <span class="fix-title">[${escapeHtml((f.type || 'fix').toUpperCase())}] ${escapeHtml(f.title || '')}</span>
              <span class="fix-state-note">${escapeHtml(fixActionStateLabel)}</span>
            </div>
            <div class="fix-desc">${escapeHtml(f.description || '')}</div>
            ${f.code ? `<code class="fix-code">${escapeHtml(f.code)}</code>` : ''}
          `;
          diagnosisFixes.appendChild(fixBox);
        });
      } else {
        const isLiveAiReq =
          data.status === 'BLOCKED' ||
          data.final_status === 'blocked' ||
          (patch.validation_errors || []).some(
            (e) => e.code === 'LIVE_AI_REQUIRED' || e.code === 'PROVIDER_UNAVAILABLE'
          );
        const emptyMsg = isLiveAiReq
          ? 'Automated candidate patch synthesis is unavailable in offline mock mode (LIVE_AI_REQUIRED). Genuine failure logs and affected files have been captured and triaged. Provide live AI credentials (GEMINI_API_KEY or ANTHROPIC_API_KEY) to generate candidate code repairs.'
          : 'No specific automated code fixes proposed for this failure.';
        diagnosisFixes.innerHTML = `
          <div class="fix-item">
            <div class="fix-title tone-warning">Offline Triage / Live AI Required</div>
            <div class="fix-desc">${escapeHtml(emptyMsg)}</div>
          </div>
        `;
      }
    }

    if (diagnosisEvidence) {
      diagnosisEvidence.textContent = diag.log_evidence || 'No cited evidence.';
    }

    if (patchStateBadge) {
      if (!patch.diff) {
        patchStateBadge.className = 'badge-pill neutral';
        patchStateBadge.textContent = 'NONE';
      } else if (verif.is_verified) {
        patchStateBadge.className = 'badge-pill verified';
        patchStateBadge.textContent = 'VERIFIED PATCH';
      } else if (patch.is_valid) {
        patchStateBadge.className = 'badge-pill info';
        patchStateBadge.textContent = 'PROPOSED PATCH';
      } else {
        patchStateBadge.className = 'badge-pill failed';
        patchStateBadge.textContent = 'POLICY REJECTED';
      }
    }

    if (patchDiffStats) {
      if (patch.diff) {
        const { additions, deletions } = computeDiffStats(patch.diff);
        patchDiffStats.innerHTML = `<span class="tone-success">+${additions}</span> / <span class="tone-failure">-${deletions}</span>`;
      } else {
        patchDiffStats.textContent = '';
      }
    }

    if (patchDiffContainer) {
      if (!patch.diff) {
        const isOfflineMock =
          data.status === 'BLOCKED' ||
          data.final_status === 'blocked' ||
          (patch.validation_errors || []).some(
            (e) => e.code === 'LIVE_AI_REQUIRED' || e.code === 'PROVIDER_UNAVAILABLE'
          );
        const bannerTitle = isOfflineMock
          ? 'Live AI Required for Automated Patch Synthesis'
          : 'No Candidate Patch Generated';
        const explanationText =
          patch.explanation ||
          (isOfflineMock
            ? 'Candidate patch generation is unavailable in offline mock mode (LIVE_AI_REQUIRED). Real repository tests were executed and genuine failure evidence was captured.'
            : 'No diff available for this run.');
        patchDiffContainer.innerHTML = `
          <div class="diff-empty-notice">
            <div class="diff-empty-title tone-warning">${escapeHtml(bannerTitle)}</div>
            <div class="diff-empty-body">${escapeHtml(explanationText)}</div>
          </div>
        `;
      } else {
        patchDiffContainer.innerHTML = renderSyntaxDiff(patch.diff);
      }
    }

    const targetFiles =
      patch.files && patch.files.length
        ? patch.files
        : data.affected_files && data.affected_files.length
          ? data.affected_files
          : [];
    if (patchFilesList) patchFilesList.textContent = formatFileList(targetFiles);

    if (patchPolicyChecks) {
      if (patch.is_valid) {
        patchPolicyChecks.innerHTML = `
          <span class="policy-chip">Path Allowlist Enforced</span>
          <span class="policy-chip">Traversal Blocked</span>
          <span class="policy-chip">Prohibited Files Protected (.git, .github)</span>
          <span class="policy-chip">Bounds Checked (&le; ${patch.max_lines || 150} lines, &le; ${patch.max_files || 5} files)</span>
          <span class="policy-chip">In-Memory AST Matching Passed</span>
        `;
      } else {
        const errList = (patch.validation_errors || [])
          .map((e) => `[${e.code}] ${e.message}`)
          .join('; ');
        patchPolicyChecks.innerHTML = `
          <span class="policy-chip is-rejected">
            Policy Status: ${escapeHtml(errList || patch.explanation || 'Patch not validated')}
          </span>
        `;
      }
    }

    if (verifStatusBadge) {
      verifStatusBadge.className = `badge-pill ${verif.badge_type || 'blocked'}`;
      verifStatusBadge.textContent = verif.display || 'BLOCKED';
    }
    if (verifAlert) {
      verifAlert.className = `safety-alert ${verif.badge_type === 'verified' ? 'verified' : 'blocked'}`;
      verifAlert.innerHTML = `
        <div class="alert-text">
          <h4>${verif.badge_type === 'verified' ? 'Container Isolation Verified' : 'Fail-Closed Safety Gate Active'}</h4>
          <p>${escapeHtml(verif.message || 'Verification outcome recorded.')}</p>
          ${verif.error_detail ? `<p class="alert-detail">Detail: ${escapeHtml(verif.error_detail)}</p>` : ''}
        </div>
      `;
    }

    const pub = data.publication || {};
    const pubStatus = (pub.status || 'none').toLowerCase();
    const isPubSuccess = pubStatus === 'published' || pubStatus === 'success';

    if (pubStatusBadge && pubAlert) {
      if (isPubSuccess && pub.pr_url) {
        pubStatusBadge.className = 'badge-pill verified';
        pubStatusBadge.textContent = pub.display || `Draft PR #${pub.pr_number || ''}`;
        pubAlert.className = 'safety-alert verified';
        pubAlert.innerHTML = `
          <div class="alert-text">
            <h4>Verified Draft PR Created</h4>
            <p>
              Successfully published Draft Pull Request:
              <a href="${escapeHtml(pub.pr_url)}" target="_blank" rel="noopener noreferrer">
                Draft PR #${escapeHtml(String(pub.pr_number || ''))}
              </a>
              on dedicated branch <code>${escapeHtml(pub.branch_name || '')}</code>.
            </p>
            <p class="alert-footnote">
              Human engineering review and approval remain mandatory before merging.
            </p>
          </div>
        `;
      } else if (pubStatus === 'skipped_already_exists') {
        pubStatusBadge.className = 'badge-pill verified';
        pubStatusBadge.textContent = `Existing PR #${pub.pr_number || ''}`;
        pubAlert.className = 'safety-alert verified';
        pubAlert.innerHTML = `
          <div class="alert-text">
            <h4>Repair PR Already Exists</h4>
            <p>
              An active Draft Pull Request already exists for this branch:
              <a href="${escapeHtml(pub.pr_url || '#')}" target="_blank" rel="noopener noreferrer">
                Draft PR #${escapeHtml(String(pub.pr_number || ''))}
              </a>.
            </p>
          </div>
        `;
      } else if (pubStatus === 'skipped_healthy') {
        pubStatusBadge.className = 'badge-pill verified';
        pubStatusBadge.textContent = 'Skipped (Healthy)';
        pubAlert.className = 'safety-alert healthy';
        pubAlert.innerHTML = `
          <div class="alert-text">
            <h4>Zero Superfluous Pull Requests</h4>
            <p>Repository is healthy; no pull request needed.</p>
          </div>
        `;
      } else if (pubStatus === 'skipped_missing_token') {
        pubStatusBadge.className = 'badge-pill blocked';
        pubStatusBadge.textContent = 'SKIPPED — Missing Token';
        pubAlert.className = 'safety-alert blocked';
        pubAlert.innerHTML = `
          <div class="alert-text">
            <h4>GitHub Token Missing</h4>
            <p>${escapeHtml(pub.message || 'Draft PR publishing is enabled, but no GitHub token was provided.')}</p>
          </div>
        `;
      } else if (pubStatus === 'skipped_missing_remote') {
        pubStatusBadge.className = 'badge-pill blocked';
        pubStatusBadge.textContent = 'SKIPPED — Missing Remote';
        pubAlert.className = 'safety-alert blocked';
        pubAlert.innerHTML = `
          <div class="alert-text">
            <h4>GitHub Remote Origin Missing</h4>
            <p>${escapeHtml(pub.message || 'Repository does not have a configured GitHub remote origin.')}</p>
          </div>
        `;
      } else if (pubStatus === 'permission_error') {
        pubStatusBadge.className = 'badge-pill blocked';
        pubStatusBadge.textContent = 'PERMISSION ERROR';
        pubAlert.className = 'safety-alert blocked';
        pubAlert.innerHTML = `
          <div class="alert-text">
            <h4>GitHub Authentication / Permission Error</h4>
            <p>${escapeHtml(pub.message || 'Authentication failed or insufficient repository write scopes.')}</p>
          </div>
        `;
      } else if (pubStatus === 'fork_limitation') {
        pubStatusBadge.className = 'badge-pill blocked';
        pubStatusBadge.textContent = 'FORK LIMITATION';
        pubAlert.className = 'safety-alert blocked';
        pubAlert.innerHTML = `
          <div class="alert-text">
            <h4>Fork Limitation Active</h4>
            <p>${escapeHtml(pub.message || 'Write permissions restricted on fork.')}</p>
          </div>
        `;
      } else {
        pubStatusBadge.className = 'badge-pill blocked';
        pubStatusBadge.textContent = pub.display || 'BLOCKED';
        pubAlert.className = 'safety-alert blocked';
        pubAlert.innerHTML = `
          <div class="alert-text">
            <h4>${escapeHtml(pub.display || 'Publication Gate')}</h4>
            <p>${escapeHtml(pub.message || 'Draft PR publishing is not active.')}</p>
          </div>
        `;
      }
    }

    reportCard.renderReportCard(data);
  }

  return {
    updateStepper,
    renderSyntaxDiff,
    resetReportCardState: reportCard.resetReportCardState,
    renderRunResult,
    loadHistory: historyTable.loadHistory,
    openReportModal: reportModal.openReportModal,
    closeReportModal: reportModal.closeReportModal,
  };
}
