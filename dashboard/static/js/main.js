/**
 * ACID AI — Application Entry Point (ES Module)
 */

import { hydrateIcons } from './icons.js';
import { initHeader } from './components/header.js';
import { initModeTabs } from './components/modeTabs.js';
import { initEngineSelector } from './components/engineSelector.js';
import { initRepoConsole } from './components/repoConsole.js';
import { initScenarioNav } from './components/scenarioNav.js';
import { initWorkspaceBridge } from './workspaceBridge.js';

document.addEventListener('DOMContentLoaded', () => {
  hydrateIcons();

  const workspace = initWorkspaceBridge();
  const engineSelector = initEngineSelector();
  initModeTabs();

  function handleExecutionStateChange(isBusy) {
    document
      .querySelectorAll('.toggle-btn, #tab-repo-mode, #tab-demo-mode, #btn-reset')
      .forEach((el) => {
        el.disabled = isBusy;
      });
  }

  const header = initHeader({
    onHistoryReload: workspace.loadHistory,
    onEngineStatusSync: engineSelector.updateStatusHints,
  });

  const repoConsole = initRepoConsole({
    onResetReportCard: workspace.resetReportCardState,
    onUpdateStepper: workspace.updateStepper,
    onRenderRunResult: workspace.renderRunResult,
    onHistoryReload: workspace.loadHistory,
    onExecutionStateChange: handleExecutionStateChange,
  });

  const scenarioNav = initScenarioNav({
    onResetReportCard: workspace.resetReportCardState,
    onUpdateStepper: workspace.updateStepper,
    onRenderRunResult: workspace.renderRunResult,
    onHistoryReload: workspace.loadHistory,
    onExecutionStateChange: handleExecutionStateChange,
  });

  header.loadSystemStatus();
  repoConsole.loadCurrentRepository();
  scenarioNav.loadScenarios();
  workspace.loadHistory();
});
