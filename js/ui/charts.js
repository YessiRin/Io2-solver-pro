/**
 * Gráficos SVG interactivos (100% locales):
 * - Red interactiva con layout jerárquico izquierda->derecha y nodos arrastrables
 * - Árbol de decisión interactivo con ruta óptima resaltada
 * - Gráficas de líneas (Sensibilidad, Utilidad, Markov, Costos M/M/s)
 * - Exportación limpia a archivo SVG
 */
(function (global) {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs = {}, text = null) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    if (text !== null) el.textContent = text;
    return el;
  }

  function computeLayeredPositions(nodes, edges, directed, sourceHint, targetHint, W, H) {
    const pos = {};
    if (!directed || nodes.length <= 2) {
      const cx = W / 2, cy = H / 2, rad = Math.min(W, H) * 0.36;
      nodes.forEach((n, i) => {
        const ang = (2 * Math.PI * i) / Math.max(1, nodes.length) - Math.PI / 2;
        pos[n] = { x: Math.round(cx + rad * Math.cos(ang)), y: Math.round(cy + rad * Math.sin(ang)) };
      });
      return pos;
    }

    const inDeg = Object.fromEntries(nodes.map((n) => [n, 0]));
    const adj = Object.fromEntries(nodes.map((n) => [n, []]));
    edges.forEach((e) => {
      if (e.from !== e.to && adj[e.from] && inDeg[e.to] !== undefined) {
        adj[e.from].push(e.to);
        inDeg[e.to]++;
      }
    });

    const layer = {};
    const roots = sourceHint && nodes.includes(sourceHint)
      ? [sourceHint]
      : nodes.filter((n) => inDeg[n] === 0);
    if (roots.length === 0 && nodes.length > 0) roots.push(nodes[0]);

    const queue = [];
    roots.forEach((r) => { layer[r] = 0; queue.push(r); });

    let guard = 0;
    while (queue.length > 0 && guard < nodes.length * nodes.length * 2) {
      guard++;
      const u = queue.shift();
      for (const v of adj[u]) {
        if (layer[v] === undefined || (layer[u] + 1 > layer[v] && layer[u] + 1 < nodes.length)) {
          layer[v] = layer[u] + 1;
          queue.push(v);
        }
      }
    }

    let maxL = Math.max(0, ...Object.values(layer));
    nodes.forEach((n) => {
      if (layer[n] === undefined) layer[n] = Math.min(maxL, 1);
    });
    if (targetHint && nodes.includes(targetHint) && layer[targetHint] < maxL) {
      layer[targetHint] = maxL;
    }
    maxL = Math.max(1, ...Object.values(layer));

    const groups = {};
    nodes.forEach((n) => {
      const l = layer[n];
      groups[l] = groups[l] || [];
      groups[l].push(n);
    });

    const padX = 72;
    const padY = 52;
    Object.entries(groups).forEach(([lStr, list]) => {
      const l = Number(lStr);
      const x = padX + (l / maxL) * (W - 2 * padX);
      list.forEach((n, idx) => {
        const y = list.length === 1 ? H / 2 : padY + (idx / (list.length - 1)) * (H - 2 * padY);
        pos[n] = { x: Math.round(x), y: Math.round(y) };
      });
    });
    return pos;
  }

  function renderNetworkGraph(container, { nodes, edges, directed = true, nodePositions = {}, sourceHint = null, targetHint = null, highlightEdgeIndices = new Set(), highlightEdgeKeys = new Set(), highlightNodes = {}, edgeColorFn = null, edgeLabelFn = null }) {
    const W = 720;
    const H = 350;

    const missing = nodes.some((n) => !nodePositions[n]);
    if (missing) {
      const auto = computeLayeredPositions(nodes, edges, directed, sourceHint, targetHint, W, H);
      nodes.forEach((n) => { if (!nodePositions[n]) nodePositions[n] = auto[n]; });
    }

    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, xmlns: SVG_NS });
    const defs = svgEl('defs');

    function addMarker(id, color) {
      const m = svgEl('marker', { id, markerWidth: 9, markerHeight: 9, refX: 22, refY: 3.5, orient: 'auto' });
      m.appendChild(svgEl('path', { d: 'M0,0 L0,7 L8,3.5 z', fill: color }));
      defs.appendChild(m);
    }
    addMarker('arr-gray', '#94a3b8');
    addMarker('arr-red', '#dc2626');
    addMarker('arr-blue', '#2563eb');
    addMarker('arr-green', '#16a34a');
    svg.appendChild(defs);

    const edgesLayer = svgEl('g');
    const labelsLayer = svgEl('g');
    const nodesLayer = svgEl('g');
    svg.appendChild(edgesLayer);
    svg.appendChild(labelsLayer);
    svg.appendChild(nodesLayer);

    const edgeSet = new Set(edges.map((e) => `${e.from}->${e.to}`));
    const pairCounts = {};
    edges.forEach((e) => {
      const k = `${e.from}->${e.to}`;
      pairCounts[k] = (pairCounts[k] || 0) + 1;
    });

    function drawAll() {
      edgesLayer.innerHTML = '';
      labelsLayer.innerHTML = '';
      nodesLayer.innerHTML = '';
      const pairSeen = {};

      edges.forEach((e, idx) => {
        const p1 = nodePositions[e.from];
        const p2 = nodePositions[e.to];
        if (!p1 || !p2) return;

        const key = `${e.from}->${e.to}`;
        pairSeen[key] = (pairSeen[key] || 0) + 1;
        const dupOffset = pairCounts[key] > 1 ? (pairSeen[key] - (pairCounts[key] + 1) / 2) * 26 : 0;

        const revExists = directed && edgeSet.has(`${e.to}->${e.from}`);
        const isHi = highlightEdgeIndices.has(idx) || highlightEdgeKeys.has(key) || (!directed && highlightEdgeKeys.has(`${e.to}->${e.from}`));

        let color = isHi ? '#16a34a' : '#94a3b8';
        if (edgeColorFn) color = edgeColorFn(e, isHi, idx);

        const marker = color === '#dc2626' ? 'url(#arr-red)' : color === '#2563eb' ? 'url(#arr-blue)' : color === '#16a34a' ? 'url(#arr-green)' : 'url(#arr-gray)';

        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const curve = (revExists ? 24 : 0) + dupOffset;
        const mx = (p1.x + p2.x) / 2 + nx * curve;
        const my = (p1.y + p2.y) / 2 + ny * curve;

        const d = curve === 0 ? `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}` : `M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}`;
        edgesLayer.appendChild(svgEl('path', {
          d,
          fill: 'none',
          stroke: color,
          'stroke-width': isHi ? 3.2 : 1.7,
          ...(directed ? { 'marker-end': marker } : {})
        }));

        const lx = curve === 0 ? (p1.x + p2.x) / 2 : 0.25 * p1.x + 0.5 * mx + 0.25 * p2.x;
        const ly = curve === 0 ? (p1.y + p2.y) / 2 : 0.25 * p1.y + 0.5 * my + 0.25 * p2.y;
        const lblText = edgeLabelFn ? edgeLabelFn(e, idx) : String(e.weight ?? e.capacity ?? '');
        const boxW = Math.max(28, lblText.length * 7 + 10);
        labelsLayer.appendChild(svgEl('rect', { x: lx - boxW / 2, y: ly - 9, width: boxW, height: 17, rx: 4, fill: '#ffffff', 'fill-opacity': 0.92, stroke: '#e2e8f0' }));
        labelsLayer.appendChild(svgEl('text', { x: lx, y: ly + 4, 'text-anchor': 'middle', 'font-size': 10.5, 'font-weight': 700, fill: isHi ? '#111827' : '#475569' }, lblText));
      });

      nodes.forEach((n) => {
        const p = nodePositions[n];
        const g = svgEl('g', { style: 'cursor: grab;' });
        const fill = highlightNodes[n] || '#e0f2fe';
        const stroke = highlightNodes[n] ? '#111827' : '#0284c7';
        g.appendChild(svgEl('circle', { cx: p.x, cy: p.y, r: 19, fill, stroke, 'stroke-width': 2.2 }));
        g.appendChild(svgEl('text', { x: p.x, y: p.y + 4, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 700, fill: '#0f172a' }, n));

        let dragging = false;
        g.addEventListener('pointerdown', (ev) => {
          dragging = true;
          g.setPointerCapture(ev.pointerId);
        });
        g.addEventListener('pointermove', (ev) => {
          if (!dragging) return;
          const rect = svg.getBoundingClientRect();
          p.x = Math.max(24, Math.min(W - 24, ((ev.clientX - rect.left) / rect.width) * W));
          p.y = Math.max(24, Math.min(H - 24, ((ev.clientY - rect.top) / rect.height) * H));
          drawAll();
        });
        g.addEventListener('pointerup', () => { dragging = false; });

        nodesLayer.appendChild(g);
      });
    }

    drawAll();
    container.innerHTML = '';
    container.appendChild(svg);
  }

  function renderDecisionTreeSVG(container, root, { selectedNodeId, onSelectNode }) {
    let leafCounter = 0;
    const nodeCoords = {};
    const maxDepth = { val: 0 };

    function measure(node, depth) {
      maxDepth.val = Math.max(maxDepth.val, depth);
      if (!node.children || node.children.length === 0 || node.type === 'terminal') {
        const y = leafCounter * 58 + 42;
        leafCounter++;
        nodeCoords[node.id] = { depth, y };
        return y;
      }
      const ys = node.children.map((ch) => measure(ch.node, depth + 1));
      const y = (ys[0] + ys[ys.length - 1]) / 2;
      nodeCoords[node.id] = { depth, y };
      return y;
    }

    measure(root, 0);
    const height = Math.max(290, leafCounter * 58 + 40);
    const colGap = Math.max(155, Math.min(220, 680 / Math.max(1, maxDepth.val)));
    const width = Math.max(700, (maxDepth.val + 1) * colGap + 120);

    const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, xmlns: SVG_NS, style: `height:${Math.min(460, height)}px;` });

    function drawNode(node, isOptimalBranch) {
      const c = nodeCoords[node.id];
      const x = 60 + c.depth * colGap;
      const y = c.y;

      if (node.children && node.type !== 'terminal') {
        node.children.forEach((ch) => {
          const childC = nodeCoords[ch.node.id];
          const cx = 60 + childC.depth * colGap;
          const cy = childC.y;
          const optChild = isOptimalBranch && (node.type === 'chance' || node.bestChildId === ch.id);

          const stroke = optChild ? '#16a34a' : '#94a3b8';
          const sw = optChild ? 3 : 1.7;
          const midX = (x + cx) / 2;
          svg.appendChild(svgEl('path', {
            d: `M ${x} ${y} L ${midX - 10} ${cy} L ${cx} ${cy}`,
            fill: 'none', stroke, 'stroke-width': sw
          }));

          const pStr = node.type === 'chance' ? ` (p=${Number(ch.prob).toFixed(2).replace(/\.00$/, '')})` : '';
          const payStr = Number(ch.branchPayoff || 0) !== 0 ? ` [${ch.branchPayoff > 0 ? '+' : ''}${ch.branchPayoff}]` : '';
          svg.appendChild(svgEl('text', {
            x: midX, y: cy - 6, 'text-anchor': 'middle', 'font-size': 10.5,
            'font-weight': optChild ? 700 : 500, fill: optChild ? '#14532d' : '#334155'
          }, `${ch.branchLabel}${pStr}${payStr}`));

          drawNode(ch.node, optChild);
        });
      }

      const g = svgEl('g', { style: 'cursor:pointer;' });
      const selected = node.id === selectedNodeId;
      const border = selected ? '#f59e0b' : (isOptimalBranch ? '#16a34a' : '#334155');
      const bw = selected ? 3.2 : 2;

      if (node.type === 'decision') {
        g.appendChild(svgEl('rect', { x: x - 13, y: y - 13, width: 26, height: 26, rx: 3, fill: '#dbeafe', stroke: border, 'stroke-width': bw }));
      } else if (node.type === 'chance') {
        g.appendChild(svgEl('circle', { cx: x, cy: y, r: 14, fill: '#dcfce7', stroke: border, 'stroke-width': bw }));
      } else {
        g.appendChild(svgEl('polygon', { points: `${x - 11},${y} ${x + 11},${y - 12} ${x + 11},${y + 12}`, fill: '#fef3c7', stroke: border, 'stroke-width': bw }));
      }

      const valText = node.type === 'terminal' ? Number(node.payoff || 0).toFixed(1) : (node.evalValue !== undefined ? node.evalValue.toFixed(2) : '');
      g.appendChild(svgEl('text', { x, y: y - 18, 'text-anchor': 'middle', 'font-size': 10.5, 'font-weight': 700, fill: '#0f172a' }, node.label));
      if (valText !== '') {
        g.appendChild(svgEl('text', { x, y: y + 27, 'text-anchor': 'middle', 'font-size': 10.5, 'font-weight': 700, fill: '#15803d' }, `$${valText}`));
      }

      g.addEventListener('click', () => { if (onSelectNode) onSelectNode(node.id); });
      svg.appendChild(g);
    }

    drawNode(root, true);
    container.innerHTML = '';
    container.appendChild(svg);
  }

  function renderLineChart(container, { series, xValues, title = '', xLabel = '', yLabel = '' }) {
    const W = 640;
    const H = 260;
    const pad = { l: 56, r: 20, t: 36, b: 42 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const allY = series.flatMap((s) => s.values);
    let yMin = Math.min(...allY);
    let yMax = Math.max(...allY);
    if (Math.abs(yMax - yMin) < 1e-6) { yMin -= 1; yMax += 1; }
    const yMargin = (yMax - yMin) * 0.08;
    yMin -= yMargin;
    yMax += yMargin;

    const xMin = xValues[0];
    const xMax = xValues[xValues.length - 1] === xMin ? xMin + 1 : xValues[xValues.length - 1];

    const mapX = (x) => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
    const mapY = (y) => pad.t + ph - ((y - yMin) / (yMax - yMin)) * ph;

    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, xmlns: SVG_NS, style: 'width:100%;height:260px;' });
    svg.appendChild(svgEl('text', { x: W / 2, y: 17, 'text-anchor': 'middle', 'font-size': 12.2, 'font-weight': 700, fill: '#0f172a' }, title));

    for (let i = 0; i <= 4; i++) {
      const val = yMin + (i / 4) * (yMax - yMin);
      const y = mapY(val);
      svg.appendChild(svgEl('line', { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: '#e2e8f0' }));
      svg.appendChild(svgEl('text', { x: pad.l - 6, y: y + 4, 'text-anchor': 'end', 'font-size': 10, fill: '#64748b' }, Math.abs(val) >= 100 ? val.toFixed(0) : val.toFixed(2)));
    }

    const stepX = Math.max(1, Math.floor(xValues.length / 8));
    xValues.forEach((xv, idx) => {
      if (idx % stepX === 0 || idx === xValues.length - 1) {
        const x = mapX(xv);
        svg.appendChild(svgEl('text', { x, y: H - pad.b + 15, 'text-anchor': 'middle', 'font-size': 10, fill: '#64748b' }, String(xv)));
      }
    });

    svg.appendChild(svgEl('line', { x1: pad.l, y1: pad.t, x2: pad.l, y2: H - pad.b, stroke: '#64748b' }));
    svg.appendChild(svgEl('line', { x1: pad.l, y1: H - pad.b, x2: W - pad.r, y2: H - pad.b, stroke: '#64748b' }));
    svg.appendChild(svgEl('text', { x: W / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#334155' }, xLabel));

    const palette = ['#16a34a', '#2563eb', '#dc2626', '#d97706', '#7c3aed', '#0891b2'];
    series.forEach((s, si) => {
      const color = s.color || palette[si % palette.length];
      const pts = s.values.map((yv, i) => `${mapX(xValues[i])},${mapY(yv)}`).join(' ');
      svg.appendChild(svgEl('polyline', { points: pts, fill: 'none', stroke: color, 'stroke-width': 2.2, ...(s.dashed ? { 'stroke-dasharray': '5,4' } : {}) }));
      s.values.forEach((yv, i) => {
        if (xValues.length <= 25) {
          svg.appendChild(svgEl('circle', { cx: mapX(xValues[i]), cy: mapY(yv), r: 3, fill: color }));
        }
      });
    });

    let lx = pad.l + 8;
    series.forEach((s, si) => {
      const color = s.color || palette[si % palette.length];
      svg.appendChild(svgEl('rect', { x: lx, y: pad.t - 12, width: 9, height: 9, rx: 2, fill: color }));
      svg.appendChild(svgEl('text', { x: lx + 13, y: pad.t - 4, 'font-size': 10, fill: '#1e293b' }, s.name));
      lx += Math.max(82, s.name.length * 6.5 + 24);
    });

    container.innerHTML = '';
    container.appendChild(svg);
  }

  function exportSVG(container, filename) {
    const svg = container.querySelector('svg');
    if (!svg) return;
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(svg);
    IO2Grid.downloadFile(filename.endsWith('.svg') ? filename : `${filename}.svg`, xml, 'image/svg+xml;charset=utf-8;');
  }

  global.IO2Charts = { renderNetworkGraph, renderDecisionTreeSVG, renderLineChart, exportSVG };
})(window);
