/**
 * ACID AI — AI Engine Mode Selector Component
 * Synchronizes Deterministic Mock, Live Gemini API, and Live Claude API across panels
 * with full WAI-ARIA radiogroup keyboard navigation.
 */

import { appState } from '../state.js';

export function initEngineSelector() {
  const btnToggleMock = document.getElementById('toggle-mock');
  const btnToggleGemini = document.getElementById('toggle-gemini');
  const btnToggleClaude = document.getElementById('toggle-claude');
  const btnToggleRepoMock = document.getElementById('toggle-repo-mock');
  const btnToggleRepoGemini = document.getElementById('toggle-repo-gemini');
  const btnToggleRepoClaude = document.getElementById('toggle-repo-claude');
  const engineStatusRepo = document.getElementById('engine-status-repo');
  const engineStatusDemo = document.getElementById('engine-status-demo');

  const demoGroup = [
    { btn: btnToggleMock, mode: 'mock' },
    { btn: btnToggleGemini, mode: 'gemini' },
    { btn: btnToggleClaude, mode: 'claude' },
  ];
  const repoGroup = [
    { btn: btnToggleRepoMock, mode: 'mock' },
    { btn: btnToggleRepoGemini, mode: 'gemini' },
    { btn: btnToggleRepoClaude, mode: 'claude' },
  ];

  function updateStatusHints() {
    const status = appState.systemStatus || {};
    const mode = appState.providerMode;
    let text = '';

    if (mode === 'mock') {
      text = 'Active: Deterministic Mock (Offline safe, 0 API spend)';
    } else if (mode === 'gemini') {
      text = status.has_gemini_key
        ? `Active: Live Gemini (${status.gemini_model || 'gemini-3.8-flash'}) — API key configured`
        : 'Selected: Live Gemini — GEMINI_API_KEY not configured (will block or fall back safely)';
    } else if (mode === 'claude') {
      text = status.has_anthropic_key
        ? 'Active: Live Claude — ANTHROPIC_API_KEY configured'
        : 'Selected: Live Claude — ANTHROPIC_API_KEY not configured';
    }

    if (engineStatusRepo) engineStatusRepo.textContent = text;
    if (engineStatusDemo) engineStatusDemo.textContent = text;
  }

  function setButtonState(btn, isActive) {
    if (!btn) return;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-checked', String(isActive));
    btn.setAttribute('tabindex', isActive ? '0' : '-1');
  }

  function setProviderMode(mode) {
    appState.providerMode = mode;
    const isMock = mode === 'mock';
    const isGemini = mode === 'gemini';
    const isClaude = mode === 'claude';

    setButtonState(btnToggleMock, isMock);
    setButtonState(btnToggleGemini, isGemini);
    setButtonState(btnToggleClaude, isClaude);
    setButtonState(btnToggleRepoMock, isMock);
    setButtonState(btnToggleRepoGemini, isGemini);
    setButtonState(btnToggleRepoClaude, isClaude);

    updateStatusHints();
  }

  function wireRadioGroup(group) {
    const activeEntries = group.filter((item) => item.btn);
    activeEntries.forEach((item, idx) => {
      item.btn.addEventListener('click', () => setProviderMode(item.mode));
      item.btn.addEventListener('keydown', (e) => {
        let nextIdx = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          nextIdx = (idx + 1) % activeEntries.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          nextIdx = (idx - 1 + activeEntries.length) % activeEntries.length;
        } else if (e.key === 'Home') {
          nextIdx = 0;
        } else if (e.key === 'End') {
          nextIdx = activeEntries.length - 1;
        }

        if (nextIdx !== null) {
          e.preventDefault();
          const target = activeEntries[nextIdx];
          setProviderMode(target.mode);
          target.btn.focus();
        }
      });
    });
  }

  wireRadioGroup(demoGroup);
  wireRadioGroup(repoGroup);
  setProviderMode(appState.providerMode);

  return { setProviderMode, updateStatusHints };
}
