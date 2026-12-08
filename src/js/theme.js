/**
 * Color mode (dark / light) and provider accent theme management.
 */

import { THEMES, state } from './state.js';

export function applyProviderTheme(provider) {
  const t = THEMES[provider] || THEMES.claude;
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  const r = document.documentElement.style;
  r.setProperty('--t-color', t.color);
  r.setProperty('--t-light', isLight ? t.lightModeBg : t.light);
  r.setProperty('--t-btn-bg', t.btnBg);
  r.setProperty('--t-btn-sh', t.btnSh);
  r.setProperty('--t-bg-ray1', t.ray1);
  r.setProperty('--t-bg-ray2', t.ray2);
}

function updateThemeUI(theme) {
  const isLight = theme === 'light';
  const track = document.getElementById('themeTrack');
  const icon = document.getElementById('themeIcon');
  const label = document.getElementById('themeLabel');
  if (track) track.classList.toggle('on', isLight);
  if (icon) icon.className = isLight ? 'bi bi-moon-fill' : 'bi bi-sun';
  if (label) label.textContent = isLight ? 'Dark Mode' : 'Light Mode';
}

export function toggleColorTheme() {
  const html = document.documentElement;
  const isLight = html.getAttribute('data-theme') === 'light';
  const next = isLight ? 'dark' : 'light';
  html.setAttribute('data-theme', next);
  localStorage.setItem('cf_theme', next);
  updateThemeUI(next);
  applyProviderTheme(state.activeProvider);
}

export function initColorTheme() {
  const saved = localStorage.getItem('cf_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeUI(saved);
  applyProviderTheme(state.activeProvider);
}
