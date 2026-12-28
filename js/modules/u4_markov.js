/**
 * Módulo Unidad 4: Cadenas de Markov
 * - 4.2 Transiciones de n pasos y vector pi(n)
 * - 4.3 Estado estable y gráfica de convergencia
 * - 4.4 Cadenas absorbentes y detección automática de cadenas cíclicas/periódicas
 */
(function (global) {
  function defaultState() {
    return {
      steps: 4,
      states: ['Óptima', 'Desgaste', 'En Falla'],
      pi0: [1, 0, 0],
      P: [
        [0.70, 0.25, 0.05],
        [0.20, 0.55, 0.25],
        [0.60, 0.10, 0.30]
      ],
      lastResult: null
    };
  }

  let state = defaultState();

  function render(rootEl) {
    rootEl.innerHTML = `
      <div class="unit-layout">
        <div class="left-col">
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Unidad 4 · Matriz de Transición P (estilo Excel)</h2>
                <p class="card-subtitle">Cada fila debe sumar 1.00. Detecta automáticamente cadenas ergódicas, cíclicas y absorbentes.</p>
              </div>
              <div class="toolbar" style="margin:0;">
                <button class="btn btn-secondary btn-sm" id="u4-ex-erg">Ergódica</button>
                <button class="btn btn-secondary btn-sm" id="u4-ex-abs">Absorbente</button>
                <button class="btn btn-secondary btn-sm" id="u4-ex-cyc">Cíclica (4.4)</button>
                <button class="btn btn-secondary btn-sm" id="u4-add-st">+ Estado</button>
              </div>
            </div>

            <div class="toolbar"><strong style="font-size:0.83rem;">1. Nombres de Estados y Distribución Inicial π(0)</strong></div>
            <div id="u4-init-grid" style="margin-bottom:12px;"></div>

            <div class="toolbar"><strong style="font-size:0.83rem;">2. Matriz de Probabilidades de Transición P</strong></div>
            <div id="u4-matrix-grid"></div>
          </div>

          <div class="card" id="u4-chart-card">
            <div class="card-header"><h2 class="card-title">Evolución de Probabilidades en el Tiempo</h2></div>
            <div id="u4-chart-stage"></div>
          </div>
        </div>

        <div class="right-col">
          <div class="card solver-panel">
            <div class="card-header"><h2 class="card-title">Parámetros Markov</h2></div>
            <div class="field-group">
              <label class="field-label" for="u4-steps">Número de pasos n para consultar Pⁿ y π(n)</label>
              <input type="number" id="u4-steps" min="1" max="200" value="${state.steps}" />
            </div>
            <button class="btn btn-primary btn-solve-big" id="u4-solve">▶ Calcular Cadena de Markov</button>
          </div>

          <div class="card">
            <div class="card-header"><h2 class="card-title">Resultados</h2></div>
            <div id="u4-results-body"></div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('u4-steps').addEventListener('change', (e) => {
      state.steps = Math.max(1, Number(e.target.value || 1));
    });

    document.getElementById('u4-add-st').addEventListener('click', () => {
      const idx = state.states.length + 1;
      state.states.push(`E${idx}`);
      state.pi0.push(0);
      state.P.forEach((r) => r.push(0));
      const newRow = new Array(state.states.length).fill(0);
      newRow[state.states.length - 1] = 1;
      state.P.push(newRow);
      render(rootEl);
    });

    document.getElementById('u4-ex-erg').addEventListener('click', () => {
      state = defaultState();
      render(rootEl);
    });

    document.getElementById('u4-ex-abs').addEventListener('click', () => {
      state = {
        steps: 3,
        states: ['Estación 1', 'Estación 2', 'Aprobado', 'Rechazado'],
        pi0: [1, 0, 0, 0],
        P: [
          [0.10, 0.75, 0.05, 0.10],
          [0.15, 0.10, 0.65, 0.10],
          [0.00, 0.00, 1.00, 0.00],
          [0.00, 0.00, 0.00, 1.00]
        ],
        lastResult: null
      };
      render(rootEl);
    });

    document.getElementById('u4-ex-cyc').addEventListener('click', () => {
      state = {
        steps: 4,
        states: ['Fase A', 'Fase B', 'Fase C'],
        pi0: [1, 0, 0],
        P: [
          [0.0, 1.0, 0.0],
          [0.0, 0.0, 1.0],
          [1.0, 0.0, 0.0]
        ],
        lastResult: null
      };
      render(rootEl);
    });

    document.getElementById('u4-solve').addEventListener('click', solveAndRender);
    renderGrids(rootEl);
    solveAndRender();
  }

  function renderGrids(rootEl) {
    const initRows = state.states.map((s, i) => ({ name: s, pi0: state.pi0[i] ?? 0 }));
    IO2Grid.renderGrid(document.getElementById('u4-init-grid'), {
      columns: [
        { key: 'name', label: 'Estado', type: 'text' },
        { key: 'pi0', label: 'Prob. Inicial π(0)', type: 'number', width: '140px' }
      ],
      rows: initRows,
      onChange: (rIdx, key, val, fullReload) => {
        if (fullReload) {
          initRows.forEach((ir, i) => { state.states[i] = ir.name; state.pi0[i] = Number(ir.pi0 || 0); });
          renderGrids(rootEl);
          return;
        }
        if (key === 'name') {
          state.states[rIdx] = val;
          renderMatrixOnly();
        } else {
          state.pi0[rIdx] = Number(val || 0);
        }
      },
      onDeleteRow: state.states.length > 2 ? (idx) => {
        state.states.splice(idx, 1);
        state.pi0.splice(idx, 1);
        state.P.splice(idx, 1);
        state.P.forEach((r) => r.splice(idx, 1));
        render(rootEl);
      } : null
    });

    renderMatrixOnly();
  }

  function renderMatrixOnly() {
    const cols = [
      ...state.states.map((s, j) => ({ key: `c_${j}`, label: s, type: 'number', width: '78px' })),
      {
        key: '_sum',
        label: 'Suma fila',
        readonly: (row) => {
          const s = state.states.reduce((acc, _, j) => acc + Number(row[`c_${j}`] || 0), 0);
          return s.toFixed(3);
        }
      }
    ];

    const matRows = state.P.map((row) => {
      const obj = {};
      row.forEach((v, j) => (obj[`c_${j}`] = v));
      return obj;
    });

    IO2Grid.renderGrid(document.getElementById('u4-matrix-grid'), {
      columns: cols,
      rows: matRows,
      rowLabels: state.states,
      onChange: (rIdx, key, val, fullReload) => {
        if (fullReload) {
          matRows.forEach((mr, i) => {
            state.states.forEach((_, j) => { state.P[i][j] = Number(mr[`c_${j}`] || 0); });
          });
          renderMatrixOnly();
          return;
        }
        const j = Number(key.slice(2));
        state.P[rIdx][j] = Number(val || 0);
        const sumCell = document.querySelector(`#u4-matrix-grid tbody tr:nth-child(${rIdx + 1}) td.cell-readonly`);
        if (sumCell) {
          const s = state.P[rIdx].reduce((a, b) => a + b, 0);
          sumCell.textContent = s.toFixed(3);
          sumCell.style.color = Math.abs(s - 1) < 1e-4 ? '#15803d' : '#b91c1c';
        }
      }
    });
  }

  function solveAndRender() {
    const res = IO2Markov.analyzeMarkov({
      states: state.states,
      P: state.P,
      pi0: state.pi0,
      steps: state.steps,
      horizon: Math.max(20, state.steps + 5)
    });
    state.lastResult = res;
    const body = document.getElementById('u4-results-body');
    const chartStage = document.getElementById('u4-chart-stage');

    if (res.error) {
      body.innerHTML = `<div class="alert-box">${res.error}</div>`;
      chartStage.innerHTML = '';
      return;
    }

    const xVals = res.history.map((_, t) => t);
    const series = state.states.map((st, j) => ({
      name: st,
      values: res.history.map((vec) => vec[j])
    }));
    IO2Charts.renderLineChart(chartStage, {
      series,
      xValues: xVals,
      title: 'Probabilidad de cada estado por paso (n)',
      xLabel: 'Paso (n)'
    });

    const pnHtml = `
      <h4 style="margin:6px 0;font-size:0.85rem;">Matriz P<sup>${state.steps}</sup></h4>
      <table class="result-table">
        <thead><tr><th>De \\ A</th>${state.states.map((s) => `<th>${IO2Grid.escHtml(s)}</th>`).join('')}</tr></thead>
        <tbody>
          ${res.Pn.map((row, i) => `<tr><td><strong>${IO2Grid.escHtml(state.states[i])}</strong></td>${row.map((v) => `<td class="num">${v.toFixed(4)}</td>`).join('')}</tr>`).join('')}
        </tbody>
      </table>
      <h4 style="margin:8px 0 6px;font-size:0.85rem;">Vector de Estado en n=${state.steps}: π(${state.steps})</h4>
      <table class="result-table">
        <thead><tr>${state.states.map((s) => `<th>${IO2Grid.escHtml(s)}</th>`).join('')}</tr></thead>
        <tbody><tr>${res.piN.map((v) => `<td class="num"><strong>${(v * 100).toFixed(2)}%</strong></td>`).join('')}</tr></tbody>
      </table>
    `;

    let steadyHtml = '';
    if (res.steadyState && !res.isPeriodic) {
      steadyHtml = `
        <h4 style="margin:8px 0 6px;font-size:0.85rem;">Estado Estable (Largo Plazo)</h4>
        <table class="result-table">
          <thead><tr>${state.states.map((s) => `<th>${IO2Grid.escHtml(s)}</th>`).join('')}</tr></thead>
          <tbody><tr>${res.steadyState.map((v) => `<td class="num"><strong>${(v * 100).toFixed(2)}%</strong></td>`).join('')}</tr></tbody>
        </table>
      `;
    } else if (res.isPeriodic && res.steadyState) {
      steadyHtml = `
        <div class="interpretation-box" style="border-left-color:#f59e0b;background:#fffbeb;margin:8px 0;">
          <strong>⚠️ Cadena Cíclica / Periódica detectada (Subtema 4.4):</strong> Las probabilidades oscilan periódicamente y no convergen a un límite fijo P<sup>∞</sup>. Los valores siguientes representan únicamente la <em>frecuencia promedio estacionaria</em>:
        </div>
        <table class="result-table">
          <thead><tr>${state.states.map((s) => `<th>${IO2Grid.escHtml(s)}</th>`).join('')}</tr></thead>
          <tbody><tr>${res.steadyState.map((v) => `<td class="num">${(v * 100).toFixed(2)}%</td>`).join('')}</tr></tbody>
        </table>
      `;
    } else if (!res.absorbing) {
      steadyHtml = `<div class="interpretation-box">La cadena es reducible (no tiene distribución estacionaria única).</div>`;
    }

    let absHtml = '';
    if (res.absorbing) {
      const a = res.absorbing;
      absHtml = `
        <h4 style="margin:10px 0 6px;font-size:0.85rem;color:#14532d;">Cadena Absorbente Detectada</h4>
        <p class="card-subtitle" style="margin-bottom:6px;">Matriz Fundamental N = (I − Q)⁻¹ (visitas esperadas) y pasos antes de absorción:</p>
        <table class="result-table">
          <thead><tr><th>Transitorio</th>${a.transientStates.map((s) => `<th>${IO2Grid.escHtml(s)}</th>`).join('')}<th>Pasos esp. (t)</th></tr></thead>
          <tbody>
            ${a.N.map((row, i) => `
              <tr>
                <td><strong>${IO2Grid.escHtml(a.transientStates[i])}</strong></td>
                ${row.map((v) => `<td class="num">${v.toFixed(3)}</td>`).join('')}
                <td class="num"><strong>${a.expectedSteps[i].toFixed(3)}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <p class="card-subtitle" style="margin:6px 0;">Probabilidades de Absorción B = N · R:</p>
        <table class="result-table">
          <thead><tr><th>Inicio \\ Absorción</th>${a.absorbingStates.map((s) => `<th>${IO2Grid.escHtml(s)}</th>`).join('')}</tr></thead>
          <tbody>
            ${a.B.map((row, i) => `<tr><td><strong>${IO2Grid.escHtml(a.transientStates[i])}</strong></td>${row.map((v) => `<td class="num"><strong>${(v * 100).toFixed(2)}%</strong></td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      `;
    } else if (res.closedTransientWarning) {
      absHtml = `<div class="alert-box">Se detectaron estados absorbentes, pero existe un ciclo cerrado entre estados transitorios que impide la absorción (I − Q es singular).</div>`;
    }

    body.innerHTML = pnHtml + steadyHtml + absHtml;
    if (global.IO2App) global.IO2App.saveToStorage();
  }

  function getExportSections() {
    return [
      {
        title: 'U4 - Matriz de Transicion P',
        headers: ['Estado', ...state.states],
        rows: state.P.map((r, i) => [state.states[i], ...r])
      }
    ];
  }

  global.IO2Unit4 = {
    render,
    getState: () => state,
    setState: (s) => { state = Object.assign(defaultState(), s); },
    getExportSections
  };
})(window);
