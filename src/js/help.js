/**
 * Help modal: open/close, FAQ accordion toggling, and live keyword search filtering.
 */

import { pushPanelState } from './mobile.js';

export function showHelp() {
  document.getElementById('userDropdownMenu')?.classList.remove('open');
  document.getElementById('helpOverlay')?.classList.add('open');
  document.getElementById('helpSearch')?.focus();
  pushPanelState('help');
}

export function closeHelp() {
  document.getElementById('helpOverlay')?.classList.remove('open');
  const search = document.getElementById('helpSearch');
  if (search) search.value = '';
  filterHelp('');
}

export function handleHelpOverlayClick(e) {
  if (e.target === document.getElementById('helpOverlay')) closeHelp();
}

export function toggleHelpItem(btn) {
  const item = btn.closest('.help-item');
  if (!item) return;
  const isOpen = item.classList.contains('open');
  document.querySelectorAll('.help-item.open').forEach(el => el.classList.remove('open'));
  if (!isOpen) item.classList.add('open');
}

export function filterHelp(query) {
  const q = query.toLowerCase().trim();
  const items = document.querySelectorAll('.help-item');
  const sectionTitles = document.querySelectorAll('.help-section-title');
  let totalVisible = 0;

  items.forEach(item => {
    const text = (
      item.querySelector('.help-q').textContent +
      ' ' +
      item.dataset.tags +
      ' ' +
      item.querySelector('.help-a').textContent
    ).toLowerCase();
    const match = !q || text.includes(q);
    item.classList.toggle('hidden', !match);
    if (match) totalVisible++;
  });

  sectionTitles.forEach(title => {
    let next = title.nextElementSibling;
    let hasVisible = false;
    while (next && !next.classList.contains('help-section-title')) {
      if (next.classList.contains('help-item') && !next.classList.contains('hidden')) {
        hasVisible = true;
        break;
      }
      next = next.nextElementSibling;
    }
    title.style.display = hasVisible ? '' : 'none';
  });

  const visible = document.querySelectorAll('.help-item:not(.hidden)');
  if (visible.length === 1) visible[0].classList.add('open');
  else if (q === '') document.querySelectorAll('.help-item.open').forEach(el => el.classList.remove('open'));

  const emptyEl = document.getElementById('helpEmpty');
  if (emptyEl) emptyEl.style.display = totalVisible === 0 ? 'block' : 'none';
}
