/**
 * Motor de Programación Lineal (Simplex Dos Fases), Entera Mixta (Branch & Bound)
 * y Programación por Metas (Ponderada y Lexicográfica).
 * Incluye cálculo de precios sombra (duales) en restricciones de PL continua.
 */
(function (global) {
  const EPS = 1e-8;

  function solveLP({ numVars, objCoeffs, sense = 'min', constraints = [] }) {
    const cMin = objCoeffs.map((v) => (sense === 'max' ? -Number(v) : Number(v)));

    // Normalizar restricciones para que rhs >= 0 y registrar si se invirtió el signo
    const normCons = constraints.map((con, origIdx) => {
      const coeffs = Array.from({ length: numVars }, (_, j) => Number(con.coeffs[j] || 0));
      let rhs = Number(con.rhs || 0);
      let sign = con.sign || '<=';
      let flipped = false;
      if (rhs < 0) {
        rhs = -rhs;
        flipped = true;
        for (let j = 0; j < numVars; j++) coeffs[j] = -coeffs[j];
        if (sign === '<=') sign = '>=';
        else if (sign === '>=') sign = '<=';
      }
      return { coeffs, sign, rhs, flipped, origIdx };
    });

    const m = normCons.length;
    if (m === 0) {
      for (let j = 0; j < numVars; j++) {
        if (cMin[j] < -EPS) return { status: 'unbounded', x: null, objective: null, duals: [] };
      }
      return { status: 'optimal', x: Array(numVars).fill(0), objective: 0, duals: [] };
    }

    let extraCount = 0;
    const colMeta = [];
    for (let j = 0; j < numVars; j++) colMeta.push({ type: 'decision', artificial: false });

    const rowExtra = normCons.map((con) => {
      const info = { slack: -1, surplus: -1, artificial: -1 };
      if (con.sign === '<=') {
        info.slack = numVars + extraCount++;
        colMeta.push({ type: 'slack', artificial: false });
      } else if (con.sign === '>=') {
        info.surplus = numVars + extraCount++;
        colMeta.push({ type: 'surplus', artificial: false });
        info.artificial = numVars + extraCount++;
        colMeta.push({ type: 'artificial', artificial: true });
      } else if (con.sign === '==' || con.sign === '=') {
        info.artificial = numVars + extraCount++;
        colMeta.push({ type: 'artificial', artificial: true });
      }
      return info;
    });

    const totalCols = numVars + extraCount;
    const tableau = [];
    const basis = [];

    for (let i = 0; i < m; i++) {
      const row = new Array(totalCols + 1).fill(0);
      for (let j = 0; j < numVars; j++) row[j] = normCons[i].coeffs[j];
      const info = rowExtra[i];
      if (info.slack >= 0) {
        row[info.slack] = 1;
        basis.push(info.slack);
      } else if (info.surplus >= 0) {
        row[info.surplus] = -1;
        row[info.artificial] = 1;
        basis.push(info.artificial);
      } else {
        row[info.artificial] = 1;
        basis.push(info.artificial);
      }
      row[totalCols] = normCons[i].rhs;
      tableau.push(row);
    }

    function pivot(tab, curBasis, leaveRow, enterCol) {
      const cols = tab[0].length - 1;
      const piv = tab[leaveRow][enterCol];
      for (let j = 0; j <= cols; j++) tab[leaveRow][j] /= piv;
      for (let i = 0; i < tab.length; i++) {
        if (i === leaveRow) continue;
        const factor = tab[i][enterCol];
        if (Math.abs(factor) <= 1e-13) continue;
        for (let j = 0; j <= cols; j++) {
          tab[i][j] -= factor * tab[leaveRow][j];
        }
      }
      curBasis[leaveRow] = enterCol;
    }

    function runSimplex(tab, curBasis, activeCols) {
      const rowsCount = tab.length - 1;
      const rhsCol = tab[0].length - 1;
      const maxIter = Math.max(500, (rowsCount + activeCols) * 30);
      const blandThreshold = (rowsCount + activeCols) * 3;

      for (let iter = 0; iter < maxIter; iter++) {
        const objRow = tab[rowsCount];
        let enter = -1;

        if (iter < blandThreshold) {
          let minVal = -EPS;
          for (let j = 0; j < activeCols; j++) {
            if (objRow[j] < minVal) {
              minVal = objRow[j];
              enter = j;
            }
          }
        } else {
          for (let j = 0; j < activeCols; j++) {
            if (objRow[j] < -EPS) {
              enter = j;
              break;
            }
          }
        }

        if (enter === -1) return 'optimal';

        let leave = -1;
        let minRatio = Infinity;
        for (let i = 0; i < rowsCount; i++) {
          const aij = tab[i][enter];
          if (aij > EPS) {
            const ratio = Math.max(0, tab[i][rhsCol]) / aij;
            if (ratio < minRatio - 1e-11 || (Math.abs(ratio - minRatio) <= 1e-11 && curBasis[i] < curBasis[leave])) {
              minRatio = ratio;
              leave = i;
            }
          }
        }

        if (leave === -1) return 'unbounded';
        pivot(tab, curBasis, leave, enter);
      }
      return 'optimal';
    }

    const hasArtificial = colMeta.some((c) => c.artificial);
    if (hasArtificial) {
      const obj1 = new Array(totalCols + 1).fill(0);
      for (let j = 0; j < totalCols; j++) {
        if (colMeta[j].artificial) obj1[j] = 1;
      }
      for (let i = 0; i < m; i++) {
        if (colMeta[basis[i]].artificial) {
          for (let j = 0; j <= totalCols; j++) obj1[j] -= tableau[i][j];
        }
      }
      tableau.push(obj1);
      const st1 = runSimplex(tableau, basis, totalCols);
      const phase1Val = -tableau[m][totalCols];
      tableau.pop();

      if (st1 !== 'optimal' || phase1Val > 1e-5) {
        return { status: 'infeasible', x: null, objective: null, duals: [] };
      }

      for (let i = tableau.length - 1; i >= 0; i--) {
        if (colMeta[basis[i]].artificial) {
          let swapped = false;
          for (let j = 0; j < totalCols; j++) {
            if (!colMeta[j].artificial && Math.abs(tableau[i][j]) > 1e-7) {
              pivot(tableau, basis, i, j);
              swapped = true;
              break;
            }
          }
          if (!swapped) {
            tableau.splice(i, 1);
            basis.splice(i, 1);
          }
        }
      }
    }

    const keepIdx = [];
    const oldToNew = {};
    for (let j = 0; j < totalCols; j++) {
      if (!colMeta[j].artificial) {
        oldToNew[j] = keepIdx.length;
        keepIdx.push(j);
      }
    }
    const cols2 = keepIdx.length;
    const tab2 = tableau.map((row) => {
      const r = keepIdx.map((idx) => row[idx]);
      r.push(row[totalCols]);
      return r;
    });
    const basis2 = basis.map((b) => oldToNew[b]);

    const obj2 = new Array(cols2 + 1).fill(0);
    for (let j = 0; j < numVars; j++) obj2[oldToNew[j]] = cMin[j];

    for (let i = 0; i < tab2.length; i++) {
      const cb = obj2[basis2[i]];
      if (Math.abs(cb) > 1e-13) {
        for (let j = 0; j <= cols2; j++) obj2[j] -= cb * tab2[i][j];
      }
    }
    tab2.push(obj2);

    const st2 = runSimplex(tab2, basis2, cols2);
    if (st2 === 'unbounded') return { status: 'unbounded', x: null, objective: null, duals: [] };

    const m2 = tab2.length - 1;
    const x = new Array(numVars).fill(0);
    for (let i = 0; i < m2; i++) {
      const bCol = basis2[i];
      if (bCol < numVars) x[bCol] = Math.max(0, tab2[i][cols2]);
    }
    const zMin = -tab2[m2][cols2];
    const objective = sense === 'max' ? -zMin : zMin;

    // Precios sombra (tasa de cambio del objetivo ante +1 unidad en RHS de la restricción)
    const duals = normCons.map((con, idx) => {
      const info = rowExtra[idx];
      let dMin = null;
      if (info.slack >= 0) {
        dMin = -tab2[m2][oldToNew[info.slack]];
      } else if (info.surplus >= 0) {
        dMin = tab2[m2][oldToNew[info.surplus]];
      }
      if (dMin === null) return null;
      if (con.flipped) dMin = -dMin;
      const dObj = sense === 'max' ? -dMin : dMin;
      return Math.abs(dObj) < 1e-9 ? 0 : dObj;
    });

    return { status: 'optimal', x, objective, duals };
  }

  function solveMILP({ numVars, objCoeffs, sense = 'min', varTypes = [], constraints = [] }) {
    const types = Array.from({ length: numVars }, (_, j) => varTypes[j] || 'continuous');
    const baseConstraints = constraints.map((c) => ({
      coeffs: c.coeffs.slice(0, numVars),
      sign: c.sign,
      rhs: c.rhs
    }));

    for (let j = 0; j < numVars; j++) {
      if (types[j] === 'binary') {
        const c = new Array(numVars).fill(0);
        c[j] = 1;
        baseConstraints.push({ coeffs: c, sign: '<=', rhs: 1 });
      }
    }

    const intIndices = [];
    for (let j = 0; j < numVars; j++) {
      if (types[j] === 'integer' || types[j] === 'binary') intIndices.push(j);
    }

    if (intIndices.length === 0) {
      return solveLP({ numVars, objCoeffs, sense, constraints: baseConstraints });
    }

    const isMax = sense === 'max';
    let bestSol = null;
    let bestObj = isMax ? -Infinity : Infinity;
    const stack = [baseConstraints];
    let nodes = 0;
    const MAX_NODES = 4000;

    while (stack.length > 0 && nodes < MAX_NODES) {
      nodes++;
      const curCons = stack.pop();
      const lp = solveLP({ numVars, objCoeffs, sense, constraints: curCons });
      if (lp.status !== 'optimal') {
        if (nodes === 1 && lp.status === 'unbounded') return lp;
        continue;
      }

      if (bestSol !== null) {
        if (isMax && lp.objective <= bestObj + 1e-6) continue;
        if (!isMax && lp.objective >= bestObj - 1e-6) continue;
      }

      let branchVar = -1;
      let bestDist = -1;
      for (const j of intIndices) {
        const frac = Math.abs(lp.x[j] - Math.round(lp.x[j]));
        if (frac > 1e-5 && frac > bestDist) {
          bestDist = frac;
          branchVar = j;
        }
      }

      if (branchVar === -1) {
        bestSol = lp.x.map((v, idx) => (intIndices.includes(idx) ? Math.round(v) : v));
        bestObj = lp.objective;
      } else {
        const val = lp.x[branchVar];
        const floorV = Math.floor(val);
        const ceilV = Math.ceil(val);

        const cLeft = new Array(numVars).fill(0);
        cLeft[branchVar] = 1;
        const cRight = new Array(numVars).fill(0);
        cRight[branchVar] = 1;

        stack.push([...curCons, { coeffs: cRight, sign: '>=', rhs: ceilV }]);
        stack.push([...curCons, { coeffs: cLeft, sign: '<=', rhs: floorV }]);
      }
    }

    if (!bestSol) return { status: 'infeasible', x: null, objective: null, duals: [] };
    return { status: 'optimal', x: bestSol, objective: bestObj, nodesExplored: nodes, duals: [] };
  }

  function solveGoalProgramming({ variables, hardConstraints, goals, mode = 'weighted', normalize = false }) {
    const n = variables.length;
    const gCount = goals.length;
    const totalVars = n + 2 * gCount;

    const varTypes = new Array(totalVars).fill('continuous');
    for (let j = 0; j < n; j++) varTypes[j] = variables[j].type || 'continuous';

    const baseConstraints = [];
    let boundCount = 0;
    for (let j = 0; j < n; j++) {
      const lb = Number(variables[j].min || 0);
      const ub = variables[j].max !== null && variables[j].max !== '' && variables[j].max !== undefined ? Number(variables[j].max) : null;
      if (lb > 0) {
        const c = new Array(totalVars).fill(0);
        c[j] = 1;
        baseConstraints.push({ coeffs: c, sign: '>=', rhs: lb });
        boundCount++;
      }
      if (ub !== null && !Number.isNaN(ub)) {
        const c = new Array(totalVars).fill(0);
        c[j] = 1;
        baseConstraints.push({ coeffs: c, sign: '<=', rhs: ub });
        boundCount++;
      }
    }

    const hardStartIdx = boundCount;
    for (const hc of hardConstraints) {
      const c = new Array(totalVars).fill(0);
      for (let j = 0; j < n; j++) c[j] = Number(hc.coeffs[j] || 0);
      baseConstraints.push({ coeffs: c, sign: hc.sign || '<=', rhs: Number(hc.rhs || 0) });
    }

    for (let i = 0; i < gCount; i++) {
      const c = new Array(totalVars).fill(0);
      for (let j = 0; j < n; j++) c[j] = Number(goals[i].coeffs[j] || 0);
      c[n + 2 * i] = 1;
      c[n + 2 * i + 1] = -1;
      baseConstraints.push({ coeffs: c, sign: '==', rhs: Number(goals[i].target || 0) });
    }

    const getEffWeights = (g) => {
      const scale = normalize && Math.abs(Number(g.target || 0)) > 1e-9 ? Math.abs(Number(g.target)) : 1;
      return {
        wm: Number(g.wMinus || 0) / scale,
        wp: Number(g.wPlus || 0) / scale
      };
    };

    let finalSol = null;
    const priorityLog = [];

    if (mode === 'weighted') {
      const obj = new Array(totalVars).fill(0);
      for (let i = 0; i < gCount; i++) {
        const { wm, wp } = getEffWeights(goals[i]);
        obj[n + 2 * i] = wm;
        obj[n + 2 * i + 1] = wp;
      }
      const res = solveMILP({ numVars: totalVars, objCoeffs: obj, sense: 'min', varTypes, constraints: baseConstraints });
      if (res.status !== 'optimal') return { status: res.status };
      finalSol = res;
    } else {
      const prios = [...new Set(goals.map((g) => Number(g.priority || 1)))].sort((a, b) => a - b);
      const curCons = [...baseConstraints];
      let lastRes = null;

      for (const p of prios) {
        const obj = new Array(totalVars).fill(0);
        goals.forEach((g, i) => {
          if (Number(g.priority || 1) === p) {
            const { wm, wp } = getEffWeights(g);
            obj[n + 2 * i] = wm;
            obj[n + 2 * i + 1] = wp;
          }
        });
        const res = solveMILP({ numVars: totalVars, objCoeffs: obj, sense: 'min', varTypes, constraints: curCons });
        if (res.status !== 'optimal') return { status: res.status, failedPriority: p };
        lastRes = res;
        priorityLog.push({ priority: p, z: res.objective });
        curCons.push({ coeffs: obj, sign: '<=', rhs: res.objective + 1e-6 });
      }
      finalSol = lastRes;
    }

    const xVals = finalSol.x.slice(0, n);
    const goalResults = goals.map((g, i) => {
      const achieved = g.coeffs.reduce((acc, a, j) => acc + Number(a || 0) * xVals[j], 0);
      const dMinus = finalSol.x[n + 2 * i];
      const dPlus = finalSol.x[n + 2 * i + 1];
      const { wm, wp } = getEffWeights(g);
      const penalty = wm * dMinus + wp * dPlus;
      const hasWeight = wm > 0 || wp > 0;
      return {
        name: g.name,
        priority: Number(g.priority || 1),
        target: Number(g.target || 0),
        achieved,
        dMinus,
        dPlus,
        penalty,
        hasWeight,
        met: hasWeight ? penalty < 1e-5 : Math.abs(achieved - Number(g.target || 0)) < 1e-5
      };
    });

    const hardResults = hardConstraints.map((hc, idx) => {
      const used = hc.coeffs.reduce((acc, a, j) => acc + Number(a || 0) * xVals[j], 0);
      const rhs = Number(hc.rhs || 0);
      const slack = hc.sign === '<=' ? rhs - used : (hc.sign === '>=' ? used - rhs : 0);
      const shadowPrice = finalSol.duals && finalSol.duals.length > hardStartIdx + idx ? finalSol.duals[hardStartIdx + idx] : null;
      return {
        name: hc.name,
        used,
        sign: hc.sign,
        rhs,
        slack,
        binding: Math.abs(slack) < 1e-5,
        shadowPrice
      };
    });

    return {
      status: 'optimal',
      x: xVals,
      objective: finalSol.objective,
      goalResults,
      hardResults,
      priorityLog
    };
  }

  global.IO2Simplex = { solveLP, solveMILP, solveGoalProgramming };
})(window);
