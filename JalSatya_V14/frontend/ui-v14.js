
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const appShell = document.getElementById('app-shell');
  const sidebar = document.querySelector('.sidebar');
  const navInner = document.getElementById('workspace-nav-inner');

  // Re-home the existing navigation buttons into the new horizontal workspace bar.
  // The original buttons and their event handlers are preserved.
  if (sidebar && navInner) {
    [...sidebar.querySelectorAll('.nav-item')].forEach((button) => {
      const title = button.querySelector('span:not(.nav-icon):not(.nav-count)');
      const shortLabels = {
        telemetry: 'Overview',
        intelligence: 'Intelligence',
        security: 'Security',
        billing: 'Billing & NRW',
        system: 'System'
      };
      if (title && shortLabels[button.dataset.view]) title.textContent = shortLabels[button.dataset.view];
      navInner.appendChild(button);
    });
    sidebar.remove();
  }

  // Subtle workspace finish: one grain overlay and one scroll progress rail.
  if (!document.querySelector('.v14-grain')) {
    const grain = document.createElement('div');
    grain.className = 'v14-grain';
    grain.setAttribute('aria-hidden', 'true');
    document.body.appendChild(grain);
  }
  if (!document.querySelector('.v14-scroll-progress')) {
    const progress = document.createElement('div');
    progress.className = 'v14-scroll-progress';
    progress.setAttribute('aria-hidden', 'true');
    document.body.appendChild(progress);
    const updateProgress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = `${max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0}%`;
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
  }

  const context = document.getElementById('nav-current-context');
  const labels = {
    telemetry: 'OVERVIEW',
    intelligence: 'INTELLIGENCE',
    security: 'SECURITY',
    billing: 'BILLING',
    system: 'SYSTEM'
  };
  document.querySelectorAll('.nav-item').forEach((button) => {
    button.addEventListener('click', () => {
      if (context) context.textContent = labels[button.dataset.view] || 'WORKSPACE';
    });
  });

  // The hero hydraulic illustration gets only a small parallax response.
  const networkArt = document.querySelector('.login-network-art');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (networkArt && finePointer && !reduceMotion) {
    window.addEventListener('pointermove', (event) => {
      const x = (event.clientX / window.innerWidth - .5) * 8;
      const y = (event.clientY / window.innerHeight - .5) * 8;
      networkArt.style.setProperty('--v14-parallax-x', `${x}px`);
      networkArt.style.setProperty('--v14-parallax-y', `${y}px`);
    }, { passive: true });
  }

  // Add keyboard-friendly focus and micro-interaction to cards, without changing their data.
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('.kpi-card, .panel').forEach((panel) => {
      panel.addEventListener('pointermove', (event) => {
        const r = panel.getBoundingClientRect();
        panel.style.setProperty('--v14-pointer-x', `${event.clientX - r.left}px`);
        panel.style.setProperty('--v14-pointer-y', `${event.clientY - r.top}px`);
      }, { passive: true });
      panel.addEventListener('pointerleave', () => {
        panel.style.removeProperty('--v14-pointer-x');
        panel.style.removeProperty('--v14-pointer-y');
      }, { passive: true });
    });
  }

  // Update nav context from the dynamic page title too (for voice navigation).
  const pageTitle = document.getElementById('page-title');
  if (pageTitle && context && 'MutationObserver' in window) {
    const observer = new MutationObserver(() => {
      const active = document.querySelector('.nav-item.active');
      if (active) context.textContent = labels[active.dataset.view] || 'WORKSPACE';
    });
    observer.observe(pageTitle, { childList: true, characterData: true, subtree: true });
  }
})();
