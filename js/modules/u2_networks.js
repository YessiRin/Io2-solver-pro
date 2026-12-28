/**
 * Módulo Unidad 2: Optimización de Redes
 * - Auto-sincronización de nodos para Flujo de Costo Mínimo
 * - Tabla completa de distancias desde origen (2.2)
 * - Formulación equivalente en Programación Lineal (Subtema 2.6)
 * - Descarga directa del diagrama SVG
 */
(function (global) {
  function defaultState() {
    return {
      subMode: 'shortest',
      directed: true,
      source: 'O',
      target: 'T',
      edges: [
        { from: 'O', to: 'A', weight: 2, capacity: 5, cost: 4 },
        { from: 'O', to: 'B', weight: 5, capacity: 7, cost: 6 },
        { from: 'O', to: 'C', weight: 4, capacity: 4, cost: 3 },
        { from: 'A', to: 'B', weight: 2, capacity: 1, cost: 2 },
        { from: 'A', to: 'D', weight: 7, capacity: 3, cost: 5 },
        { from: 'B', to: 'C', weight: 1, capacity: 2, cost: 1 },
        { from: 'B', to: 'D', weight: 4, capacity: 4, cost: 4 },
        { from: 'B', to: 'E', weight: 3, capacity: 5, cost: 3 },
        { from: 'C', to: 'E', weight: 4, capacity: 4, cost: 2 },
        { from: 'D', to: 'E', weight: 1, capacity: 1, cost: 1 },
        { from: 'D', to: 'T', weight: 5, capacity: 9, cost: 5 },
        { from: 'E', to: 'T', weight: 7, capacity: 6, cost: 4 }
      ],
      balances: [
        { node: 'O', balance: 7 },
        { node: 'A', balance: 0 },
        { node: 'B', balance: 0 },
        { node: 'C', balance: 0 },
        { node: 'D', balance: 0 },
        { node: 'E', balance: 0 },
        { node: 'T', balance: -7 }
      ],
      nodePositions: {},
      showLP26: false,
      lastResult: null
    };
  }

  let state = defaultState();

  function syncBalancesFromEdges() {
    const set = new Set();
    state.edges.forEach((e) => {
      if (e.from && e.from.trim()) set.add(e.from.trim());
      if (e.to && e.to.trim()) set.add(e.to.trim());
    });
    const curMap = Object.fromEntries(state.balances.map((b) => [b.node.trim(), Number(b.balance || 0)]));
    state.balances = [...set].map((n) => ({ node: n, balance: curMap[n] ?? 0 }));
  }

  function render(rootEl) {
    if (state.subMode === 'mincost') syncBalancesFromEdges();

    rootEl.innerHTML = `
      <div class="subtabs">
        <button class="subtab-btn ${state.subMode === 'shortest' ? 'active' : ''}" data-m="shortest">2.2 Ruta Más Corta</button>
        <button class="subtab-btn ${state.subMode === 'mst' ? 'active' : ''}" data-m="mst">2.3 Árbol Mín. Expansión</button>
        <button class="subtab-btn ${state.subMode === 'maxflow' ? 'active' : ''}" data-m="maxflow">2.4 Flujo Máximo</button>
        <button class="subtab-btn ${state.subMode === 'mincost' ? 'active' : ''}" data-m="mincost">2.5 Flujo Costo Mínimo</button>
      </div>

      <div class="unit-layout">
        <div class="left-col">
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Tabla de Arcos de la Red (estilo Excel)</h2>
                <p class="card-subtitle">Edita o pega arcos desde Excel. Los nodos se sincronizan automáticamente.</p>
              </div>
              <div class="toolbar" style="margin:0;">
                <button class="btn btn-secondary btn-sm" id="u2-add-edge">+ Arco</button>
                <button class="btn btn-secondary btn-sm" id="u2-reset">Restaurar ejemplo</button>
              </div>
            </div>
            <div id="u2-edges-grid"></div>

            <div id="u2-balances-wrap" class="${state.subMode === 'mincost' ? '' : 'hidden'}" style="margin-top:14px;">
              <div class="toolbar"><strong style="font-size:0.84rem;">Oferta (+) y Demanda (-) por Nodo (suma debe ser 0)</strong></div>
              <div id="u2-balances-grid"></div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Diagrama Interactivo de la Red</h2>
                <span class="card-subtitle">Arrastra cualquier nodo con el mouse para acomodar el grafo</span>
              </div>
              <div class="toolbar" style="margin:0;">
                <button class="btn btn-secondary btn-sm" id="u2-relayout">⟳ Reacomodar</button>
                <button class="btn btn-secondary btn-sm" id="u2-dl-svg">🖼 Descargar SVG</button>
              </div>
            </div>
            <div class="svg-stage" id="u2-svg-stage"></div>
          </div>
        </div>

        <div class="right-col">
          <div class="card solver-panel">
            <div class="card-header">
              <h2 class="card-title">Configuración de Red</h2>
            </div>

            <div class="field-row ${state.subMode === 'shortest' || state.subMode === 'maxflow' ? '' : 'hidden'}">
              <div class="field-group">
                <label class="field-label" for="u2-source">${state.subMode === 'maxflow' ? 'Nodo Fuente' : 'Nodo Origen'}</label>
                <input type="text" id="u2-source" value="${IO2Grid.escHtml(state.source)}" />
              </div>
              <div class="field-group">
                <label class="field-label" for="u2-target">${state.subMode === 'maxflow' ? 'Nodo Sumidero' : 'Nodo Destino'}</label>
                <input type="text" id="u2-target" value="${IO2Grid.escHtml(state.target)}" />
              </div>
            </div>

            <div class="field-group ${state.subMode === 'shortest' ? '' : 'hidden'}">
              <label class="field-label" for="u2-directed">Sentido de arcos</label>
              <select id="u2-directed">
                <option value="true">Red Dirigida (un solo sentido)</option>
                <option value="false">Red No Dirigida (doble sentido)</option>
              </select>
            </div>

            <button class="btn btn-primary btn-solve-big" id="u2-solve">▶ Resolver Red</button>
            <button class="btn btn-secondary btn-solve-big" id="u2-toggle-lp" style="margin-top:8px;">📐 Ver Formulación PL (Subtema 2.6)</button>
          </div>

          <div class="card">
            <div class="card-header"><h2 class="card-title">Resultados de la Red</h2></div>
            <div id="u2-results-body"></div>
          </div>
        </div>
      </div>
    `;

    if (document.getElementById('u2-directed')) {
      document.getElementById('u2-directed').value = String(state.directed);
      document.getElementById('u2-directed').addEventListener('change', (e) => {
        state.directed = e.target.value === 'true';
        state.nodePositions = {};
        solveAndRender();
      });
    }

    rootEl.querySelectorAll('.subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.subMode = btn.dataset.m;
        state.showLP26 = false;
        render(rootEl);
      });
    });

    document.getElementById('u2-source').addEventListener('input', (e) => { state.source = e.target.value.trim(); });
    document.getElementById('u2-target').addEventListener('input', (e) => { state.target = e.target.value.trim(); });
    document.getElementById('u2-add-edge').addEventListener('click', () => {
      state.edges.push({ from: 'A', to: 'B', weight: 1, capacity: 5, cost: 1 });
      renderEdgeGrid();
      if (state.subMode === 'mincost') { syncBalancesFromEdges(); renderBalancesGrid(); }
    });
    document.getElementById('u2-reset').addEventListener('click', () => {
      state = defaultState();
      render(rootEl);
    });
    document.getElementById('u2-relayout').addEventListener('click', () => {
      state.nodePositions = {};
      solveAndRender();
    });
    document.getElementById('u2-dl-svg').addEventListener('click', () => {
      IO2Charts.exportSVG(document.getElementById('u2-svg-stage'), `red_${state.subMode}`);
    });
    document.getElementById('u2-toggle-lp').addEventListener('click', () => {
      state.showLP26 = !state.showLP26;
      if (state.showLP26) renderLPFormulation();
      else solveAndRender();
    });
    document.getElementById('u2-solve').addEventListener('click', () => {
      state.showLP26 = false;
      if (state.subMode === 'mincost') { syncBalancesFromEdges(); renderBalancesGrid(); }
      solveAndRender();
    });

    renderEdgeGrid();
    if (state.subMode === 'mincost') renderBalancesGrid();
    solveAndRender();
  }

  function renderEdgeGrid() {
    const cols = [
      { key: 'from', label: 'Origen', type: 'text', width: '80px' },
      { key: 'to', label: 'Destino', type: 'text', width: '80px' }
    ];
    if (state.subMode === 'shortest' || state.subMode === 'mst') {
      cols.push({ key: 'weight', label: 'Distancia / Peso', type: 'number' });
    } else if (state.subMode === 'maxflow') {
      cols.push({ key: 'capacity', label: 'Capacidad', type: 'number' });
    } else {
      cols.push({ key: 'capacity', label: 'Capacidad', type: 'number' });
      cols.push({ key: 'cost', label: 'Costo Unit.', type: 'number' });
    }

    IO2Grid.renderGrid(document.getElementById('u2-edges-grid'), {
      columns: cols,
      rows: state.edges,
      onAddRows: (count) => {
        for (let i = 0; i < count; i++) state.edges.push({ from: '', to: '', weight: 0, capacity: 0, cost: 0 });
      },
      onChange: (_r, key, _v, fullReload) => {
        if (fullReload) renderEdgeGrid();
        if (state.subMode === 'mincost' && (fullReload || key === 'from' || key === 'to')) {
          syncBalancesFromEdges();
          renderBalancesGrid();
        }
      },
      onDeleteRow: state.edges.length > 1 ? (idx) => {
        state.edges.splice(idx, 1);
        renderEdgeGrid();
        if (state.subMode === 'mincost') { syncBalancesFromEdges(); renderBalancesGrid(); }
      } : null
    });
  }

  function renderBalancesGrid() {
    IO2Grid.renderGrid(document.getElementById('u2-balances-grid'), {
      columns: [
        { key: 'node', label: 'Nodo', type: 'text' },
        { key: 'balance', label: 'Balance (+ Oferta / - Demanda)', type: 'number' }
      ],
      rows: state.balances,
      onChange: () => {}
    });
  }

  function renderLPFormulation() {
    const cleanEdges = state.edges.filter((e) => e.from && e.to);
    const nodes = [...new Set(cleanEdges.flatMap((e) => [e.from.trim(), e.to.trim()]))];
    const body = document.getElementById('u2-results-body');
    const lines = [];

    if (state.subMode === 'shortest') {
      lines.push(`Minimizar Z = ${cleanEdges.map((e) => `${e.weight}·x(${e.from},${e.to})`).join(' + ')}`);
      lines.push('\nSujeto a conservación de flujo (1 unidad de ' + state.source + ' a ' + state.target + '):');
      nodes.forEach((n) => {
        const rhs = n === state.source ? 1 : (n === state.target ? -1 : 0);
        const out = cleanEdges.filter((e) => e.from.trim() === n).map((e) => `+x(${e.from},${e.to})`);
        const inn = cleanEdges.filter((e) => e.to.trim() === n).map((e) => `-x(${e.from},${e.to})`);
        lines.push(`  [${n}]: ${[...out, ...inn].join(' ') || '0'} = ${rhs}`);
      });
      lines.push('  x(i,j) >= 0');
    } else if (state.subMode === 'maxflow') {
      const outS = cleanEdges.filter((e) => e.from.trim() === state.source).map((e) => `x(${e.from},${e.to})`);
      lines.push(`Maximizar F = ${outS.join(' + ')}`);
      lines.push('\nSujeto a conservación en nodos intermedios y capacidades:');
      nodes.filter((n) => n !== state.source && n !== state.target).forEach((n) => {
        const inn = cleanEdges.filter((e) => e.to.trim() === n).map((e) => `+x(${e.from},${e.to})`);
        const out = cleanEdges.filter((e) => e.from.trim() === n).map((e) => `-x(${e.from},${e.to})`);
        lines.push(`  [${n}]: ${[...inn, ...out].join(' ') || '0'} = 0`);
      });
      cleanEdges.forEach((e) => lines.push(`  0 <= x(${e.from},${e.to}) <= ${e.capacity}`));
    } else if (state.subMode === 'mincost') {
      lines.push(`Minimizar Z = ${cleanEdges.map((e) => `${e.cost}·x(${e.from},${e.to})`).join(' + ')}`);
      lines.push('\nSujeto a balances (Salida - Entrada = Balance):');
      const balMap = Object.fromEntries(state.balances.map((b) => [b.node.trim(), Number(b.balance || 0)]));
      nodes.forEach((n) => {
        const out = cleanEdges.filter((e) => e.from.trim() === n).map((e) => `+x(${e.from},${e.to})`);
        const inn = cleanEdges.filter((e) => e.to.trim() === n).map((e) => `-x(${e.from},${e.to})`);
        lines.push(`  [${n}]: ${[...out, ...inn].join(' ') || '0'} = ${balMap[n] ?? 0}`);
      });
      cleanEdges.forEach((e) => lines.push(`  0 <= x(${e.from},${e.to}) <= ${e.capacity}`));
    } else {
      lines.push('Nota: El Árbol de Mínima Expansión (MST) se resuelve eficientemente con Kruskal / Prim; su formulación en PL entera requiere restricciones de eliminación de subciclos.');
    }

    body.innerHTML = `
      <p class="card-subtitle">Formulación en Programación Lineal (Subtema 2.6):</p>
      <textarea rows="12" readonly style="font-family:monospace;font-size:0.77rem;">${IO2Grid.escHtml(lines.join('\n'))}</textarea>
      <button class="btn btn-secondary btn-sm" style="margin-top:6px;" id="u2-back-res">Volver a resultados</button>
    `;
    document.getElementById('u2-back-res').addEventListener('click', () => {
      state.showLP26 = false;
      solveAndRender();
    });
  }

  function solveAndRender() {
    const stage = document.getElementById('u2-svg-stage');
    const body = document.getElementById('u2-results-body');
    const cleanEdges = state.edges.filter((e) => e.from && e.to);

    if (state.subMode === 'shortest') {
      const res = IO2Networks.shortestPath({ edges: cleanEdges, source: state.source, target: state.target, directed: state.directed });
      state.lastResult = res;
      if (res.status !== 'optimal') {
        body.innerHTML = `<div class="alert-box">${res.status === 'negative_cycle' ? 'Se detectó un ciclo negativo.' : `No existe camino entre ${state.source} y ${state.target}.`}</div>`;
        return;
      }
      const hi = new Set(res.pathEdges.map(([u, v]) => `${u}->${v}`));
      const nodeColors = {};
      res.path.forEach((n) => (nodeColors[n] = '#fef08a'));
      nodeColors[state.source] = '#86efac';
      nodeColors[state.target] = '#fecaca';

      IO2Charts.renderNetworkGraph(stage, {
        nodes: res.nodes, edges: cleanEdges, directed: state.directed,
        nodePositions: state.nodePositions, sourceHint: state.source, targetHint: state.target,
        highlightEdgeKeys: hi, highlightNodes: nodeColors,
        edgeLabelFn: (e) => String(e.weight)
      });

      const allDists = res.nodes.map((n) => `
        <tr><td><strong>${IO2Grid.escHtml(n)}</strong></td><td class="num">${res.dist[n] === Infinity ? '∞' : res.dist[n]}</td><td>${res.prev[n] ?? '—'}</td></tr>
      `).join('');

      body.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-label">Distancia / Costo Mínimo</div><div class="kpi-value">${res.distance}</div></div>
        </div>
        <div class="interpretation-box" style="margin-bottom:10px;">
          <strong>Ruta óptima:</strong> ${res.path.map(IO2Grid.escHtml).join(' → ')}
        </div>
        <h4 style="margin:6px 0;font-size:0.84rem;">Distancias mínimas desde ${IO2Grid.escHtml(state.source)}</h4>
        <table class="result-table">
          <thead><tr><th>Nodo</th><th>Distancia</th><th>Predecesor</th></tr></thead>
          <tbody>${allDists}</tbody>
        </table>
      `;
    } else if (state.subMode === 'mst') {
      const res = IO2Networks.minimumSpanningTree({ edges: cleanEdges });
      state.lastResult = res;
      const hiIdx = new Set(res.selected.map((e) => e.idx));
      IO2Charts.renderNetworkGraph(stage, {
        nodes: res.nodes, edges: cleanEdges, directed: false,
        nodePositions: state.nodePositions, highlightEdgeIndices: hiIdx,
        edgeLabelFn: (e) => String(e.weight)
      });

      if (res.status !== 'optimal') {
        body.innerHTML = `<div class="alert-box">La red está desconectada; no puede formar un árbol único que cubra todos los nodos.</div>`;
        return;
      }
      body.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-label">Costo Total del Árbol</div><div class="kpi-value">${res.totalWeight}</div></div>
          <div class="kpi-box"><div class="kpi-label">Arcos seleccionados</div><div class="kpi-value">${res.selected.length}</div></div>
        </div>
        <table class="result-table">
          <thead><tr><th>Enlace</th><th>Peso</th></tr></thead>
          <tbody>${res.selected.map((e) => `<tr><td>${IO2Grid.escHtml(e.from)} — ${IO2Grid.escHtml(e.to)}</td><td class="num">${e.weight}</td></tr>`).join('')}</tbody>
        </table>
      `;
    } else if (state.subMode === 'maxflow') {
      const res = IO2Networks.maxFlow({ edges: cleanEdges, source: state.source, sink: state.target });
      state.lastResult = res;
      IO2Charts.renderNetworkGraph(stage, {
        nodes: res.nodes, edges: cleanEdges, directed: true,
        nodePositions: state.nodePositions, sourceHint: state.source, targetHint: state.target,
        highlightNodes: { [state.source]: '#86efac', [state.target]: '#fecaca' },
        edgeColorFn: (_e, _hi, idx) => {
          const info = res.flows[idx];
          if (!info) return '#94a3b8';
          if (info.saturated) return '#dc2626';
          return info.flow > 0 ? '#2563eb' : '#cbd5e1';
        },
        edgeLabelFn: (_e, idx) => {
          const info = res.flows[idx];
          return info ? `${info.flow}/${info.capacity}` : '';
        }
      });

      body.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-label">Flujo Máximo</div><div class="kpi-value">${res.totalFlow}</div></div>
          <div class="kpi-box"><div class="kpi-label">Arcos en Corte Mínimo</div><div class="kpi-value">${res.minCutEdges.length}</div></div>
        </div>
        <table class="result-table">
          <thead><tr><th>Arco</th><th>Flujo / Cap.</th><th>Estado</th></tr></thead>
          <tbody>${res.flows.map((f) => `<tr><td>${IO2Grid.escHtml(f.from)} → ${IO2Grid.escHtml(f.to)}</td><td class="num">${f.flow} / ${f.capacity}</td><td>${f.saturated ? '<span class="status-pill status-err">Saturado</span>' : 'Holgura'}</td></tr>`).join('')}</tbody>
        </table>
        <div class="interpretation-box">
          <strong>Cuello de botella (Corte Mínimo):</strong> ${res.minCutEdges.map((c) => `${c.from}→${c.to} (${c.capacity})`).join(', ') || 'Ninguno'}
        </div>
      `;
    } else {
      const balMap = Object.fromEntries(state.balances.map((b) => [b.node.trim(), Number(b.balance || 0)]));
      const res = IO2Networks.minCostFlow({ edges: cleanEdges, balances: balMap });
      state.lastResult = res;

      if (res.status === 'unbalanced') {
        body.innerHTML = `<div class="alert-box">La suma de ofertas y demandas es <strong>${res.balanceSum}</strong>; debe ser <strong>0</strong>. Ajusta los balances.</div>`;
        return;
      }
      if (res.status === 'negative_cycle') {
        body.innerHTML = `<div class="alert-box">Se detectó un ciclo de costo negativo en la red.</div>`;
        return;
      }
      if (res.status === 'infeasible') {
        body.innerHTML = `<div class="alert-box">Red infactible: las capacidades solo permiten enviar ${res.flowSent} de ${res.totalSupply} unidades requeridas.</div>`;
        return;
      }

      const activeFlows = res.flows.filter((f) => f.flow > 0);
      const hiIdx = new Set(activeFlows.map((f) => f.idx));
      IO2Charts.renderNetworkGraph(stage, {
        nodes: res.nodes, edges: cleanEdges, directed: true,
        nodePositions: state.nodePositions, highlightEdgeIndices: hiIdx,
        edgeLabelFn: (_e, idx) => {
          const f = res.flows[idx];
          return f ? `${f.flow} ($${f.cost})` : '';
        }
      });

      body.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-label">Costo Total Mínimo</div><div class="kpi-value">$${res.totalCost.toFixed(2)}</div></div>
          <div class="kpi-box"><div class="kpi-label">Flujo Total</div><div class="kpi-value">${res.totalSupply}</div></div>
        </div>
        <table class="result-table">
          <thead><tr><th>Arco</th><th>Envío</th><th>Costo Unit.</th><th>Subtotal</th></tr></thead>
          <tbody>${activeFlows.map((f) => `<tr><td>${IO2Grid.escHtml(f.from)} → ${IO2Grid.escHtml(f.to)}</td><td class="num">${f.flow}</td><td class="num">$${f.cost}</td><td class="num">$${f.subtotal.toFixed(2)}</td></tr>`).join('')}</tbody>
        </table>
      `;
    }
    if (global.IO2App) global.IO2App.saveToStorage();
  }

  function getExportSections() {
    return [
      {
        title: `U2 - Arcos (${state.subMode})`,
        headers: ['Origen', 'Destino', 'Peso', 'Capacidad', 'Costo'],
        rows: state.edges.map((e) => [e.from, e.to, e.weight, e.capacity, e.cost])
      }
    ];
  }

  global.IO2Unit2 = {
    render,
    getState: () => state,
    setState: (s) => { state = Object.assign(defaultState(), s); },
    getExportSections
  };
})(window);
