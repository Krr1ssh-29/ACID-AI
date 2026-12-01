/**
 * ACID AI — Repository-First Control Console Component
 * Manages repository validation, Git metadata display, opt-in PR delivery, and run execution.
 */

import {
  fetchCurrentRepository,
  validateRepositoryPath,
  runRepositoryAnalysis,
} from '../api.js';
import { appState } from '../state.js';
import { classifyClientError } from '../utils.js';
import { showToast } from './toast.js';

export function initRepoConsole({
  onResetReportCard,
  onUpdateStepper,
  onRenderRunResult,
  onHistoryReload,
  onExecutionStateChange,
}) {
  const inputRepoPath = document.getElementById('input-repo-path');
  const btnInspectRepo = document.getElementById('btn-inspect-repo');
  const btnRunAnalysis = document.getElementById('btn-run-analysis');
  const valBranch = document.getElementById('val-branch');
  const valCommit = document.getElementById('val-commit');
  const valClean = document.getElementById('val-clean');
  const valRemote = document.getElementById('val-remote');
  const repoDetectedTags = document.getElementById('repo-detected-tags');
  const repoValidationFeedback = document.getElementById('repo-validation-feedback');
  const terminalLogs = document.getElementById('terminal-logs');

  const runStatusDot = document.getElementById('run-status-dot');
  const runStatusTitle = document.getElementById('run-status-title');
  const runStatusSubtitle = document.getElementById('run-status-subtitle');
  const tagRunId = document.getElementById('tag-run-id');
  const tagRunMode = document.getElementById('tag-run-mode');
  const tagRunAttempts = document.getElementById('tag-run-attempts');
  const tagRunTime = document.getElementById('tag-run-time');

  function setRepoFeedback(isValid, message) {
    if (!repoValidationFeedback) return;
    repoValidationFeedback.className = 'repo-validation-feedback';
    if (isValid === true) {
      repoValidationFeedback.classList.add('valid');
    } else if (isValid === false) {
      repoValidationFeedback.classList.add('invalid');
    }
    repoValidationFeedback.textContent = message;
  }

  function renderRepoMetadata(repo) {
    appState.repoMeta = repo;
    if (valBranch) valBranch.textContent = repo.branch || 'unknown';
    if (valCommit) valCommit.textContent = repo.short_sha || 'unknown';
    if (valClean) {
      valClean.textContent = repo.is_clean ? 'Clean' : 'Modified (Dirty)';
      valClean.className = repo.is_clean ? 'tone-success' : 'tone-warning';
    }

    if (valRemote) {
      if (repo.github_repo) {
        valRemote.textContent = repo.github_repo;
        valRemote.className = 'tone-info';
      } else if (repo.remote_url) {
        valRemote.textContent = repo.remote_url;
        valRemote.className = 'tone-info';
      } else {
        valRemote.textContent = 'local only';
        valRemote.className = 'tone-muted';
      }
    }

    if (repoDetectedTags) {
      repoDetectedTags.innerHTML = '';
      const files = repo.detected_files || [];
      if (files.length === 0) {
        repoDetectedTags.innerHTML = '<span class="repo-tag">No manifests detected</span>';
      } else {
        files.forEach((f) => {
          const tag = document.createElement('span');
          tag.className = 'repo-tag';
          tag.textContent = f;
          repoDetectedTags.appendChild(tag);
        });
      }
    }
  }

  async function inspectRepository(path) {
    if (!path || !path.trim()) {
      setRepoFeedback(false, 'Please enter a valid local repository path.');
      if (btnRunAnalysis) btnRunAnalysis.disabled = true;
      return;
    }

    setRepoFeedback(null, 'Inspecting repository Git metadata...');
    if (btnInspectRepo) {
      btnInspectRepo.disabled = true;
      btnInspectRepo.setAttribute('aria-busy', 'true');
    }
    try {
      const { ok, data } = await validateRepositoryPath(path.trim());
      if (ok && data.is_valid && data.repo) {
        renderRepoMetadata(data.repo);
        setRepoFeedback(true, `Valid Git Repository: ${data.repo.name}`);
        if (btnRunAnalysis) btnRunAnalysis.disabled = false;
      } else {
        const err = data.error || 'Path is not a valid Git repository.';
        setRepoFeedback(false, err);
        if (btnRunAnalysis) btnRunAnalysis.disabled = true;
        showToast(err, 'warning');
      }
    } catch (e) {
      const msg = `Network error validating repository: ${e.message}`;
      setRepoFeedback(false, msg);
      if (btnRunAnalysis) btnRunAnalysis.disabled = true;
      showToast(msg, 'error');
    } finally {
      if (btnInspectRepo) {
        btnInspectRepo.disabled = false;
        btnInspectRepo.removeAttribute('aria-busy');
      }
    }
  }

  async function loadCurrentRepository() {
    try {
      const { ok, data } = await fetchCurrentRepository();
      if (ok && data.is_valid && data.repo) {
        if (inputRepoPath) inputRepoPath.value = data.repo.path;
        renderRepoMetadata(data.repo);
        setRepoFeedback(true, `Active Workspace: ${data.repo.name}`);
        if (btnRunAnalysis) btnRunAnalysis.disabled = false;
      } else {
        setRepoFeedback(false, `Could not inspect default repository: ${data.error || 'Unknown'}`);
      }
    } catch (e) {
      console.error('Failed to load current repository:', e);
    }
  }

  function setBusy(busy) {
    appState.isRunning = busy;
    if (btnRunAnalysis) {
      btnRunAnalysis.disabled = busy;
      btnRunAnalysis.setAttribute('aria-busy', String(busy));
      const textEl = btnRunAnalysis.querySelector('.btn-text');
      if (textEl) textEl.textContent = busy ? 'Running Analysis...' : 'Run Analysis & Repair';
    }
    if (btnInspectRepo) btnInspectRepo.disabled = busy;
    if (inputRepoPath) inputRepoPath.disabled = busy;
    if (onExecutionStateChange) onExecutionStateChange(busy);
  }

  async function executeRepoRun() {
    if (appState.isRunning) return;

    const targetPath = inputRepoPath ? inputRepoPath.value.trim() : '';
    if (!targetPath) {
      setRepoFeedback(false, 'Specify a repository path before running analysis.');
      showToast('Specify a repository path before running analysis.', 'warning');
      return;
    }

    if (onResetReportCard) onResetReportCard();
    if (onUpdateStepper) onUpdateStepper(['active', 'idle', 'idle', 'idle', 'idle']);

    if (runStatusDot) runStatusDot.className = 'run-status-indicator running';
    if (runStatusTitle) runStatusTitle.textContent = 'Running Analysis in Disposable Workspace...';
    if (runStatusSubtitle) {
      runStatusSubtitle.textContent = 'Provisioned ephemeral copy (Zero Host Mutation). Running tests and triage...';
    }
    if (tagRunId) tagRunId.textContent = 'ID: Initializing...';
    if (tagRunMode) tagRunMode.textContent = `Mode: ${appState.providerMode.toUpperCase()}`;
    if (tagRunAttempts) tagRunAttempts.textContent = 'Attempts: Running...';
    if (tagRunTime) tagRunTime.textContent = 'Duration: ...';
    setBusy(true);

    if (terminalLogs) {
      terminalLogs.textContent =
        'Provisioning ephemeral disposable workspace...\nExecuting test discovery and autonomous self-healing loop...';
    }

    const chkEnablePr = document.getElementById('chk-enable-pr');
    const inputGithubToken = document.getElementById('input-github-token');
    const enablePublishing = chkEnablePr ? chkEnablePr.checked : false;
    const githubToken =
      inputGithubToken && inputGithubToken.value.trim() ? inputGithubToken.value.trim() : undefined;

    try {
      const result = await runRepositoryAnalysis({
        repoPath: targetPath,
        providerMode: appState.providerMode,
        enablePublishing,
        githubToken,
      });

      if (!result.ok) {
        const errMsg = result.error?.error || 'Server error';
        if (terminalLogs) terminalLogs.textContent = `Error executing repository analysis: ${errMsg}`;
        if (onUpdateStepper) onUpdateStepper(['failed', 'idle', 'idle', 'idle', 'idle']);
        if (runStatusDot) runStatusDot.className = 'run-status-indicator failed';
        if (runStatusTitle) runStatusTitle.textContent = `Analysis Run Failed (HTTP ${result.status})`;
        if (runStatusSubtitle) runStatusSubtitle.textContent = errMsg;
        if (tagRunId) tagRunId.textContent = 'ID: Failed';
        if (tagRunAttempts) tagRunAttempts.textContent = 'Attempts: Failed';
        if (tagRunTime) tagRunTime.textContent = 'Duration: Stopped';
        showToast(errMsg, 'error');
        return;
      }

      const data = result.data;
      if (onRenderRunResult) onRenderRunResult(data);

      const rec = data.run_record || {};
      const finalStatus = data.final_status || (data.is_healthy ? 'healthy' : 'unresolved');
      const statusClassMap = {
        repaired: 'repaired',
        'partially repaired': 'partially-repaired',
        healthy: 'healthy',
        blocked: 'blocked',
        unresolved: 'unresolved',
      };
      if (runStatusDot) {
        runStatusDot.className = `run-status-indicator ${statusClassMap[finalStatus] || 'failed'}`;
      }
      if (runStatusTitle) {
        const titleMap = {
          repaired: 'Status: Fully Repaired (Autonomous Loop)',
          'partially repaired': 'Status: Partially Repaired',
          healthy: 'Status: Pipeline Healthy',
          blocked: 'Status: Execution Blocked',
          unresolved: 'Status: Unresolved Failure',
        };
        runStatusTitle.textContent = titleMap[finalStatus] || `Status: ${finalStatus.toUpperCase()}`;
      }
      if (runStatusSubtitle) {
        runStatusSubtitle.textContent =
          data.stop_reason ||
          (data.is_healthy
            ? 'Silent Healthy Bypass: 0 tokens spent. Zero PR comments posted.'
            : `Triaged ${data.classification?.detected?.length || 0} failure stage(s). Autonomous repair loop complete.`);
      }
      if (tagRunId) tagRunId.textContent = `ID: ${rec.run_id || data.run_id}`;
      if (tagRunMode) tagRunMode.textContent = `Mode: ${(rec.mode || appState.providerMode).toUpperCase()}`;
      if (tagRunAttempts) {
        const used = data.retry_count || (data.attempts ? data.attempts.length : 0);
        const maxAtt = data.max_attempts || 3;
        tagRunAttempts.textContent = `Attempts: ${used}/${maxAtt}`;
      }
      if (tagRunTime) tagRunTime.textContent = `Duration: ${data.elapsed_seconds || 0}s`;

      if (onHistoryReload) await onHistoryReload();
    } catch (e) {
      const { category, detailMsg } = classifyClientError(e);
      if (terminalLogs) terminalLogs.textContent = `[${category}] ${detailMsg}\n${e.stack || ''}`;
      if (onUpdateStepper) onUpdateStepper(['failed', 'idle', 'idle', 'idle', 'idle']);
      if (runStatusDot) runStatusDot.className = 'run-status-indicator failed';
      if (runStatusTitle) runStatusTitle.textContent = category;
      if (runStatusSubtitle) runStatusSubtitle.textContent = detailMsg;
      if (tagRunId) tagRunId.textContent = 'ID: Aborted';
      if (tagRunAttempts) tagRunAttempts.textContent = 'Attempts: Aborted';
      if (tagRunTime) tagRunTime.textContent = 'Duration: Stopped';
      showToast(`${category}: ${detailMsg}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  if (btnInspectRepo && inputRepoPath) {
    btnInspectRepo.addEventListener('click', () => inspectRepository(inputRepoPath.value));
    inputRepoPath.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        inspectRepository(inputRepoPath.value);
      }
    });
  }

  if (btnRunAnalysis) {
    btnRunAnalysis.addEventListener('click', executeRepoRun);
  }

  return { loadCurrentRepository, inspectRepository, executeRepoRun };
}
