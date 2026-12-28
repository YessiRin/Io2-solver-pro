/**
 * Módulo Unidad 3: Teoría de Decisiones
 * - 3.2, 3.3 y 3.5: Matrices, VEIP, Utilidad Exponencial (log-sum-exp) y Curva U(x)
 * - 3.6: Análisis de Sensibilidad gráfico (en matriz y en árbol de decisión)
 * - 3.4 y 3.7: Árboles de Decisión Interactivos + descarga SVG
 */
(function (global) {
  let idSeq = 100;
  function uid() { return `n_${++idSeq}`; }

  function defaultTree() {
    return {
      id: 'root',
      label: 'Decisión Inicial',
      type: 'decision',
      payoff: 0,
      children: [
        {
          id: 'b1',
          branchLabel: 'Construir Planta Grande',
          prob: 1,
          branchPayoff: 0,
          node: {
            id: 'n1',
            label: 'Mercado (Grande)',
            type: 'chance',
            payoff: 0,
            children: [
              { id: 'b1a', branchLabel: 'Demanda Alta', prob: 0.6, branchPayoff: 0, node: { id: 't1', label: 'Éxito', type: 'terminal', payoff: 350, children: [] } },
              { id: 'b1b', branchLabel: 'Demanda Baja', prob: 0.4, branchPayoff: 0, node: { id: 't2', label: 'Pérdida', type: 'terminal', payoff: -50, children: [] } }
            ]
          }
        },
        {
          id: 'b2',
          branchLabel: 'Construir Planta Pequeña',
          prob: 1,
          branchPayoff: 0,
          node: {
            id: 'n2',
            label: 'Mercado (Pequeña)',
            type: 'chance',
            payoff: 0,
            children: [
              { id: 'b2a', branchLabel: 'Demanda Alta', prob: 0.6, branchPayoff: 0, node: { id: 't3', label: 'Tope cap.', type: 'terminal', payoff: 160, children: [] } },
              { id: 'b2b', branchLabel: 'Demanda Baja', prob: 0.4, branchPayoff: 0, node: { id: 't4', label: 'Estable', type: 'terminal', payoff: 120, children: [] } }
            ]
          }
        },
        {
          id: 'b3',
          branchLabel: 'No Invertir',
          prob: 1,
          branchPayoff: 0,
          node: { id: 't5', label: 'Cero riesgo', type: 'terminal', payoff: 0, children: [] }
        }
      ]
    };
  }

  function defaultState() {
    return {
      subMode: 'matrix',
      problemType: 'profit',
      alpha: 0.6,
      riskTolerance: 150,
      sensStateIdx: 0,
      sensBranchId: 'b1a',
      states: ['Demanda Baja', 'Demanda Media', 'Demanda Alta'],
      probs: [0.25, 0.50, 0.25],
      useProbs: true,
      rows: [
        { alt: 'Planta Pequeña', v0: 120, v1: 150, v2: 160 },
        { alt: 'Planta Mediana', v0: 60, v1: 200, v2: 240 },
        { alt: 'Planta Grande', v0: -50, v1: 140, v2: 350 }
      ],
      treeSense: 'max',
      tree: defaultTree(),
      selectedNodeId: 'root',
      lastMatrixRes: null
    };
  }

  let state = defaultState();

  function findNodeAndParent(cur, targetId, parent = null, viaBranch = null) {
    if (cur.id === targetId) return { node: cur, parent, viaBranch };
    for (const ch of (cur.children || [])) {
      const found = findNodeAndParent(ch.node, targetId, cur, ch);
      if (found) return found;
    }
    return null;
  }

  function collectChanceBranches(node, acc = []) {
    if (node.type === 'chance' && node.children && node.children.length >= 2) {
      node.children.forEach((ch) => {
        acc.push({ id: ch.id, label: `${node.label} → ${ch.branchLabel}` });
      });
    }
    (node.children || []).forEach((ch) => collectChanceBranches(ch.node, acc));
    return acc;
  }

  function render(rootEl) {
    rootEl.innerHTML = `
      <div class="subtabs">
        <button class="subtab-btn ${state.subMode === 'matrix' ? 'active' : ''}" data-m="matrix">3.2 / 3.3 / 3.5 / 3.6 Matrices, VEIP, Utilidad y Sensibilidad</button>
        <button class="subtab-btn ${state.subMode === 'tree' ? 'active' : ''}" data-m="tree">3.4 / 3.6 / 3.7 Árbol de Decisión Interactivo</button>
      </div>
      <div id="u3-content"></div>
    `;

    rootEl.querySelectorAll('.subtab-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.subMode = b.dataset.m;
        render(rootEl);
      });
    });

    const content = document.getElementById('u3-content');
    if (state.subMode === 'matrix') renderMatrixView(content);
    else renderTreeView(content);
  }

  function renderMatrixView(container) {
    container.innerHTML = `
      <div class="unit-layout">
        <div class="left-col">
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Matriz de Pagos o Costos (editable estilo Excel)</h2>
                <p class="card-subtitle">Edita o pega desde Excel alternativas, estados y probabilidades.</p>
              </div>
              <div class="toolbar" style="margin:0;">
                <button class="btn btn-secondary btn-sm" id="u3-add-alt">+ Alternativa</button>
                <button class="btn btn-secondary btn-sm" id="u3-add-est">+ Estado</button>
              </div>
            </div>

            <div class="toolbar"><strong style="font-size:0.82rem;">Estados y Probabilidades:</strong></div>
            <div id="u3-states-grid" style="margin-bottom:12px;"></div>

            <div class="toolbar"><strong style="font-size:0.82rem;">Tabla de Pagos / Costos:</strong></div>
            <div id="u3-payoff-grid"></div>
          </div>

          <div class="card" id="u3-regret-card"></div>

          <div class="card" id="u3-sens-card">
            <div class="card-header">
              <div>
                <h2 class="card-title">3.6 Análisis de Sensibilidad (Valor Esperado)</h2>
                <p class="card-subtitle">Observa dónde cambia la decisión óptima al variar la probabilidad de un estado.</p>
              </div>
              <select id="u3-sens-state" style="width:auto;"></select>
            </div>
            <div id="u3-sens-chart"></div>
            <div id="u3-sens-info" style="margin-top:8px;"></div>
          </div>

          <div class="card hidden" id="u3-util-card">
            <div class="card-header"><h2 class="card-title">3.5 Curva de Utilidad Exponencial U(x)</h2></div>
            <div id="u3-util-chart"></div>
          </div>
        </div>

        <div class="right-col">
          <div class="card solver-panel">
            <div class="card-header"><h2 class="card-title">Parámetros de Decisión</h2></div>
            <div class="field-row">
              <div class="field-group">
                <label class="field-label" for="u3-ptype">Tipo de tabla</label>
                <select id="u3-ptype">
                  <option value="profit">Ganancias (Maximizar)</option>
                  <option value="cost">Costos (Minimizar)</option>
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="u3-alpha">α Hurwicz (0 a 1)</label>
                <input type="number" id="u3-alpha" step="0.05" min="0" max="1" value="${state.alpha}" />
              </div>
            </div>
            <div class="field-row">
              <div class="field-group">
                <label class="field-label" for="u3-useprobs">¿Incluir probabilidades?</label>
                <select id="u3-useprobs">
                  <option value="true">Sí (Riesgo + VEIP)</option>
                  <option value="false">No (Solo Incertidumbre)</option>
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="u3-rtol">Tolerancia al riesgo R</label>
                <input type="number" id="u3-rtol" step="10" min="1" value="${state.riskTolerance}" />
              </div>
            </div>
            <button class="btn btn-primary btn-solve-big" id="u3-solve-mat">▶ Evaluar Criterios</button>
          </div>

          <div class="card">
            <div class="card-header"><h2 class="card-title">Resultados y VEIP</h2></div>
            <div id="u3-mat-results"></div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('u3-ptype').value = state.problemType;
    document.getElementById('u3-useprobs').value = String(state.useProbs);

    function syncSensSelect() {
      const sel = document.getElementById('u3-sens-state');
      if (!sel) return;
      if (state.sensStateIdx >= state.states.length) state.sensStateIdx = 0;
      sel.innerHTML = state.states.map((s, j) => `<option value="${j}">Variar p(${IO2Grid.escHtml(s)})</option>`).join('');
      sel.value = String(state.sensStateIdx);
    }

    function renderMatGrids() {
      const stateRows = state.states.map((s, j) => ({ name: s, prob: state.probs[j] ?? 0 }));
      IO2Grid.renderGrid(document.getElementById('u3-states-grid'), {
        columns: [
          { key: 'name', label: 'Estado de la Naturaleza', type: 'text' },
          { key: 'prob', label: 'Probabilidad (p)', type: 'number', width: '130px' }
        ],
        rows: stateRows,
        onChange: (rIdx, key, val, fullReload) => {
          if (fullReload) {
            stateRows.forEach((sr, i) => { state.states[i] = sr.name; state.probs[i] = Number(sr.prob || 0); });
            renderMatGrids();
            return;
          }
          if (key === 'name') {
            state.states[rIdx] = val;
            renderPayoffOnly();
            syncSensSelect();
          } else {
            state.probs[rIdx] = Number(val || 0);
          }
        },
        onDeleteRow: state.states.length > 2 ? (j) => {
          state.states.splice(j, 1);
          state.probs.splice(j, 1);
          state.rows.forEach((r) => {
            for (let k = j; k < state.states.length; k++) r[`v${k}`] = r[`v${k + 1}`];
            delete r[`v${state.states.length}`];
          });
          renderMatGrids();
        } : null
      });
      renderPayoffOnly();
      syncSensSelect();
    }

    function renderPayoffOnly() {
      const cols = [
        { key: 'alt', label: 'Alternativa', type: 'text', width: '150px' },
        ...state.states.map((s, j) => ({ key: `v${j}`, label: s, type: 'number' }))
      ];
      IO2Grid.renderGrid(document.getElementById('u3-payoff-grid'), {
        columns: cols,
        rows: state.rows,
        onAddRows: (n) => {
          for (let i = 0; i < n; i++) {
            const nr = { alt: `Alt ${state.rows.length + 1}` };
            state.states.forEach((_, j) => (nr[`v${j}`] = 0));
            state.rows.push(nr);
          }
        },
        onChange: (_r, _k, _v, fullReload) => { if (fullReload) renderPayoffOnly(); },
        onDeleteRow: state.rows.length > 2 ? (rIdx) => {
          state.rows.splice(rIdx, 1);
          renderPayoffOnly();
        } : null
      });
    }

    document.getElementById('u3-add-alt').addEventListener('click', () => {
      const nr = { alt: `Alternativa ${state.rows.length + 1}` };
      state.states.forEach((_, j) => (nr[`v${j}`] = 0));
      state.rows.push(nr);
      renderMatGrids();
    });
    document.getElementById('u3-add-est').addEventListener('click', () => {
      const idx = state.states.length;
      state.states.push(`Estado ${idx + 1}`);
      state.probs.push(0);
      state.rows.forEach((r) => (r[`v${idx}`] = 0));
      renderMatGrids();
    });
    document.getElementById('u3-ptype').addEventListener('change', (e) => { state.problemType = e.target.value; solveMatrix(); });
    document.getElementById('u3-alpha').addEventListener('input', (e) => { state.alpha = Number(e.target.value); });
    document.getElementById('u3-useprobs').addEventListener('change', (e) => { state.useProbs = e.target.value === 'true'; solveMatrix(); });
    document.getElementById('u3-rtol').addEventListener('input', (e) => { state.riskTolerance = Number(e.target.value); });
    document.getElementById('u3-sens-state').addEventListener('change', (e) => { state.sensStateIdx = Number(e.target.value); solveMatrix(); });
    document.getElementById('u3-solve-mat').addEventListener('click', solveMatrix);

    renderMatGrids();
    solveMatrix();
  }

  function solveMatrix() {
    const alts = state.rows.map((r) => r.alt);
    const payoffs = state.rows.map((r) => state.states.map((_, j) => Number(r[`v${j}`] || 0)));
    const res = IO2Decisions.evaluatePayoffMatrix({
      alternatives: alts,
      states: state.states,
      payoffs,
      problemType: state.problemType,
      alpha: state.alpha,
      probs: state.useProbs ? state.probs : null,
      riskTolerance: state.riskTolerance
    });
    state.lastMatrixRes = res;

    const out = document.getElementById('u3-mat-results');
    const regCard = document.getElementById('u3-regret-card');
    const sensCard = document.getElementById('u3-sens-card');
    const utilCard = document.getElementById('u3-util-card');

    if (res.error) {
      out.innerHTML = `<div class="alert-box">${res.error}</div>`;
      regCard.innerHTML = '';
      sensCard.classList.add('hidden');
      utilCard.classList.add('hidden');
      return;
    }

    const critRows = res.criteria.map((c) => `
      <tr>
        <td>${c.name}</td>
        <td><strong>${IO2Grid.escHtml(alts[c.bestIndex])}</strong></td>
        <td class="num">${c.values[c.bestIndex].toFixed(2)}</td>
      </tr>
    `).join('');

    let riskHtml = '';
    if (res.risk) {
      riskHtml = `
        <div class="kpi-grid" style="margin-top:10px;">
          <div class="kpi-box"><div class="kpi-label">VEcIP</div><div class="kpi-value">${res.risk.vecip.toFixed(2)}</div></div>
          <div class="kpi-box"><div class="kpi-label">VEIP (Tope estudio)</div><div class="kpi-value">${res.risk.veip.toFixed(2)}</div></div>
        </div>
      `;
      if (res.risk.utilityRows) {
        riskHtml += `
          <h4 style="margin:8px 0 6px;font-size:0.85rem;">Teoría de Utilidad (R = ${state.riskTolerance})</h4>
          <table class="result-table">
            <thead><tr><th>Alternativa</th><th>VE</th><th>E[U]</th><th>Equiv. Cierto</th></tr></thead>
            <tbody>${res.risk.utilityRows.map((u) => `<tr><td>${IO2Grid.escHtml(u.alternative)}</td><td class="num">${u.emv.toFixed(2)}</td><td class="num">${u.eu.toFixed(4)}</td><td class="num"><strong>${u.ce.toFixed(2)}</strong></td></tr>`).join('')}</tbody>
          </table>
        `;

        // Gráfica curva de utilidad U(x)
        utilCard.classList.remove('hidden');
        const allVals = payoffs.flat();
        const xMin = Math.min(...allVals) - 20;
        const xMax = Math.max(...allVals) + 20;
        const xs = Array.from({ length: 30 }, (_, k) => Number((xMin + (k / 29) * (xMax - xMin)).toFixed(1)));
        const uVals = xs.map((x) => 1 - Math.exp(-x / state.riskTolerance));
        IO2Charts.renderLineChart(document.getElementById('u3-util-chart'), {
          xValues: xs,
          series: [{ name: `U(x) con R=${state.riskTolerance}`, values: uVals, color: '#2563eb' }],
          title: 'Curva de Utilidad Exponencial (Aversión al Riesgo)',
          xLabel: 'Pago monetario (x)'
        });
      } else {
        utilCard.classList.add('hidden');
      }

      // Sensibilidad 1-vía
      sensCard.classList.remove('hidden');
      const sens = IO2Decisions.matrixSensitivity({
        alternatives: alts,
        payoffs,
        probs: state.probs,
        targetIdx: state.sensStateIdx,
        problemType: state.problemType
      });
      IO2Charts.renderLineChart(document.getElementById('u3-sens-chart'), {
        xValues: sens.pGrid,
        series: sens.series,
        title: `Sensibilidad del Valor Esperado variando p(${state.states[state.sensStateIdx]})`,
        xLabel: `Probabilidad p(${state.states[state.sensStateIdx]})`
      });
      document.getElementById('u3-sens-info').innerHTML = `
        <div class="interpretation-box">
          <strong>Regiones de decisión óptima:</strong> ${sens.transitions.map((t) => `desde p ≥ ${t.pStart} conviene <strong>${IO2Grid.escHtml(t.alternative)}</strong>`).join(' → ')}
        </div>
      `;
    } else {
      sensCard.classList.add('hidden');
      utilCard.classList.add('hidden');
    }

    out.innerHTML = `
      <table class="result-table">
        <thead><tr><th>Criterio</th><th>Mejor Alternativa</th><th>Valor</th></tr></thead>
        <tbody>${critRows}</tbody>
      </table>
      ${riskHtml}
    `;

    regCard.innerHTML = `
      <div class="card-header"><h2 class="card-title">Matriz de Arrepentimiento (Savage)</h2></div>
      <table class="result-table">
        <thead><tr><th>Alternativa</th>${state.states.map((s) => `<th>${IO2Grid.escHtml(s)}</th>`).join('')}<th>Máx. Arrep.</th></tr></thead>
        <tbody>
          ${res.regretMatrix.map((row, i) => `
            <tr>
              <td><strong>${IO2Grid.escHtml(alts[i])}</strong></td>
              ${row.map((v) => `<td class="num">${v.toFixed(2)}</td>`).join('')}
              <td class="num"><strong>${res.maxRegret[i].toFixed(2)}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
    if (global.IO2App) global.IO2App.saveToStorage();
  }

  function renderTreeView(container) {
    const evalRes = IO2Decisions.evaluateDecisionTree(state.tree, state.treeSense);
    const found = findNodeAndParent(state.tree, state.selectedNodeId) || { node: state.tree, parent: null, viaBranch: null };
    const selNode = found.node;
    const chanceBranches = collectChanceBranches(state.tree);
    if (chanceBranches.length > 0 && !chanceBranches.some((b) => b.id === state.sensBranchId)) {
      state.sensBranchId = chanceBranches[0].id;
    }

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Constructor de Árboles de Decisión (3.4, 3.6 y 3.7)</h2>
            <p class="card-subtitle">Haz clic en cualquier nodo del árbol para editar o agregar ramas. La ruta óptima se resalta en verde.</p>
          </div>
          <div class="toolbar" style="margin:0;">
            <select id="u3-tree-sense" style="width:auto;">
              <option value="max">Maximizar Pago Esperado</option>
              <option value="min">Minimizar Costo Esperado</option>
            </select>
            <button class="btn btn-secondary btn-sm" id="u3-tree-svg-dl">🖼 Descargar SVG</button>
            <button class="btn btn-secondary btn-sm" id="u3-tree-reset">Restaurar ejemplo</button>
          </div>
        </div>

        ${evalRes.errors.length ? `<div class="alert-box" style="margin-bottom:10px;">${evalRes.errors.join('<br/>')}</div>` : ''}

        <div class="tree-editor-grid">
          <div>
            <div class="svg-stage" id="u3-tree-svg" style="min-height:360px;"></div>
            <div class="interpretation-box" style="margin-top:10px;">
              <strong>Valor Esperado Óptimo en la Raíz:</strong> $${evalRes.rootValue.toFixed(2)}
            </div>
          </div>

          <div class="card solver-panel" style="margin-bottom:0;">
            <h3 class="card-title" style="margin-bottom:8px;">Inspector de Nodo</h3>
            <div class="field-group">
              <label class="field-label">Nombre del nodo</label>
              <input type="text" id="u3-node-label" value="${IO2Grid.escHtml(selNode.label)}" />
            </div>
            <div class="field-group">
              <label class="field-label">Tipo de nodo</label>
              <select id="u3-node-type">
                <option value="decision">🟦 Decisión (cuadrado)</option>
                <option value="chance">🟢 Azar / Probabilidad (círculo)</option>
                <option value="terminal">🔺 Terminal / Pago final</option>
              </select>
            </div>

            ${found.viaBranch ? `
              <div class="field-group">
                <label class="field-label">Nombre de la rama entrante</label>
                <input type="text" id="u3-br-label" value="${IO2Grid.escHtml(found.viaBranch.branchLabel)}" />
              </div>
              <div class="field-row">
                ${found.parent.type === 'chance' ? `
                  <div class="field-group">
                    <label class="field-label">Probabilidad p</label>
                    <input type="number" step="0.05" min="0" max="1" id="u3-br-prob" value="${found.viaBranch.prob}" />
                  </div>
                ` : ''}
                <div class="field-group">
                  <label class="field-label">Pago en rama</label>
                  <input type="number" step="any" id="u3-br-pay" value="${found.viaBranch.branchPayoff || 0}" />
                </div>
              </div>
            ` : ''}

            ${selNode.type === 'terminal' ? `
              <div class="field-group">
                <label class="field-label">Pago / Costo final ($)</label>
                <input type="number" step="any" id="u3-node-payoff" value="${selNode.payoff || 0}" />
              </div>
            ` : `
              <div class="toolbar" style="margin-top:8px;">
                <button class="btn btn-primary btn-sm" id="u3-add-dec">+ Rama Decisión</button>
                <button class="btn btn-primary btn-sm" id="u3-add-ch">+ Rama Azar</button>
                <button class="btn btn-secondary btn-sm" id="u3-add-term">+ Terminal</button>
              </div>
            `}

            ${found.parent ? `<button class="btn btn-danger btn-sm" id="u3-del-node" style="margin-top:8px;">Eliminar este nodo y sus ramas</button>` : ''}
          </div>
        </div>
      </div>

      ${chanceBranches.length > 0 ? `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">3.6 Análisis de Sensibilidad sobre Rama de Azar</h2>
              <p class="card-subtitle">Evalúa cómo cambia el Valor Esperado en la raíz si varía la probabilidad de una rama.</p>
            </div>
            <select id="u3-tree-sens-br" style="width:auto;">
              ${chanceBranches.map((b) => `<option value="${b.id}">${IO2Grid.escHtml(b.label)}</option>`).join('')}
            </select>
          </div>
          <div id="u3-tree-sens-chart"></div>
        </div>
      ` : ''}
    `;

    document.getElementById('u3-tree-sense').value = state.treeSense;
    document.getElementById('u3-node-type').value = selNode.type;

    IO2Charts.renderDecisionTreeSVG(document.getElementById('u3-tree-svg'), state.tree, {
      selectedNodeId: state.selectedNodeId,
      onSelectNode: (id) => { state.selectedNodeId = id; renderTreeView(container); }
    });

    if (chanceBranches.length > 0) {
      const selBr = document.getElementById('u3-tree-sens-br');
      selBr.value = state.sensBranchId;
      const drawTreeSens = () => {
        const ts = IO2Decisions.treeSensitivity(state.tree, state.sensBranchId, state.treeSense);
        if (ts) {
          IO2Charts.renderLineChart(document.getElementById('u3-tree-sens-chart'), {
            xValues: ts.pGrid,
            series: [{ name: 'VE Óptimo en Raíz', values: ts.values, color: '#16a34a' }],
            title: 'Sensibilidad del Valor Esperado de la Raíz',
            xLabel: 'Probabilidad de la rama seleccionada'
          });
        }
      };
      drawTreeSens();
      selBr.addEventListener('change', (e) => { state.sensBranchId = e.target.value; drawTreeSens(); });
    }

    document.getElementById('u3-tree-svg-dl').addEventListener('click', () => {
      IO2Charts.exportSVG(document.getElementById('u3-tree-svg'), 'arbol_decision_io2');
    });
    document.getElementById('u3-tree-sense').addEventListener('change', (e) => {
      state.treeSense = e.target.value;
      renderTreeView(container);
    });
    document.getElementById('u3-tree-reset').addEventListener('click', () => {
      state.tree = defaultTree();
      state.selectedNodeId = 'root';
      renderTreeView(container);
    });
    document.getElementById('u3-node-label').addEventListener('input', (e) => {
      selNode.label = e.target.value;
      IO2Charts.renderDecisionTreeSVG(document.getElementById('u3-tree-svg'), state.tree, {
        selectedNodeId: state.selectedNodeId,
        onSelectNode: (id) => { state.selectedNodeId = id; renderTreeView(container); }
      });
    });
    document.getElementById('u3-node-type').addEventListener('change', (e) => {
      selNode.type = e.target.value;
      renderTreeView(container);
    });

    if (found.viaBranch) {
      document.getElementById('u3-br-label').addEventListener('input', (e) => { found.viaBranch.branchLabel = e.target.value; });
      document.getElementById('u3-br-pay').addEventListener('change', (e) => {
        found.viaBranch.branchPayoff = Number(e.target.value || 0);
        renderTreeView(container);
      });
      if (document.getElementById('u3-br-prob')) {
        document.getElementById('u3-br-prob').addEventListener('change', (e) => {
          found.viaBranch.prob = Number(e.target.value || 0);
          renderTreeView(container);
        });
      }
    }

    if (document.getElementById('u3-node-payoff')) {
      document.getElementById('u3-node-payoff').addEventListener('change', (e) => {
        selNode.payoff = Number(e.target.value || 0);
        renderTreeView(container);
      });
    }

    function addChild(newType) {
      const nId = uid();
      selNode.children = selNode.children || [];
      selNode.children.push({
        id: uid(),
        branchLabel: `Rama ${selNode.children.length + 1}`,
        prob: selNode.type === 'chance' ? 0.5 : 1,
        branchPayoff: 0,
        node: {
          id: nId,
          label: newType === 'terminal' ? 'Resultado' : (newType === 'chance' ? 'Azar' : 'Decisión'),
          type: newType,
          payoff: 0,
          children: []
        }
      });
      state.selectedNodeId = nId;
      renderTreeView(container);
    }

    if (document.getElementById('u3-add-dec')) document.getElementById('u3-add-dec').addEventListener('click', () => addChild('decision'));
    if (document.getElementById('u3-add-ch')) document.getElementById('u3-add-ch').addEventListener('click', () => addChild('chance'));
    if (document.getElementById('u3-add-term')) document.getElementById('u3-add-term').addEventListener('click', () => addChild('terminal'));

    if (document.getElementById('u3-del-node')) {
      document.getElementById('u3-del-node').addEventListener('click', () => {
        found.parent.children = found.parent.children.filter((ch) => ch.node.id !== selNode.id);
        state.selectedNodeId = found.parent.id;
        renderTreeView(container);
      });
    }
    if (global.IO2App) global.IO2App.saveToStorage();
  }

  function getExportSections() {
    return [
      {
        title: 'U3 - Matriz de Decision',
        headers: ['Alternativa', ...state.states],
        rows: state.rows.map((r) => [r.alt, ...state.states.map((_, j) => r[`v${j}`])])
      }
    ];
  }

  global.IO2Unit3 = {
    render,
    getState: () => state,
    setState: (s) => { state = Object.assign(defaultState(), s); },
    getExportSections
  };
})(window);
