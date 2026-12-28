/**
 * Módulo Unidad 5: Líneas de Espera
 * - 5.3 M/M/1, 5.4 M/M/1/K y Población Finita, 5.5 M/M/s
 * - Toggle limpio de análisis económico de servidores
 * - Calculadora de probabilidades P(n), P(n > k) y P(W > t), P(Wq > t)
 */
(function (global) {
  function defaultState() {
    return {
      model: 'mms',
      lam: 28,
      mu: 10,
      s: 4,
      K: 6,
      N: 8,
      useEcon: true,
      cs: 120,
      cw: 85,
      waitBase: 'L',
      sMax: 8,
      queryK: 3,
      queryTMin: 5,
      lastCostTable: null
    };
  }

  let state = defaultState();

  function render(rootEl) {
    rootEl.innerHTML = `
      <div class="subtabs">
        <button class="subtab-btn ${state.model === 'mm1' ? 'active' : ''}" data-m="mm1">5.3 M/M/1 (1 Servidor)</button>
        <button class="subtab-btn ${state.model === 'mm1k' ? 'active' : ''}" data-m="mm1k">5.4a M/M/1/K (Cola Finita)</button>
        <button class="subtab-btn ${state.model === 'finite' ? 'active' : ''}" data-m="finite">5.4b Población Finita</button>
        <button class="subtab-btn ${state.model === 'mms' ? 'active' : ''}" data-m="mms">5.5 M/M/s y Costos</button>
      </div>

      <div class="unit-layout">
        <div class="left-col">
          <div class="card solver-panel">
            <div class="card-header">
              <div>
                <h2 class="card-title">Unidad 5 · Parámetros del Sistema de Colas</h2>
                <p class="card-subtitle">Ingresa λ y μ en la misma unidad de tiempo (por ejemplo, clientes/hora).</p>
              </div>
            </div>

            <div class="field-row">
              <div class="field-group">
                <label class="field-label" for="u5-lam">${state.model === 'finite' ? 'λ por cliente/máquina (por hora)' : 'Tasa de llegada λ (clientes/hora)'}</label>
                <input type="number" step="any" min="0.001" id="u5-lam" value="${state.lam}" />
              </div>
              <div class="field-group">
                <label class="field-label" for="u5-mu">Tasa de servicio μ por servidor (clientes/hora)</label>
                <input type="number" step="any" min="0.001" id="u5-mu" value="${state.mu}" />
              </div>
              ${state.model === 'mms' || state.model === 'finite' ? `
                <div class="field-group">
                  <label class="field-label" for="u5-s">Servidores (s)</label>
                  <input type="number" min="1" max="100" id="u5-s" value="${state.s}" />
                </div>
              ` : ''}
              ${state.model === 'mm1k' ? `
                <div class="field-group">
                  <label class="field-label" for="u5-K">Capacidad máx. sistema (K)</label>
                  <input type="number" min="1" max="500" id="u5-K" value="${state.K}" />
                </div>
              ` : ''}
              ${state.model === 'finite' ? `
                <div class="field-group">
                  <label class="field-label" for="u5-N">Tamaño de población (N)</label>
                  <input type="number" min="1" max="200" id="u5-N" value="${state.N}" />
                </div>
              ` : ''}
            </div>

            <div style="border-top:1px solid #e5e7eb;padding-top:10px;margin-top:4px;">
              <strong style="font-size:0.82rem;">Consultas de Probabilidad (Exámenes y Campo)</strong>
              <div class="field-row" style="margin-top:6px;">
                <div class="field-group">
                  <label class="field-label" for="u5-qk">¿Prob. de más de k clientes en sistema? (k =)</label>
                  <input type="number" min="0" max="50" id="u5-qk" value="${state.queryK}" />
                </div>
                ${state.model === 'mm1' || state.model === 'mms' ? `
                  <div class="field-group">
                    <label class="field-label" for="u5-qt">¿Prob. de esperar más de t minutos? (t =)</label>
                    <input type="number" min="0" step="0.5" id="u5-qt" value="${state.queryTMin}" />
                  </div>
                ` : ''}
              </div>
            </div>

            ${state.model === 'mms' ? `
              <div style="border-top:1px solid #e5e7eb;padding-top:10px;margin-top:4px;">
                <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;font-weight:700;cursor:pointer;">
                  <input type="checkbox" id="u5-use-econ" ${state.useEcon ? 'checked' : ''} style="width:auto;" />
                  Incluir análisis económico de costos (optimizar número de servidores s*)
                </label>
                <div id="u5-econ-fields" class="${state.useEcon ? '' : 'hidden'}" style="margin-top:8px;">
                  <div class="field-row">
                    <div class="field-group">
                      <label class="field-label" for="u5-cs">Costo por servidor ($/h)</label>
                      <input type="number" step="any" id="u5-cs" value="${state.cs}" />
                    </div>
                    <div class="field-group">
                      <label class="field-label" for="u5-cw">Costo espera cliente ($/h)</label>
                      <input type="number" step="any" id="u5-cw" value="${state.cw}" />
                    </div>
                    <div class="field-group">
                      <label class="field-label" for="u5-wbase">Base de espera</label>
                      <select id="u5-wbase">
                        <option value="L">En sistema (L)</option>
                        <option value="Lq">Solo en cola (Lq)</option>
                      </select>
                    </div>
                    <div class="field-group">
                      <label class="field-label" for="u5-smax">Evaluar hasta s =</label>
                      <input type="number" min="2" max="50" id="u5-smax" value="${state.sMax}" />
                    </div>
                  </div>
                </div>
              </div>
            ` : ''}

            <button class="btn btn-primary btn-solve-big" id="u5-solve">▶ Calcular Líneas de Espera</button>
          </div>

          <div class="card ${state.model === 'mms' && state.useEcon ? '' : 'hidden'}" id="u5-chart-card">
            <div class="card-header"><h2 class="card-title">Curva de Optimización Económica de Servidores</h2></div>
            <div id="u5-chart-stage"></div>
          </div>
        </div>

        <div class="right-col">
          <div class="card">
            <div class="card-header"><h2 class="card-title">Métricas de Desempeño y Probabilidades</h2></div>
            <div id="u5-results-body"></div>
          </div>
        </div>
      </div>
    `;

    rootEl.querySelectorAll('.subtab-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.model = b.dataset.m;
        if (state.model === 'mm1' && state.lam >= state.mu) {
          state.lam = 12; state.mu = 15;
        } else if (state.model === 'finite' && state.lam >= state.mu) {
          state.lam = 0.5; state.mu = 2.0; state.s = 1; state.N = 6;
        } else if (state.model === 'mms' && state.lam < state.mu) {
          state.lam = 28; state.mu = 10; state.s = 4;
        }
        render(rootEl);
      });
    });

    if (document.getElementById('u5-wbase')) {
      document.getElementById('u5-wbase').value = state.waitBase;
    }

    if (document.getElementById('u5-use-econ')) {
      document.getElementById('u5-use-econ').addEventListener('change', (e) => {
        state.useEcon = e.target.checked;
        document.getElementById('u5-econ-fields').classList.toggle('hidden', !state.useEcon);
        document.getElementById('u5-chart-card').classList.toggle('hidden', !state.useEcon);
        solveAndRender();
      });
    }

    document.getElementById('u5-solve').addEventListener('click', () => {
      readInputs();
      solveAndRender();
    });

    solveAndRender();
  }

  function readInputs() {
    state.lam = Number(document.getElementById('u5-lam').value || 0);
    state.mu = Number(document.getElementById('u5-mu').value || 0);
    state.queryK = Math.max(0, Number(document.getElementById('u5-qk').value || 0));
    if (document.getElementById('u5-qt')) state.queryTMin = Math.max(0, Number(document.getElementById('u5-qt').value || 0));
    if (document.getElementById('u5-s')) state.s = Math.max(1, Number(document.getElementById('u5-s').value || 1));
    if (document.getElementById('u5-K')) state.K = Math.max(1, Number(document.getElementById('u5-K').value || 1));
    if (document.getElementById('u5-N')) state.N = Math.max(1, Number(document.getElementById('u5-N').value || 1));
    if (document.getElementById('u5-cs')) state.cs = Number(document.getElementById('u5-cs').value || 0);
    if (document.getElementById('u5-cw')) state.cw = Number(document.getElementById('u5-cw').value || 0);
    if (document.getElementById('u5-wbase')) state.waitBase = document.getElementById('u5-wbase').value;
    if (document.getElementById('u5-smax')) state.sMax = Math.max(2, Number(document.getElementById('u5-smax').value || 8));
  }

  function fmtTime(hours) {
    return `${hours.toFixed(4)} h (${(hours * 60).toFixed(2)} min)`;
  }

  function solveAndRender() {
    const body = document.getElementById('u5-results-body');
    const chartStage = document.getElementById('u5-chart-stage');
    state.lastCostTable = null;

    let res;
    if (state.model === 'mm1') res = IO2Queues.solveMM1(state.lam, state.mu, Math.max(8, state.queryK));
    else if (state.model === 'mm1k') res = IO2Queues.solveMM1K(state.lam, state.mu, state.K);
    else if (state.model === 'finite') res = IO2Queues.solveFinitePopulation(state.lam, state.mu, state.N, state.s);
    else res = IO2Queues.solveMMs(state.lam, state.mu, state.s, Math.max(8, state.queryK));

    if (res.error) {
      body.innerHTML = `<div class="alert-box">${res.error}</div>`;
      if (chartStage) chartStage.innerHTML = '';
      return;
    }

    const kpis = [
      { label: 'P₀ (Sistema vacío)', val: `${(res.p0 * 100).toFixed(2)}%` },
      ...(res.rho !== undefined ? [{ label: 'ρ (Utilización)', val: `${(res.rho * 100).toFixed(2)}%` }] : []),
      ...(res.pWait !== undefined ? [{ label: 'P(esperar)', val: `${(res.pWait * 100).toFixed(2)}%` }] : []),
      ...(res.pk !== undefined ? [{ label: `P(${state.K}) Rechazo`, val: `${(res.pk * 100).toFixed(2)}%` }] : []),
      { label: 'L (en sistema)', val: res.L.toFixed(4) },
      { label: 'Lq (en cola)', val: res.Lq.toFixed(4) }
    ];

    // Probabilidades P(n > k) y P(W > t)
    const kBound = Math.min(state.queryK, res.pn.length - 1);
    const pLeqK = res.pn.slice(0, kBound + 1).reduce((a, b) => a + b, 0);
    const pGtK = Math.max(0, 1 - pLeqK);

    let wtHtml = '';
    const wt = IO2Queues.waitingTimeProbabilities({
      model: state.model,
      res,
      lam: state.lam,
      mu: state.mu,
      s: state.s,
      tHours: state.queryTMin / 60
    });
    if (wt) {
      wtHtml = `
        ${wt.pWgt !== null ? `<tr><td>P(W &gt; ${state.queryTMin} min en sistema)</td><td class="num"><strong>${(wt.pWgt * 100).toFixed(2)}%</strong></td></tr>` : ''}
        <tr><td>P(Wq &gt; ${state.queryTMin} min en cola)</td><td class="num"><strong>${(wt.pWqgt * 100).toFixed(2)}%</strong></td></tr>
      `;
    }

    const pnShow = res.pn.slice(0, 7).map((p, n) => `<span>P(${n})=${(p * 100).toFixed(1)}%</span>`).join(' · ');

    let extraHtml = '';
    if (state.model === 'mms' && state.useEcon) {
      const econ = IO2Queues.economicAnalysisMMs({
        lam: state.lam, mu: state.mu, sMax: state.sMax, cs: state.cs, cw: state.cw, waitBase: state.waitBase
      });
      if (!econ.error) {
        state.lastCostTable = econ.rows;
        IO2Charts.renderLineChart(chartStage, {
          xValues: econ.rows.map((r) => r.s),
          series: [
            { name: 'Costo Total', values: econ.rows.map((r) => r.totalCost), color: '#dc2626' },
            { name: 'Costo Servicio', values: econ.rows.map((r) => r.serviceCost), color: '#2563eb', dashed: true },
            { name: 'Costo Espera', values: econ.rows.map((r) => r.waitCost), color: '#16a34a', dashed: true }
          ],
          title: `Óptimo económico: s* = ${econ.optimal.s} servidores ($${econ.optimal.totalCost.toFixed(2)}/h)`,
          xLabel: 'Número de servidores (s)'
        });

        extraHtml = `
          <h4 style="margin:10px 0 6px;font-size:0.85rem;">Comparativa de Costos por Servidores</h4>
          <table class="result-table">
            <thead><tr><th>s</th><th>ρ</th><th>Wq (min)</th><th>Servicio</th><th>Espera</th><th>Total/h</th></tr></thead>
            <tbody>
              ${econ.rows.map((r) => `
                <tr style="${r.s === econ.optimal.s ? 'background:#dcfce7;font-weight:700;' : ''}">
                  <td class="num">${r.s}${r.s === econ.optimal.s ? ' ★' : ''}</td>
                  <td class="num">${(r.rho * 100).toFixed(1)}%</td>
                  <td class="num">${(r.Wq * 60).toFixed(2)}</td>
                  <td class="num">$${r.serviceCost.toFixed(0)}</td>
                  <td class="num">$${r.waitCost.toFixed(1)}</td>
                  <td class="num">$${r.totalCost.toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="interpretation-box">
            <strong>Recomendación económica:</strong> Operar con <strong>${econ.optimal.s} servidores</strong> minimiza el costo total a <strong>$${econ.optimal.totalCost.toFixed(2)}/hora</strong>.
          </div>
        `;
      }
    }

    body.innerHTML = `
      <div class="kpi-grid">
        ${kpis.map((k) => `<div class="kpi-box"><div class="kpi-label">${k.label}</div><div class="kpi-value">${k.val}</div></div>`).join('')}
      </div>
      <table class="result-table">
        <thead><tr><th>Indicador</th><th>Valor</th></tr></thead>
        <tbody>
          ${res.lamEff !== undefined ? `<tr><td>Tasa efectiva de llegada (λ_ef)</td><td class="num">${res.lamEff.toFixed(4)} /h</td></tr>` : ''}
          <tr><td>Clientes promedio en sistema (L)</td><td class="num">${res.L.toFixed(4)}</td></tr>
          <tr><td>Clientes promedio en cola (Lq)</td><td class="num">${res.Lq.toFixed(4)}</td></tr>
          <tr><td>Tiempo promedio en sistema (W)</td><td class="num">${fmtTime(res.W)}</td></tr>
          <tr><td>Tiempo promedio en cola (Wq)</td><td class="num">${fmtTime(res.Wq)}</td></tr>
          <tr><td>P(n &gt; ${state.queryK} clientes en sistema)</td><td class="num"><strong>${(pGtK * 100).toFixed(2)}%</strong></td></tr>
          ${wtHtml}
        </tbody>
      </table>
      <div style="font-size:0.76rem;color:#475569;margin-bottom:8px;">
        <strong>Distribución P(n):</strong> ${pnShow}
      </div>
      ${extraHtml}
    `;
    if (global.IO2App) global.IO2App.saveToStorage();
  }

  function getExportSections() {
    const sections = [
      {
        title: `U5 - Parametros (${state.model.toUpperCase()})`,
        headers: ['Modelo', 'Lambda', 'Mu', 'Servidores s', 'Capacidad K', 'Poblacion N'],
        rows: [[state.model, state.lam, state.mu, state.s, state.K, state.N]]
      }
    ];
    if (state.lastCostTable) {
      sections.push({
        title: 'U5 - Optimizacion de Costos M/M/s',
        headers: ['Servidores s', 'Utilizacion rho', 'L', 'Lq', 'Wq (h)', 'Costo Servicio', 'Costo Espera', 'Costo Total'],
        rows: state.lastCostTable.map((r) => [r.s, r.rho, r.L, r.Lq, r.Wq, r.serviceCost, r.waitCost, r.totalCost])
      });
    }
    return sections;
  }

  global.IO2Unit5 = {
    render,
    getState: () => state,
    setState: (s) => { state = Object.assign(defaultState(), s); },
    getExportSections
  };
})(window);
