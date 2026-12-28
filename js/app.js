/**
 * Controlador principal de IO2 Solver Pro (PWA):
 * - Navegación entre las 5 unidades
 * - Persistencia automática en localStorage
 * - Guardar / Abrir proyectos completos (.json)
 * - Exportar hoja actual a Excel (.xls)
 * - Registro de Service Worker e instalación PWA
 */
(function (global) {
  const STORAGE_KEY = 'io2_solver_pro_state_v1';
  const MODULES = {
    u1: () => global.IO2Unit1,
    u2: () => global.IO2Unit2,
    u3: () => global.IO2Unit3,
    u4: () => global.IO2Unit4,
    u5: () => global.IO2Unit5
  };

  let activeUnit = 'u1';
  let deferredInstallPrompt = null;

  function showToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.add('hidden'), 2800);
  }

  function saveToStorage() {
    try {
      const payload = {
        activeUnit,
        u1: global.IO2Unit1.getState(),
        u2: global.IO2Unit2.getState(),
        u3: global.IO2Unit3.getState(),
        u4: global.IO2Unit4.getState(),
        u5: global.IO2Unit5.getState()
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.u1) global.IO2Unit1.setState(data.u1);
      if (data.u2) global.IO2Unit2.setState(data.u2);
      if (data.u3) global.IO2Unit3.setState(data.u3);
      if (data.u4) global.IO2Unit4.setState(data.u4);
      if (data.u5) global.IO2Unit5.setState(data.u5);
      if (data.activeUnit && MODULES[data.activeUnit]) activeUnit = data.activeUnit;
    } catch (_) {}
  }

  function switchUnit(unitKey) {
    activeUnit = unitKey;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.unit === unitKey);
    });
    const workspace = document.getElementById('workspace');
    const mod = MODULES[unitKey]();
    mod.render(workspace);
    saveToStorage();
  }

  function init() {
    loadFromStorage();

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchUnit(btn.dataset.unit));
    });

    document.getElementById('btn-export-excel').addEventListener('click', () => {
      const mod = MODULES[activeUnit]();
      const sections = mod.getExportSections();
      IO2Grid.exportSectionsToExcel(`IO2_${activeUnit.toUpperCase()}_Modelo`, sections);
      showToast('Archivo compatible con Excel descargado.');
    });

    document.getElementById('btn-save-project').addEventListener('click', () => {
      const payload = {
        version: '1.0',
        app: 'IO2 Solver Pro',
        savedAt: new Date().toISOString(),
        activeUnit,
        u1: global.IO2Unit1.getState(),
        u2: global.IO2Unit2.getState(),
        u3: global.IO2Unit3.getState(),
        u4: global.IO2Unit4.getState(),
        u5: global.IO2Unit5.getState()
      };
      IO2Grid.downloadFile('proyecto_io2_solver.json', JSON.stringify(payload, null, 2), 'application/json');
      showToast('Proyecto guardado en .json');
    });

    document.getElementById('input-load-project').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target.result);
          if (data.u1) global.IO2Unit1.setState(data.u1);
          if (data.u2) global.IO2Unit2.setState(data.u2);
          if (data.u3) global.IO2Unit3.setState(data.u3);
          if (data.u4) global.IO2Unit4.setState(data.u4);
          if (data.u5) global.IO2Unit5.setState(data.u5);
          switchUnit(data.activeUnit && MODULES[data.activeUnit] ? data.activeUnit : activeUnit);
          showToast('Proyecto cargado correctamente.');
        } catch (err) {
          showToast('Archivo .json inválido.');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Registro PWA
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      const btn = document.getElementById('btn-install-pwa');
      if (btn) btn.classList.remove('hidden');
    });

    const installBtn = document.getElementById('btn-install-pwa');
    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installBtn.classList.add('hidden');
      });
    }

    switchUnit(activeUnit);
  }

  global.IO2App = { saveToStorage, showToast };
  document.addEventListener('DOMContentLoaded', init);
})(window);
