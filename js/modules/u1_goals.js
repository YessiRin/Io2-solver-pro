/**
 * Módulo Unidad 1: Programación por Metas (Ponderada y Lexicográfica) + PL/MILP General
 * Incluye: Precios Sombra (duales), Normalización % de metas y exportador completo a Python PuLP.
 */
(function (global) {
  function defaultState() {
    return {
      modelMode: 'goals_weighted',
      lpSense: 'max',
      normalizeGoals: false,
      variables: [
        { name: 'x1', desc: 'Lotes Estándar', type: 'continuous', obj: 180, min: 0, max: '' },
        { name: 'x2', desc: 'Lotes Premium', type: 'continuous', obj: 260, min: 0, max: '' }
      ],
      hardConstraints: [
        { name: 'Horas_Maquina', coeffs: [3, 5], sign: '<=', rhs: 120 },
        { name: 'Materia_Prima', coeffs: [4, 2], sign: '<=', rhs: 100 }
      ],
      goals: [
        { priority: 1, name: 'Utilidad_USD', coeffs: [180, 260], target: 5000, wMinus: 10, wPlus: 0 },
        { priority: 2, name: 'Horas_Ensamble', coeffs: [2, 1.5], target: 40, wMinus: 0, wPlus: 5 },
        { priority: 3, name: 'Pedido_Cliente', coeffs: [0, 1], target: 15, wMinus: 8, wPlus: 8 }
      ],
      lastResult: null
    };
  }

  let state = defaultState();

  function syncCoeffLengths() {
    const n = state.variables.length;
    state.hardConstraints.forEach((hc) => {
      while (hc.coeffs.length < n) hc.coeffs.push(0);
      hc.coeffs.length = n;
    });
    state.goals.forEach((g) => {
      while (g.coeffs.length < n) g.coeffs.push(0);
      g.coeffs.length = n;
    });
  }

  function render(rootEl) {
    syncCoeffLengths();
    rootEl.innerHTML = `
      <div class="unit-layout">
        <div class="left-col">
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Unidad 1 · Hoja de Variables y Restricciones (estilo Excel)</h2>
                <p class="card-subtitle">Copia rangos desde Excel y pégalos con Ctrl+V directamente en las celdas.</p>
              </div>
              <div class="toolbar" style="margin:0;">
                <button class="btn btn-secondary btn-sm" id="u1-ex-weighted">Metas Ponderadas</button>
                <button class="btn btn-secondary btn-sm" id="u1-ex-lex">Prioridades P1/P2/P3</button>
                <button class="btn btn-secondary btn-sm" id="u1-ex-lp">PL / Entera</button>
              </div>
            </div>

            <div class="toolbar">
              <strong style="font-size:0.84rem;">1. Variables de Decisión</strong>
              <button class="btn btn-secondary btn-sm" id="u1-add-var">+ Variable</button>
            </div>
            <div id="u1-vars-grid"></div>

            <div class="toolbar" style="margin-top:14px;">
              <strong style="font-size:0.84rem;">2. Restricciones Duras (Obligatorias)</strong>
              <button class="btn btn-secondary btn-sm" id="u1-add-hard">+ Restricción</button>
            </div>
            <div id="u1-hard-grid"></div>

            <div id="u1-goals-section" style="margin-top:14px;">
              <div class="toolbar">
                <strong style="font-size:0.84rem;">3. Metas (Restricciones Suaves con Desviaciones d⁻ y d⁺)</strong>
                <button class="btn btn-secondary btn-sm" id="u1-add-goal">+ Meta</button>
              </div>
              <div id="u1-goals-grid"></div>
              <p class="excel-hint">
                💡 <strong>Guía rápida:</strong> Al menos b (≥) → penaliza <strong>w⁻</strong>. No exceder b (≤) → penaliza <strong>w⁺</strong>. Exacta (=) → penaliza ambos.
              </p>
            </div>
          </div>
        </div>

        <div class="right-col">
          <div class="card solver-panel">
            <div class="card-header">
              <div>
                <h2 class="card-title">OpenSolver Integrado (U1)</h2>
                <p class="card-subtitle">Simplex Dos Fases + Branch &amp; Bound + Duales</p>
              </div>
            </div>

            <div class="field-group">
              <label class="field-label" for="u1-mode">Método de solución</label>
              <select id="u1-mode">
                <option value="goals_weighted">Programación por Metas Ponderadas</option>
                <option value="goals_lex">Programación por Metas Lexicográfica (P1 &gt;&gt; P2...)</option>
                <option value="lp_general">Programación Lineal / Entera General (sin metas)</option>
              </select>
            </div>

            <div class="field-group ${state.modelMode === 'lp_general' ? '' : 'hidden'}" id="u1-lp-sense-wrap">
              <label class="field-label" for="u1-lp-sense">Sentido de optimización (PL General)</label>
              <select id="u1-lp-sense">
                <option value="max">Maximizar Z</option>
                <option value="min">Minimizar Z</option>
              </select>
            </div>

            <div class="field-group ${state.modelMode !== 'lp_general' ? '' : 'hidden'}" style="margin-bottom:6px;">
              <label style="display:flex;align-items:center;gap:6px;font-size:0.81rem;cursor:pointer;">
                <input type="checkbox" id="u1-norm" ${state.normalizeGoals ? 'checked' : ''} style="width:auto;" />
                Normalizar metas (% respecto a |b|, recomendado si mezclan pesos y horas)
              </label>
            </div>

            <button class="btn btn-primary btn-solve-big" id="u1-solve-btn">▶ Resolver Modelo</button>
            <button class="btn btn-secondary btn-solve-big" id="u1-export-py" style="margin-top:8px;">🐍 Generar código Python completo (Colab)</button>
          </div>

          <div class="card" id="u1-results-card">
            <div class="card-header">
              <h2 class="card-title">Resultados del Modelo</h2>
            </div>
            <div id="u1-results-body">
              <p class="card-subtitle">Presiona <strong>▶ Resolver Modelo</strong> para obtener la solución óptima.</p>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('u1-mode').value = state.modelMode;
    document.getElementById('u1-lp-sense').value = state.lpSense;
    document.getElementById('u1-goals-section').classList.toggle('hidden', state.modelMode === 'lp_general');

    // Listeners primero (antes de renderizar resultados previos)
    document.getElementById('u1-mode').addEventListener('change', (e) => {
      state.modelMode = e.target.value;
      state.lastResult = null;
      render(rootEl);
    });
    document.getElementById('u1-lp-sense').addEventListener('change', (e) => {
      state.lpSense = e.target.value;
    });
    if (document.getElementById('u1-norm')) {
      document.getElementById('u1-norm').addEventListener('change', (e) => {
        state.normalizeGoals = e.target.checked;
        solveAndRender();
      });
    }
    document.getElementById('u1-add-var').addEventListener('click', () => {
      const used = new Set(state.variables.map((v) => v.name));
      let idx = 1;
      while (used.has(`x${idx}`)) idx++;
      state.variables.push({ name: `x${idx}`, desc: `Producto ${idx}`, type: 'continuous', obj: 0, min: 0, max: '' });
      state.lastResult = null;
      render(rootEl);
    });
    document.getElementById('u1-add-hard').addEventListener('click', () => {
      state.hardConstraints.push({
        name: `Restriccion_${state.hardConstraints.length + 1}`,
        coeffs: new Array(state.variables.length).fill(0),
        sign: '<=',
        rhs: 0
      });
      state.lastResult = null;
      render(rootEl);
    });
    document.getElementById('u1-add-goal').addEventListener('click', () => {
      state.goals.push({
        priority: state.goals.length + 1,
        name: `Meta_${state.goals.length + 1}`,
        coeffs: new Array(state.variables.length).fill(0),
        target: 0,
        wMinus: 1,
        wPlus: 0
      });
      state.lastResult = null;
      render(rootEl);
    });

    document.getElementById('u1-solve-btn').addEventListener('click', solveAndRender);
    document.getElementById('u1-export-py').addEventListener('click', showPythonSnippet);

    renderGrids();
    if (state.lastResult && state.lastResult.status === 'optimal' && state.lastResult.x && state.lastResult.x.length === state.variables.length) {
      renderResults(state.lastResult);
    } else {
      state.lastResult = null;
    }

    document.getElementById('u1-ex-weighted').addEventListener('click', () => {
      state = defaultState();
      render(rootEl);
      solveAndRender();
    });

    document.getElementById('u1-ex-lex').addEventListener('click', () => {
      state = {
        modelMode: 'goals_lex',
        lpSense: 'max',
        normalizeGoals: false,
        variables: [
          { name: 'x1', desc: 'Producto A', type: 'continuous', obj: 50, min: 0, max: '' },
          { name: 'x2', desc: 'Producto B', type: 'continuous', obj: 70, min: 0, max: '' }
        ],
        hardConstraints: [
          { name: 'Capacidad_Planta', coeffs: [1, 1], sign: '<=', rhs: 100 }
        ],
        goals: [
          { priority: 1, name: 'Demanda_Min_A', coeffs: [1, 0], target: 40, wMinus: 1, wPlus: 0 },
          { priority: 2, name: 'Utilidad_Obj', coeffs: [50, 70], target: 6200, wMinus: 1, wPlus: 0 },
          { priority: 3, name: 'Horas_Extra_Max', coeffs: [2, 4], target: 260, wMinus: 0, wPlus: 1 }
        ],
        lastResult: null
      };
      render(rootEl);
      solveAndRender();
    });

    document.getElementById('u1-ex-lp').addEventListener('click', () => {
      state = {
        modelMode: 'lp_general',
        lpSense: 'max',
        normalizeGoals: false,
        variables: [
          { name: 'x1', desc: 'Mesas', type: 'continuous', obj: 1200, min: 0, max: '' },
          { name: 'x2', desc: 'Sillas', type: 'continuous', obj: 450, min: 0, max: '' }
        ],
        hardConstraints: [
          { name: 'Madera_pies', coeffs: [12, 4], sign: '<=', rhs: 160 },
          { name: 'Horas_Carpinteria', coeffs: [6, 3], sign: '<=', rhs: 90 },
          { name: 'Min_Sillas', coeffs: [0, 1], sign: '>=', rhs: 6 }
        ],
        goals: [],
        lastResult: null
      };
      render(rootEl);
      solveAndRender();
    });
  }

  function renderGrids() {
    const varCols = [
      { key: 'name', label: 'Variable', type: 'text', width: '80px' },
      { key: 'desc', label: 'Descripción', type: 'text' },
      {
        key: 'type',
        label: 'Tipo',
        type: 'select',
        width: '105px',
        options: [
          { value: 'continuous', label: 'Continua' },
          { value: 'integer', label: 'Entera' },
          { value: 'binary', label: 'Binaria (0/1)' }
        ]
      },
      ...(state.modelMode === 'lp_general' ? [{ key: 'obj', label: 'Coef. Z', type: 'number', width: '85px' }] : []),
      { key: 'min', label: 'Mín', type: 'number', width: '68px' },
      { key: 'max', label: 'Máx', type: 'number', width: '68px' }
    ];

    IO2Grid.renderGrid(document.getElementById('u1-vars-grid'), {
      columns: varCols,
      rows: state.variables,
      onChange: (_r, key, _v, needsRerender) => {
        if (needsRerender) renderGrids();
        else if (key === 'name') renderConstraintAndGoalGrids();
      },
      onDeleteRow: state.variables.length > 1 ? (rIdx) => {
        state.variables.splice(rIdx, 1);
        state.hardConstraints.forEach((hc) => hc.coeffs.splice(rIdx, 1));
        state.goals.forEach((g) => g.coeffs.splice(rIdx, 1));
        state.lastResult = null;
        renderGrids();
      } : null
    });

    renderConstraintAndGoalGrids();
  }

  function renderConstraintAndGoalGrids() {

    const varCoeffCols = state.variables.map((v, idx) => ({
      key: `c_${idx}`,
      label: v.name || `x${idx + 1}`,
      type: 'number',
      width: '72px'
    }));

    const hardRows = state.hardConstraints.map((hc) => {
      const obj = { name: hc.name, sign: hc.sign, rhs: hc.rhs, _ref: hc };
      hc.coeffs.forEach((c, i) => (obj[`c_${i}`] = c));
      return obj;
    });

    IO2Grid.renderGrid(document.getElementById('u1-hard-grid'), {
      columns: [
        { key: 'name', label: 'Restricción', type: 'text', width: '130px' },
        ...varCoeffCols,
        { key: 'sign', label: 'Signo', type: 'select', width: '68px', options: ['<=', '>=', '=='] },
        { key: 'rhs', label: 'Lado Der.', type: 'number', width: '85px' }
      ],
      rows: hardRows,
      onChange: (rIdx, key, val, fullReload) => {
        if (fullReload) {
          hardRows.forEach((hr) => {
            hr._ref.name = hr.name;
            hr._ref.sign = hr.sign;
            hr._ref.rhs = Number(hr.rhs || 0);
            state.variables.forEach((_, i) => (hr._ref.coeffs[i] = Number(hr[`c_${i}`] || 0)));
          });
          renderGrids();
          return;
        }
        const hc = state.hardConstraints[rIdx];
        if (!hc) return;
        if (key.startsWith('c_')) hc.coeffs[Number(key.slice(2))] = Number(val || 0);
        else hc[key] = key === 'rhs' ? Number(val || 0) : val;
      },
      onDeleteRow: (rIdx) => {
        state.hardConstraints.splice(rIdx, 1);
        renderGrids();
      }
    });

    if (state.modelMode !== 'lp_general') {
      const goalRows = state.goals.map((g) => {
        const obj = { priority: g.priority, name: g.name, target: g.target, wMinus: g.wMinus, wPlus: g.wPlus, _ref: g };
        g.coeffs.forEach((c, i) => (obj[`c_${i}`] = c));
        return obj;
      });

      IO2Grid.renderGrid(document.getElementById('u1-goals-grid'), {
        columns: [
          ...(state.modelMode === 'goals_lex' ? [{ key: 'priority', label: 'Prior. P', type: 'number', width: '68px' }] : []),
          { key: 'name', label: 'Meta', type: 'text', width: '125px' },
          ...varCoeffCols,
          { key: 'target', label: 'Objetivo (b)', type: 'number', width: '90px' },
          { key: 'wMinus', label: 'Peso w⁻', type: 'number', width: '72px' },
          { key: 'wPlus', label: 'Peso w⁺', type: 'number', width: '72px' }
        ],
        rows: goalRows,
        onChange: (rIdx, key, val, fullReload) => {
          if (fullReload) {
            goalRows.forEach((gr) => {
              gr._ref.priority = Number(gr.priority || 1);
              gr._ref.name = gr.name;
              gr._ref.target = Number(gr.target || 0);
              gr._ref.wMinus = Number(gr.wMinus || 0);
              gr._ref.wPlus = Number(gr.wPlus || 0);
              state.variables.forEach((_, i) => (gr._ref.coeffs[i] = Number(gr[`c_${i}`] || 0)));
            });
            renderGrids();
            return;
          }
          const g = state.goals[rIdx];
          if (!g) return;
          if (key.startsWith('c_')) g.coeffs[Number(key.slice(2))] = Number(val || 0);
          else g[key] = key === 'name' ? val : Number(val || 0);
        },
        onDeleteRow: state.goals.length > 1 ? (rIdx) => {
          state.goals.splice(rIdx, 1);
          renderGrids();
        } : null
      });
    }
  }

  function solveAndRender() {
    syncCoeffLengths();
    let res;
    if (state.modelMode === 'lp_general') {
      const n = state.variables.length;
      const cons = state.hardConstraints.map((hc) => ({
        coeffs: hc.coeffs.slice(0, n),
        sign: hc.sign,
        rhs: Number(hc.rhs || 0)
      }));
      state.variables.forEach((v, j) => {
        if (Number(v.min || 0) > 0) {
          const c = new Array(n).fill(0); c[j] = 1;
          cons.push({ coeffs: c, sign: '>=', rhs: Number(v.min) });
        }
        if (v.max !== '' && v.max !== null && v.max !== undefined) {
          const c = new Array(n).fill(0); c[j] = 1;
          cons.push({ coeffs: c, sign: '<=', rhs: Number(v.max) });
        }
      });
      const lpRes = IO2Simplex.solveMILP({
        numVars: n,
        objCoeffs: state.variables.map((v) => Number(v.obj || 0)),
        sense: state.lpSense,
        varTypes: state.variables.map((v) => v.type),
        constraints: cons
      });
      if (lpRes.status !== 'optimal') {
        res = { mode: 'lp_general', status: lpRes.status };
      } else {
        const hardResults = state.hardConstraints.map((hc, idx) => {
          const used = hc.coeffs.reduce((acc, a, j) => acc + Number(a || 0) * lpRes.x[j], 0);
          const rhs = Number(hc.rhs || 0);
          const slack = hc.sign === '<=' ? rhs - used : (hc.sign === '>=' ? used - rhs : 0);
          const shadowPrice = lpRes.duals && lpRes.duals.length > idx ? lpRes.duals[idx] : null;
          return { name: hc.name, used, sign: hc.sign, rhs, slack, binding: Math.abs(slack) < 1e-5, shadowPrice };
        });
        res = { mode: 'lp_general', status: 'optimal', x: lpRes.x, objective: lpRes.objective, hardResults };
      }
    } else {
      const gpRes = IO2Simplex.solveGoalProgramming({
        variables: state.variables,
        hardConstraints: state.hardConstraints,
        goals: state.goals,
        mode: state.modelMode === 'goals_lex' ? 'lexicographic' : 'weighted',
        normalize: state.normalizeGoals
      });
      res = { ...gpRes, mode: state.modelMode };
    }

    state.lastResult = res;
    renderResults(res);
    if (global.IO2App) global.IO2App.saveToStorage();
  }

  function renderResults(res) {
    const body = document.getElementById('u1-results-body');
    if (!body) return;

    if (res.status !== 'optimal') {
      const msg = res.status === 'infeasible'
        ? 'El modelo es <strong>INFACTIBLE</strong>: tus restricciones duras se contradicen entre sí.'
        : 'El modelo es <strong>NO ACOTADO</strong>: faltan restricciones para limitar las variables.';
      body.innerHTML = `<div class="alert-box">${msg}</div>`;
      return;
    }

    const varRowsHtml = state.variables.map((v, i) => `
      <tr>
        <td><strong>${IO2Grid.escHtml(v.name)}</strong></td>
        <td>${IO2Grid.escHtml(v.desc)}</td>
        <td class="num"><strong>${res.x[i].toFixed(4).replace(/\.?0+$/, '')}</strong></td>
      </tr>
    `).join('');

    const showDuals = res.hardResults.some((hr) => hr.shadowPrice !== null);
    const hardRowsHtml = res.hardResults.map((hr) => `
      <tr>
        <td>${IO2Grid.escHtml(hr.name)}</td>
        <td class="num">${hr.used.toFixed(2)} ${hr.sign} ${hr.rhs}</td>
        <td class="num">${hr.slack.toFixed(2)}</td>
        ${showDuals ? `<td class="num">${hr.shadowPrice !== null ? hr.shadowPrice.toFixed(3) : '—'}</td>` : ''}
        <td>${hr.binding ? '<span class="status-pill status-warn">Activa</span>' : '<span class="status-pill status-ok">Holgura</span>'}</td>
      </tr>
    `).join('');

    let goalsHtml = '';
    let summaryInterp = '';
    if (res.mode !== 'lp_general') {
      const gRows = res.goalResults.map((gr) => {
        const badge = !gr.hasWeight
          ? '<span class="status-pill status-err">Sin peso (w=0)</span>'
          : (gr.met ? '<span class="status-pill status-ok">Cumplida</span>' : '<span class="status-pill status-warn">Desviación</span>');
        return `
        <tr>
          ${res.mode === 'goals_lex' ? `<td>P${gr.priority}</td>` : ''}
          <td>${IO2Grid.escHtml(gr.name)}</td>
          <td class="num">${gr.target.toFixed(2)}</td>
          <td class="num">${gr.achieved.toFixed(2)}</td>
          <td class="num">${gr.dMinus.toFixed(2)}</td>
          <td class="num">${gr.dPlus.toFixed(2)}</td>
          <td>${badge}</td>
        </tr>
      `;
      }).join('');

      const sinPeso = res.goalResults.filter((g) => !g.hasWeight).map((g) => g.name);
      const warnSinPeso = sinPeso.length > 0
        ? `<div class="alert-box" style="margin-bottom:8px;background:#fef3c7;border-left-color:#d97706;color:#78350f;"><strong>⚠️ Atención en ${sinPeso.join(', ')}:</strong> dejaste <strong>Peso w⁻ = 0</strong> y <strong>Peso w⁺ = 0</strong>. El modelo no penaliza desviaciones y se detiene en cualquier valor factible (Z* = 0). Asigna w⁻ &gt; 0 si quieres alcanzar al menos el objetivo, o w⁺ &gt; 0 si no quieres excederlo.</div>`
        : '';

      goalsHtml = `
        <h4 style="margin:10px 0 6px;font-size:0.86rem;">Cumplimiento de Metas</h4>
        ${warnSinPeso}
        <table class="result-table">
          <thead>
            <tr>
              ${res.mode === 'goals_lex' ? '<th>Prior.</th>' : ''}
              <th>Meta</th><th>Obj. (b)</th><th>Logrado</th><th>d⁻</th><th>d⁺</th><th>Estado</th>
            </tr>
          </thead>
          <tbody>${gRows}</tbody>
        </table>
      `;

      const incumplidas = res.goalResults.filter((g) => g.hasWeight && !g.met).map((g) => g.name);
      summaryInterp = sinPeso.length === res.goalResults.length
        ? 'Todas las metas tienen pesos en 0; asigna pesos mayores a cero en w⁻ o w⁺ para que el modelo optimice.'
        : (incumplidas.length === 0
          ? 'Se cumplieron <strong>todas las metas</strong> sin penalización respetando las restricciones duras.'
          : `No fue posible alcanzar el 100% en: <strong>${incumplidas.join(', ')}</strong> debido a las restricciones de capacidad.`);
    } else {
      summaryInterp = `Valor óptimo de la función objetivo: <strong>${res.objective.toFixed(4)}</strong>.`;
    }

    body.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-box"><div class="kpi-label">Estado</div><div class="kpi-value" style="font-size:0.95rem;">Óptimo</div></div>
        <div class="kpi-box"><div class="kpi-label">${res.mode === 'lp_general' ? 'Función Objetivo Z*' : 'Penalización Total Z*'}</div><div class="kpi-value">${res.objective.toFixed(3)}</div></div>
      </div>

      <h4 style="margin:8px 0 6px;font-size:0.86rem;">Variables de Decisión (Solución)</h4>
      <table class="result-table">
        <thead><tr><th>Var</th><th>Descripción</th><th>Valor Óptimo (Resultado)</th></tr></thead>
        <tbody>${varRowsHtml}</tbody>
      </table>

      ${goalsHtml}

      <h4 style="margin:8px 0 6px;font-size:0.86rem;">Restricciones Duras ${showDuals ? 'y Precios Sombra' : ''}</h4>
      <table class="result-table">
        <thead><tr><th>Restricción</th><th>Uso vs Límite</th><th>Holgura</th>${showDuals ? '<th>Precio Sombra</th>' : ''}<th>Estatus</th></tr></thead>
        <tbody>${hardRowsHtml}</tbody>
      </table>

      <div class="interpretation-box">
        <strong>Interpretación gerencial:</strong> ${summaryInterp}
      </div>
    `;
  }

  function showPythonSnippet() {
    syncCoeffLengths();
    const lines = [
      '!pip install -q pulp',
      'import pulp',
      '',
      `sense = ${state.modelMode === 'lp_general' && state.lpSense === 'max' ? 'pulp.LpMaximize' : 'pulp.LpMinimize'}`,
      'prob = pulp.LpProblem("Modelo_IO2", sense)',
      ''
    ];
    state.variables.forEach((v) => {
      const cat = v.type === 'integer' ? 'Integer' : (v.type === 'binary' ? 'Binary' : 'Continuous');
      const up = v.max !== '' && v.max !== null ? `, upBound=${Number(v.max)}` : '';
      lines.push(`${v.name} = pulp.LpVariable("${v.name}", lowBound=${Number(v.min || 0)}${up}, cat="${cat}")`);
    });
    lines.push('');
    lines.push('# Restricciones duras');
    state.hardConstraints.forEach((hc) => {
      const expr = state.variables.map((v, j) => `${Number(hc.coeffs[j] || 0)}*${v.name}`).join(' + ');
      lines.push(`prob += (${expr} ${hc.sign} ${Number(hc.rhs || 0)}, "${hc.name}")`);
    });

    if (state.modelMode === 'lp_general') {
      const obj = state.variables.map((v) => `${Number(v.obj || 0)}*${v.name}`).join(' + ');
      lines.push(`\nprob += (${obj})`);
      lines.push('prob.solve(pulp.PULP_CBC_CMD(msg=False))');
    } else {
      lines.push('\n# Metas y desviaciones');
      state.goals.forEach((g, i) => {
        lines.push(`dm_${i} = pulp.LpVariable("d_menos_${g.name}", lowBound=0)`);
        lines.push(`dp_${i} = pulp.LpVariable("d_mas_${g.name}", lowBound=0)`);
        const expr = state.variables.map((v, j) => `${Number(g.coeffs[j] || 0)}*${v.name}`).join(' + ');
        lines.push(`prob += (${expr} + dm_${i} - dp_${i} == ${Number(g.target || 0)}, "Meta_${g.name}")`);
      });
      if (state.modelMode === 'goals_weighted') {
        const objTerms = state.goals.map((g, i) => {
          const s = state.normalizeGoals && Math.abs(g.target) > 1e-9 ? Math.abs(g.target) : 1;
          return `${(g.wMinus / s).toFixed(6)}*dm_${i} + ${(g.wPlus / s).toFixed(6)}*dp_${i}`;
        });
        lines.push(`\nprob += (${objTerms.join(' + ')})`);
        lines.push('prob.solve(pulp.PULP_CBC_CMD(msg=False))');
      } else {
        const prios = [...new Set(state.goals.map((g) => Number(g.priority || 1)))].sort((a, b) => a - b);
        lines.push('\n# Resolución lexicográfica por prioridades');
        prios.forEach((p) => {
          const terms = state.goals
            .map((g, i) => (Number(g.priority || 1) === p ? `${g.wMinus}*dm_${i} + ${g.wPlus}*dp_${i}` : null))
            .filter(Boolean)
            .join(' + ');
          lines.push(`expr_p${p} = ${terms}`);
          lines.push(`prob.setObjective(expr_p${p})`);
          lines.push('prob.solve(pulp.PULP_CBC_CMD(msg=False))');
          lines.push(`prob += (expr_p${p} <= pulp.value(prob.objective) + 1e-6, "Fijar_P${p}")`);
        });
      }
    }

    lines.push('\nprint("Estado:", pulp.LpStatus[prob.status], "Z* =", pulp.value(prob.objective))');
    lines.push(`for v in [${state.variables.map((v) => v.name).join(', ')}]: print(v.name, "=", pulp.value(v))`);

    const code = lines.join('\n');
    const body = document.getElementById('u1-results-body');
    body.innerHTML = `
      <p class="card-subtitle">Script completo listo para pegar y ejecutar en <strong>Google Colab</strong> (<code>PuLP</code>):</p>
      <textarea id="u1-py-code" rows="13" style="font-family:monospace;font-size:0.76rem;">${IO2Grid.escHtml(code)}</textarea>
      <div class="toolbar" style="margin-top:8px;margin-bottom:0;">
        <button class="btn btn-primary btn-sm" id="u1-copy-py">📋 Copiar código</button>
        <button class="btn btn-secondary btn-sm" id="u1-back-res">Volver a resultados</button>
      </div>
    `;
    document.getElementById('u1-copy-py').addEventListener('click', () => {
      const ta = document.getElementById('u1-py-code');
      ta.select();
      if (navigator.clipboard) navigator.clipboard.writeText(ta.value).catch(() => {});
      if (global.IO2App) global.IO2App.showToast('Código Python copiado.');
    });
    document.getElementById('u1-back-res').addEventListener('click', () => {
      if (state.lastResult) renderResults(state.lastResult);
      else solveAndRender();
    });
  }

  function getExportSections() {
    const sections = [
      {
        title: 'U1 - Variables de Decision',
        headers: ['Variable', 'Descripcion', 'Tipo', 'Min', 'Max'],
        rows: state.variables.map((v) => [v.name, v.desc, v.type, v.min, v.max])
      },
      {
        title: 'U1 - Restricciones Duras',
        headers: ['Restriccion', ...state.variables.map((v) => v.name), 'Signo', 'RHS'],
        rows: state.hardConstraints.map((hc) => [hc.name, ...hc.coeffs, hc.sign, hc.rhs])
      }
    ];
    if (state.lastResult && state.lastResult.status === 'optimal') {
      sections.push({
        title: 'U1 - Solucion Optima',
        headers: ['Variable', 'Valor Optimo'],
        rows: state.variables.map((v, i) => [v.name, state.lastResult.x[i]])
      });
      if (state.lastResult.goalResults) {
        sections.push({
          title: 'U1 - Cumplimiento de Metas',
          headers: ['Prioridad', 'Meta', 'Objetivo', 'Logrado', 'd-', 'd+', 'Cumplida'],
          rows: state.lastResult.goalResults.map((g) => [g.priority, g.name, g.target, g.achieved, g.dMinus, g.dPlus, g.met ? 'Si' : 'No'])
        });
      }
    }
    return sections;
  }

  global.IO2Unit1 = {
    render,
    getState: () => state,
    setState: (s) => { state = Object.assign(defaultState(), s); },
    getExportSections
  };
})(window);
