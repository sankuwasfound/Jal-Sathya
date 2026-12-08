(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const appShell = document.querySelector('.app-shell');
  const progress = document.createElement('div');
  progress.className = 'v13-progress';
  progress.setAttribute('aria-hidden', 'true');
  if (appShell) appShell.prepend(progress);

  const updateProgress = () => {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progressValue = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
    progress.style.width = `${Math.max(0, Math.min(100, progressValue))}%`;
  };
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });
  updateProgress();

  const animateView = (view) => {
    if (!view || reducedMotion) return;
    const targets = [...view.querySelectorAll(
      '.filterbar, .intel-intro, .billing-intro, .security-hero, .kpi-card, .panel'
    )];
    targets.forEach((element, index) => {
      element.style.setProperty('--v13-order', Math.min(index, 12));
    });
    view.classList.remove('v13-animate');
    requestAnimationFrame(() => view.classList.add('v13-animate'));
  };

  const views = [...document.querySelectorAll('.view')];
  const observeViewChanges = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type !== 'attributes') continue;
      const view = record.target;
      if (view.classList.contains('active')) animateView(view);
    }
  });
  views.forEach((view) => observeViewChanges.observe(view, {
    attributes: true,
    attributeFilter: ['class']
  }));

  if (appShell) {
    const shellObserver = new MutationObserver(() => {
      if (!appShell.classList.contains('hidden')) {
        const activeView = document.querySelector('.view.active');
        animateView(activeView);
        updateProgress();
      }
    });
    shellObserver.observe(appShell, { attributes: true, attributeFilter: ['class'] });
  }

  if (finePointer && !reducedMotion) {
    const networkArt = document.querySelector('.login-network-art');
    if (networkArt) {
      window.addEventListener('pointermove', (event) => {
        const x = (event.clientX / window.innerWidth - 0.5) * 10;
        const y = (event.clientY / window.innerHeight - 0.5) * 10;
        networkArt.style.setProperty('--v13-parallax-x', `${x}px`);
        networkArt.style.setProperty('--v13-parallax-y', `${y}px`);
      }, { passive: true });
    }

    document.querySelectorAll('.panel').forEach((panel) => {
      panel.classList.add('v13-glow');
      panel.addEventListener('pointermove', (event) => {
        const rect = panel.getBoundingClientRect();
        panel.style.setProperty('--v13-glow-x', `${event.clientX - rect.left}px`);
        panel.style.setProperty('--v13-glow-y', `${event.clientY - rect.top}px`);
      }, { passive: true });
      panel.addEventListener('pointerleave', () => {
        panel.style.removeProperty('--v13-glow-x');
        panel.style.removeProperty('--v13-glow-y');
      }, { passive: true });
    });
  }
})();
