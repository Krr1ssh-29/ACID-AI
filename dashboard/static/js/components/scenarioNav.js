/**
 * ACID AI — Scenario Navigation Strip Component
 * Renders refined horizontal scenario selector and mobile dropdown with busy locking and status feedback.
 */

import { fetchScenarios, runScenario } from '../api.js';
import { renderIcon } from '../icons.js';
import { appState } from '../state.js';
import { classifyClientError, escapeHtml } from '../utils.js';
import { showToast } from './toast.js';

const SCENARIO_ICONS = {
  none: 'checkCircle',
  healthy: 'checkCircle',
  install: 'package',
  lint: 'code',
  test: 'alertTriangle',
  docker: 'box',
  live: 'play',
};

export function initScenarioNav({
  onResetReportCard,
  onUpdateStepper,
  onRenderRunResult,
  onHistoryReload,
  onExecutionStateChange,
}) {
  const scenariosContainer = document.getElementById('scenarios-container');
  const mobileSelect = document.getElementById('scenario-select-mobile');
  const demoRunStatusDot = document.getElementById('demo-run-status-dot');
  const demoRunStatusTitle = document.getElementById('demo-run-status-title');
  const demoRunStatusMeta = document.getElementById('demo-run-status-meta');

  function syncActiveUi(scenarioId) {
    appState.activeScenarioId = scenarioId;
    document.querySelectorAll('.scenario-btn').forEach((btn) => {
      const active = btn.id === `scenario-btn-${scenarioId}`;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (mobileSelect && mobileSelect.value !== scenarioId) {
      mobileSelect.value = scenarioId;
    }
  }

  function setBusy(busy) {
    appState.isRunning = busy;
    document.querySelectorAll('.scenario-btn').forEach((btn) => {
      btn.disabled = busy;
    });
    if (mobileSelect) mobileSelect.disabled = busy;
    if (onExecutionStateChange) onExecutionStateChange(busy);
  }

  async function executeRun(scenarioId) {
    if (appState.isRunning) return;

    const scenarioMeta = appState.scenarios.find((s) => s.id === scenarioId);
    const scenarioName = scenarioMeta?.name || scenarioId;

    if (onResetReportCard) onResetReportCard();
    if (onUpdateStepper) onUpdateStepper(['active', 'idle', 'idle', 'idle', 'idle']);
    setBusy(true);

    if (demoRunStatusDot) demoRunStatusDot.className = 'run-status-indicator running';
    if (demoRunStatusTitle) demoRunStatusTitle.textContent = `Running: ${scenarioName}...`;
    if (demoRunStatusMeta) {
      demoRunStatusMeta.textContent = `Engine: ${appState.providerMode.toUpperCase()} — collecting logs & classifying`;
    }

    const terminalLogs = document.getElementById('terminal-logs');
    if (terminalLogs) {
      terminalLogs.textContent = `Running '${scenarioName}'...\nLoading logs and executing triage pipeline...`;
    }

    try {
      const result = await runScenario({
        scenarioId,
        providerMode: appState.providerMode,
      });

      if (!result.ok) {
        const errMsg = result.error?.error || 'Server error';
        if (terminalLogs) terminalLogs.textContent = `Error executing scenario: ${errMsg}`;
        if (onUpdateStepper) onUpdateStepper(['failed', 'idle', 'idle', 'idle', 'idle']);
        if (demoRunStatusDot) demoRunStatusDot.className = 'run-status-indicator failed';
        if (demoRunStatusTitle) demoRunStatusTitle.textContent = `Scenario Failed (HTTP ${result.status})`;
        if (demoRunStatusMeta) demoRunStatusMeta.textContent = errMsg;
        showToast(errMsg, 'error');
        return;
      }

      const data = result.data;
      if (onRenderRunResult) onRenderRunResult(data);
      if (onHistoryReload) await onHistoryReload();

      const finalStatus = data.final_status || (data.is_healthy ? 'healthy' : 'unresolved');
      const statusClassMap = {
        repaired: 'repaired',
        'partially repaired': 'partially-repaired',
        healthy: 'healthy',
        blocked: 'blocked',
        unresolved: 'unresolved',
      };
      if (demoRunStatusDot) {
        demoRunStatusDot.className = `run-status-indicator ${statusClassMap[finalStatus] || 'failed'}`;
      }
      if (demoRunStatusTitle) {
        demoRunStatusTitle.textContent = `${scenarioName}: ${finalStatus.toUpperCase()}`;
      }
      if (demoRunStatusMeta) {
        demoRunStatusMeta.textContent = `ID: ${data.run_id} · Duration: ${data.elapsed_seconds || 0}s · ${data.truthfulness?.ai_provider || appState.providerMode}`;
      }
    } catch (e) {
      const { category, detailMsg } = classifyClientError(e);
      if (terminalLogs) terminalLogs.textContent = `[${category}] ${detailMsg}`;
      if (onUpdateStepper) onUpdateStepper(['failed', 'idle', 'idle', 'idle', 'idle']);
      if (demoRunStatusDot) demoRunStatusDot.className = 'run-status-indicator failed';
      if (demoRunStatusTitle) demoRunStatusTitle.textContent = category;
      if (demoRunStatusMeta) demoRunStatusMeta.textContent = detailMsg;
      showToast(`${category}: ${detailMsg}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function loadScenarios() {
    try {
      const data = await fetchScenarios();
      const scenarios = data.scenarios || [];
      appState.scenarios = scenarios;

      if (scenariosContainer) {
        scenariosContainer.innerHTML = '';
        scenarios.forEach((sc) => {
          const isActive = sc.id === appState.activeScenarioId;
          const iconName = SCENARIO_ICONS[sc.failure_type] || 'terminal';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `scenario-btn ${isActive ? 'active' : ''}`;
          btn.id = `scenario-btn-${sc.id}`;
          btn.setAttribute('aria-pressed', String(isActive));
          btn.title = sc.description || sc.name;
          btn.innerHTML = `
            <div class="scenario-btn-head">
              <span class="sc-icon ${escapeHtml(sc.failure_type || 'none')}" aria-hidden="true">
                ${renderIcon(iconName, { className: 'icon icon-sm' })}
              </span>
              <span class="sc-name">${escapeHtml(sc.name)}</span>
            </div>
            <span class="sc-desc">${escapeHtml(sc.description)}</span>
            <span class="sc-stage-meta">${escapeHtml(sc.stage || sc.badge || '')}</span>
          `;
          btn.addEventListener('click', () => {
            syncActiveUi(sc.id);
            executeRun(sc.id);
          });
          scenariosContainer.appendChild(btn);
        });
      }

      if (mobileSelect) {
        mobileSelect.innerHTML = '';
        scenarios.forEach((sc) => {
          const opt = document.createElement('option');
          opt.value = sc.id;
          opt.textContent = `${sc.name} (${sc.stage || sc.badge || sc.failure_type})`;
          if (sc.id === appState.activeScenarioId) opt.selected = true;
          mobileSelect.appendChild(opt);
        });
        mobileSelect.onchange = () => {
          const selectedId = mobileSelect.value;
          syncActiveUi(selectedId);
          executeRun(selectedId);
        };
      }
    } catch (e) {
      console.error('Failed to load scenarios:', e);
      showToast(`Failed to load scenarios: ${e.message}`, 'error');
    }
  }

  return { loadScenarios, executeRun };
}
