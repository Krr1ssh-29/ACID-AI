/**
 * ACID AI — Workspace Mode Tabs Component
 * Switches between Repository-First Analysis and Demonstration Scenarios
 * with WAI-ARIA tablist keyboard navigation (ArrowLeft/ArrowRight/Home/End).
 */

import { appState } from '../state.js';

export function initModeTabs() {
  const tabRepoMode = document.getElementById('tab-repo-mode');
  const tabDemoMode = document.getElementById('tab-demo-mode');
  const panelRepoFirst = document.getElementById('panel-repo-first');
  const panelDemoMode = document.getElementById('panel-demo-mode');
  const tabs = [tabRepoMode, tabDemoMode].filter(Boolean);

  function activateTab(mode, focusTarget = false) {
    const isRepo = mode === 'repo';
    appState.activeTab = isRepo ? 'repo' : 'demo';

    if (tabRepoMode) {
      tabRepoMode.classList.toggle('active', isRepo);
      tabRepoMode.setAttribute('aria-selected', String(isRepo));
      tabRepoMode.setAttribute('tabindex', isRepo ? '0' : '-1');
      if (focusTarget && isRepo) tabRepoMode.focus();
    }
    if (tabDemoMode) {
      tabDemoMode.classList.toggle('active', !isRepo);
      tabDemoMode.setAttribute('aria-selected', String(!isRepo));
      tabDemoMode.setAttribute('tabindex', !isRepo ? '0' : '-1');
      if (focusTarget && !isRepo) tabDemoMode.focus();
    }

    if (panelRepoFirst) {
      panelRepoFirst.classList.toggle('hidden', !isRepo);
      panelRepoFirst.hidden = !isRepo;
    }
    if (panelDemoMode) {
      panelDemoMode.classList.toggle('hidden', isRepo);
      panelDemoMode.hidden = isRepo;
    }
  }

  if (tabRepoMode && tabDemoMode) {
    tabRepoMode.addEventListener('click', () => activateTab('repo'));
    tabDemoMode.addEventListener('click', () => activateTab('demo'));

    tabs.forEach((tab, idx) => {
      tab.addEventListener('keydown', (e) => {
        let nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabs.length - 1;

        if (nextIdx !== null) {
          e.preventDefault();
          activateTab(nextIdx === 0 ? 'repo' : 'demo', true);
        }
      });
    });
  }

  return { activateTab };
}
