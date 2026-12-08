(() => {
  'use strict';

  const sidebar = document.querySelector('.sidebar');
  const nav = document.getElementById('workspace-nav-inner');
  const labels = {
    telemetry: 'Overview',
    intelligence: 'Leak intelligence',
    security: 'Security',
    billing: 'Billing & NRW',
    system: 'System'
  };

  if (sidebar && nav) {
    sidebar.querySelectorAll('.nav-item').forEach((button) => {
      const label = button.querySelector('span:not(.nav-icon):not(.nav-count)');
      if (label && labels[button.dataset.view]) label.textContent = labels[button.dataset.view];
      button.querySelector('.nav-icon')?.remove();
      nav.appendChild(button);
    });
    sidebar.remove();
  }

  const title = document.getElementById('page-title');
  const context = document.getElementById('nav-current-context');
  const views = document.querySelectorAll('.nav-item');
  const syncContext = () => {
    const active = document.querySelector('.nav-item.active');
    if (context && active) context.textContent = labels[active.dataset.view] || 'Workspace';
  };
  views.forEach((button) => button.addEventListener('click', syncContext));
  if (title && 'MutationObserver' in window) {
    new MutationObserver(syncContext).observe(title, { childList: true, characterData: true, subtree: true });
  }
  syncContext();

  const chartGrid = document.querySelector('#view-telemetry .chart-grid');
  if (chartGrid && !document.querySelector('.telemetry-editorial')) {
    chartGrid.insertAdjacentHTML('beforebegin', `
      <div class="telemetry-editorial editorial-heading">
        <div><span>READ THE NETWORK</span><h2>Follow every litre.</h2></div>
        <p>Flow and consumption, side by side. Select a meter on the map or in the registry to inspect its reading history.</p>
      </div>
    `);
  }

  const table = document.querySelector('#view-telemetry .table-panel');
  if (table && !document.querySelector('.registry-editorial')) {
    table.insertAdjacentHTML('beforebegin', `
      <div class="registry-editorial editorial-heading compact">
        <div><span>FIELD RECORDS</span><h2>Meter registry.</h2></div>
        <p>Every device, reading and verification status in the current filter.</p>
      </div>
    `);
  }

  const appShell = document.getElementById('app-shell');
  if (appShell) appShell.dataset.design = 'v15';
})();
