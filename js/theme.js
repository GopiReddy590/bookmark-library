// Runs before styles are painted, preventing a flash of the wrong theme.
(() => {
  const preference = matchMedia('(prefers-color-scheme: dark)');
  let saved;
  try { saved = localStorage.getItem('library-theme'); } catch { /* Private storage can be unavailable. */ }
  let chosen = saved === 'light' || saved === 'dark';
  function apply(theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#11141f' : '#f5f5fc');
    updateButtons();
  }
  function updateButtons() {
    const dark = document.documentElement.dataset.theme === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      button.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      button.setAttribute('title', dark ? 'Switch to light mode' : 'Switch to dark mode');
      button.setAttribute('aria-pressed', String(dark));
    });
  }
  apply(chosen ? saved : preference.matches ? 'dark' : 'light');
  preference.addEventListener('change', event => { if (!chosen) apply(event.matches ? 'dark' : 'light'); });
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-theme-toggle]')) return;
    const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    chosen = true;
    try { localStorage.setItem('library-theme', theme); } catch { /* Keep working for this page. */ }
    apply(theme);
  });
  document.addEventListener('DOMContentLoaded', () => {
    updateButtons();
    new MutationObserver(updateButtons).observe(document.body, {childList:true, subtree:true});
  });
})();
