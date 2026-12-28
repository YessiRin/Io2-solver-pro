/**
 * Algoritmos de Optimización de Redes (Unidad 2):
 * - Ruta más corta (Dijkstra / Bellman-Ford)
 * - Árbol de mínima expansión (Kruskal)
 * - Flujo máximo y corte mínimo (Edmonds-Karp)
 * - Flujo de costo mínimo (Successive Shortest Augmenting Path)
 */
(function (global) {
  function extractNodes(edges, extra = []) {
    const set = new Set();
    extra.forEach((n) => { if (n) set.add(String(n).trim()); });
    edges.forEach((e) => {
      if (e.from) set.add(String(e.from).trim());
      if (e.to) set.add(String(e.to).trim());
    });
    return [...set];
  }

  function shortestPath({ edges, source, target, directed = true }) {
    const nodes = extractNodes(edges, [source, target]);
    const list = [];
    edges.forEach((e) => {
      const u = String(e.from).trim();
      const v = String(e.to).trim();
      const w = Number(e.weight);
      list.push([u, v, w]);
      if (!directed) list.push([v, u, w]);
    });

    const dist = {};
    const prev = {};
    nodes.forEach((n) => { dist[n] = Infinity; prev[n] = null; });
    dist[source] = 0;

    for (let i = 0; i < nodes.length - 1; i++) {
      let updated = false;
      for (const [u, v, w] of list) {
        if (dist[u] !== Infinity && dist[u] + w < dist[v] - 1e-10) {
          dist[v] = dist[u] + w;
          prev[v] = u;
          updated = true;
        }
      }
      if (!updated) break;
    }

    for (const [u, v, w] of list) {
      if (dist[u] !== Infinity && dist[u] + w < dist[v] - 1e-9) {
        return { status: 'negative_cycle' };
      }
    }

    if (dist[target] === Infinity) {
      return { status: 'no_path', nodes, dist, prev };
    }

    const path = [];
    let cur = target;
    while (cur !== null) {
      path.unshift(cur);
      cur = prev[cur];
    }

    const pathEdges = [];
    for (let i = 0; i < path.length - 1; i++) {
      pathEdges.push([path[i], path[i + 1]]);
    }

    return { status: 'optimal', nodes, path, pathEdges, distance: dist[target], dist, prev };
  }

  function minimumSpanningTree({ edges }) {
    const nodes = extractNodes(edges);
    if (nodes.length === 0) return { status: 'disconnected', nodes: [], selected: [], totalWeight: 0 };

    const sorted = [...edges]
      .map((e, idx) => ({ from: String(e.from).trim(), to: String(e.to).trim(), weight: Number(e.weight), idx }))
      .sort((a, b) => a.weight - b.weight);

    const parent = {};
    nodes.forEach((n) => (parent[n] = n));
    function find(x) {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    }

    const selected = [];
    let totalWeight = 0;
    for (const e of sorted) {
      const ru = find(e.from);
      const rv = find(e.to);
      if (ru !== rv) {
        parent[ru] = rv;
        selected.push(e);
        totalWeight += e.weight;
      }
    }

    const connected = selected.length === nodes.length - 1;
    return { status: connected ? 'optimal' : 'disconnected', nodes, selected, totalWeight };
  }

  function maxFlow({ edges, source, sink }) {
    const nodes = extractNodes(edges, [source, sink]);
    const adj = {};
    nodes.forEach((n) => (adj[n] = []));

    const edgeRefs = [];
    edges.forEach((e, idx) => {
      const u = String(e.from).trim();
      const v = String(e.to).trim();
      const cap = Math.max(0, Number(e.capacity));
      const fwd = { to: v, cap, flow: 0, rev: null };
      const bwd = { to: u, cap: 0, flow: 0, rev: fwd };
      fwd.rev = bwd;
      adj[u].push(fwd);
      adj[v].push(bwd);
      edgeRefs.push({ idx, from: u, to: v, capacity: cap, ref: fwd });
    });

    let totalFlow = 0;
    while (true) {
      const parentEdge = {};
      const visited = new Set([source]);
      const queue = [source];

      while (queue.length > 0 && !visited.has(sink)) {
        const u = queue.shift();
        for (const ed of adj[u]) {
          if (!visited.has(ed.to) && ed.cap - ed.flow > 1e-9) {
            visited.add(ed.to);
            parentEdge[ed.to] = { from: u, edge: ed };
            queue.push(ed.to);
          }
        }
      }

      if (!visited.has(sink)) break;

      let push = Infinity;
      let cur = sink;
      while (cur !== source) {
        const { from, edge } = parentEdge[cur];
        push = Math.min(push, edge.cap - edge.flow);
        cur = from;
      }

      cur = sink;
      while (cur !== source) {
        const { from, edge } = parentEdge[cur];
        edge.flow += push;
        edge.rev.flow -= push;
        cur = from;
      }
      totalFlow += push;
    }

    const reachS = new Set([source]);
    const q2 = [source];
    while (q2.length > 0) {
      const u = q2.shift();
      for (const ed of adj[u]) {
        if (!reachS.has(ed.to) && ed.cap - ed.flow > 1e-9) {
          reachS.add(ed.to);
          q2.push(ed.to);
        }
      }
    }

    const minCutEdges = edgeRefs
      .filter((er) => reachS.has(er.from) && !reachS.has(er.to))
      .map((er) => ({ from: er.from, to: er.to, capacity: er.capacity }));

    const flows = edgeRefs.map((er) => ({
      idx: er.idx,
      from: er.from,
      to: er.to,
      flow: er.ref.flow,
      capacity: er.capacity,
      saturated: Math.abs(er.ref.flow - er.capacity) < 1e-7 && er.capacity > 0
    }));

    return { status: 'optimal', nodes, totalFlow, flows, minCutEdges, reachS: [...reachS] };
  }

  function minCostFlow({ edges, balances }) {
    const balanceSum = Object.values(balances).reduce((a, b) => a + Number(b || 0), 0);
    if (Math.abs(balanceSum) > 1e-6) {
      return { status: 'unbalanced', balanceSum };
    }

    const nodes = extractNodes(edges, Object.keys(balances));
    const SUPER_S = '__SUPER_SOURCE__';
    const SUPER_T = '__SUPER_SINK__';
    const allNodes = [...nodes, SUPER_S, SUPER_T];
    const adj = {};
    allNodes.forEach((n) => (adj[n] = []));

    function addArc(u, v, cap, cost) {
      const fwd = { to: v, cap, flow: 0, cost, rev: null };
      const bwd = { to: u, cap: 0, flow: 0, cost: -cost, rev: fwd };
      fwd.rev = bwd;
      adj[u].push(fwd);
      adj[v].push(bwd);
      return fwd;
    }

    const edgeRefs = edges.map((e, idx) => {
      const u = String(e.from).trim();
      const v = String(e.to).trim();
      const cap = Math.max(0, Number(e.capacity));
      const cost = Number(e.cost);
      return { idx, from: u, to: v, capacity: cap, cost, ref: addArc(u, v, cap, cost) };
    });

    let totalSupply = 0;
    for (const n of nodes) {
      const b = Number(balances[n] || 0);
      if (b > 1e-9) {
        addArc(SUPER_S, n, b, 0);
        totalSupply += b;
      } else if (b < -1e-9) {
        addArc(n, SUPER_T, -b, 0);
      }
    }

    let flowSent = 0;
    let totalCost = 0;

    while (flowSent < totalSupply - 1e-9) {
      const dist = {};
      const parent = {};
      const inQueue = {};
      allNodes.forEach((n) => { dist[n] = Infinity; parent[n] = null; inQueue[n] = false; });
      dist[SUPER_S] = 0;
      const queue = [SUPER_S];
      inQueue[SUPER_S] = true;

      let steps = 0;
      const maxSteps = allNodes.length * allNodes.length * 4;
      while (queue.length > 0 && steps < maxSteps) {
        steps++;
        const u = queue.shift();
        inQueue[u] = false;
        for (const ed of adj[u]) {
          if (ed.cap - ed.flow > 1e-9 && dist[u] + ed.cost < dist[ed.to] - 1e-10) {
            dist[ed.to] = dist[u] + ed.cost;
            parent[ed.to] = { from: u, edge: ed };
            if (!inQueue[ed.to]) {
              queue.push(ed.to);
              inQueue[ed.to] = true;
            }
          }
        }
      }

      if (steps >= maxSteps) return { status: 'negative_cycle' };
      if (dist[SUPER_T] === Infinity) break;

      let push = totalSupply - flowSent;
      let cur = SUPER_T;
      while (cur !== SUPER_S) {
        const { from, edge } = parent[cur];
        push = Math.min(push, edge.cap - edge.flow);
        cur = from;
      }

      cur = SUPER_T;
      while (cur !== SUPER_S) {
        const { from, edge } = parent[cur];
        edge.flow += push;
        edge.rev.flow -= push;
        cur = from;
      }

      flowSent += push;
      totalCost += push * dist[SUPER_T];
    }

    if (flowSent < totalSupply - 1e-5) {
      return { status: 'infeasible', flowSent, totalSupply };
    }

    const flows = edgeRefs.map((er) => ({
      idx: er.idx,
      from: er.from,
      to: er.to,
      flow: er.ref.flow,
      capacity: er.capacity,
      cost: er.cost,
      subtotal: er.ref.flow * er.cost
    }));

    return { status: 'optimal', nodes, totalCost, totalSupply, flows };
  }

  global.IO2Networks = { shortestPath, minimumSpanningTree, maxFlow, minCostFlow };
})(window);
