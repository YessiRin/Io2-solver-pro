/**
 * Teoría de Decisiones (Unidad 3):
 * - Criterios bajo incertidumbre y riesgo + VEIP
 * - Teoría de Utilidad Exponencial con estabilización log-sum-exp
 * - Análisis de sensibilidad 1-vía en matrices y árboles
 * - Evaluación (Rollback) de Árboles de Decisión
 */
(function (global) {
  function evaluatePayoffMatrix({ alternatives, states, payoffs, problemType = 'profit', alpha = 0.6, probs = null, riskTolerance = 150 }) {
    const nEst = states.length;
    const isProfit = problemType === 'profit';

    const rowMax = payoffs.map((row) => Math.max(...row));
    const rowMin = payoffs.map((row) => Math.min(...row));
    const rowAvg = payoffs.map((row) => row.reduce((a, b) => a + b, 0) / nEst);

    const optVals = isProfit ? rowMax : rowMin;
    const pesVals = isProfit ? rowMin : rowMax;
    const hurwiczVals = optVals.map((o, i) => alpha * o + (1 - alpha) * pesVals[i]);

    const bestIdx = (arr, maxMode) => arr.reduce((bi, v, i) => (maxMode ? (v > arr[bi] ? i : bi) : (v < arr[bi] ? i : bi)), 0);

    const colBest = Array.from({ length: nEst }, (_, j) => {
      const col = payoffs.map((r) => r[j]);
      return isProfit ? Math.max(...col) : Math.min(...col);
    });
    const regretMatrix = payoffs.map((row) =>
      row.map((val, j) => (isProfit ? colBest[j] - val : val - colBest[j]))
    );
    const maxRegret = regretMatrix.map((row) => Math.max(...row));

    const criteria = [
      { name: isProfit ? 'Maximax (Optimista)' : 'Minimin (Optimista)', bestIndex: bestIdx(optVals, isProfit), values: optVals },
      { name: isProfit ? 'Maximin / Wald (Pesimista)' : 'Minimax (Pesimista)', bestIndex: bestIdx(pesVals, isProfit), values: pesVals },
      { name: `Hurwicz (α = ${alpha})`, bestIndex: bestIdx(hurwiczVals, isProfit), values: hurwiczVals },
      { name: 'Laplace (Equiprobable)', bestIndex: bestIdx(rowAvg, isProfit), values: rowAvg },
      { name: 'Savage (Minimax Arrepentimiento)', bestIndex: bestIdx(maxRegret, false), values: maxRegret }
    ];

    let risk = null;
    if (probs && probs.length === nEst) {
      const sumP = probs.reduce((a, b) => a + b, 0);
      if (Math.abs(sumP - 1) > 1e-4) {
        return { error: `Las probabilidades deben sumar 1.0 (actualmente suman ${sumP.toFixed(4)}).` };
      }
      const emv = payoffs.map((row) => row.reduce((acc, v, j) => acc + v * probs[j], 0));
      const emvBestIdx = bestIdx(emv, isProfit);
      const vecip = colBest.reduce((acc, b, j) => acc + b * probs[j], 0);
      const veip = isProfit ? vecip - emv[emvBestIdx] : emv[emvBestIdx] - vecip;

      criteria.push({ name: 'Valor Esperado (Riesgo)', bestIndex: emvBestIdx, values: emv });

      let utilityRows = null;
      if (isProfit && riskTolerance > 0) {
        utilityRows = payoffs.map((row, i) => {
          // Estabilización log-sum-exp para evitar underflow cuando x >> R
          const ratios = row.map((x) => -x / riskTolerance);
          const m = Math.max(...ratios);
          let sumExp = 0;
          for (let j = 0; j < nEst; j++) {
            if (probs[j] > 0) sumExp += probs[j] * Math.exp(ratios[j] - m);
          }
          const logExpectNeg = m + Math.log(sumExp);
          const ce = -riskTolerance * logExpectNeg;
          const eu = 1 - Math.exp(logExpectNeg);
          return {
            alternative: alternatives[i],
            emv: emv[i],
            eu,
            ce,
            riskPremium: emv[i] - ce
          };
        });
      }

      risk = { emv, emvBestIdx, vecip, veip, utilityRows };
    }

    return { criteria, regretMatrix, maxRegret, risk };
  }

  /**
   * Análisis de sensibilidad 1-vía sobre la probabilidad p_targetIdx de una matriz.
   */
  function matrixSensitivity({ alternatives, payoffs, probs, targetIdx, problemType = 'profit', steps = 40 }) {
    const isProfit = problemType === 'profit';
    const restSum = probs.reduce((acc, p, j) => (j === targetIdx ? acc : acc + p), 0);
    const pGrid = Array.from({ length: steps + 1 }, (_, k) => Number((k / steps).toFixed(3)));

    const series = alternatives.map((alt, i) => {
      const vals = pGrid.map((pVal) => {
        const rem = 1 - pVal;
        return payoffs[i].reduce((acc, pay, j) => {
          if (j === targetIdx) return acc + pay * pVal;
          const pj = restSum > 1e-9 ? (probs[j] / restSum) * rem : rem / (probs.length - 1);
          return acc + pay * pj;
        }, 0);
      });
      return { name: alt, values: vals };
    });

    // Detectar cambios de alternativa ganadora
    const transitions = [];
    let prevBest = -1;
    pGrid.forEach((pVal, k) => {
      let bestI = 0;
      for (let i = 1; i < series.length; i++) {
        if (isProfit ? series[i].values[k] > series[bestI].values[k] : series[i].values[k] < series[bestI].values[k]) {
          bestI = i;
        }
      }
      if (bestI !== prevBest) {
        transitions.push({ pStart: pVal, alternative: alternatives[bestI] });
        prevBest = bestI;
      }
    });

    return { pGrid, series, transitions };
  }

  function evaluateDecisionTree(root, sense = 'max') {
    const errors = [];

    function evalNode(node) {
      if (!node.children || node.children.length === 0 || node.type === 'terminal') {
        return { value: Number(node.payoff || 0), bestChildId: null };
      }

      if (node.type === 'chance') {
        const sumP = node.children.reduce((acc, ch) => acc + Number(ch.prob || 0), 0);
        if (Math.abs(sumP - 1) > 1e-4) {
          errors.push(`En el nodo de azar "${node.label}", las probabilidades suman ${sumP.toFixed(3)} (deben sumar 1.0).`);
        }
        let ev = 0;
        node.children.forEach((ch) => {
          const childEval = evalNode(ch.node);
          ch.evalValue = Number(ch.branchPayoff || 0) + childEval.value;
          ev += Number(ch.prob || 0) * ch.evalValue;
        });
        node.evalValue = ev;
        node.bestChildId = null;
        return { value: ev, bestChildId: null };
      }

      let bestVal = sense === 'max' ? -Infinity : Infinity;
      let bestId = null;
      node.children.forEach((ch) => {
        const childEval = evalNode(ch.node);
        const total = Number(ch.branchPayoff || 0) + childEval.value;
        ch.evalValue = total;
        if ((sense === 'max' && total > bestVal) || (sense === 'min' && total < bestVal)) {
          bestVal = total;
          bestId = ch.id;
        }
      });
      node.evalValue = bestVal;
      node.bestChildId = bestId;
      return { value: bestVal, bestChildId: bestId };
    }

    const res = evalNode(root);
    return { rootValue: res.value, errors };
  }

  function cloneTree(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function findBranchById(node, branchId) {
    for (const ch of (node.children || [])) {
      if (ch.id === branchId) return { parentNode: node, branch: ch };
      const deep = findBranchById(ch.node, branchId);
      if (deep) return deep;
    }
    return null;
  }

  function treeSensitivity(root, branchId, sense = 'max', steps = 25) {
    const pGrid = Array.from({ length: steps + 1 }, (_, k) => Number((k / steps).toFixed(2)));
    const values = [];
    const policies = [];

    for (const pVal of pGrid) {
      const copy = cloneTree(root);
      const found = findBranchById(copy, branchId);
      if (!found || found.parentNode.type !== 'chance' || found.parentNode.children.length < 2) {
        return null;
      }
      const sibs = found.parentNode.children.filter((c) => c.id !== branchId);
      const sibSum = sibs.reduce((acc, c) => acc + Number(c.prob || 0), 0);
      found.branch.prob = pVal;
      const rem = 1 - pVal;
      sibs.forEach((s) => {
        s.prob = sibSum > 1e-9 ? (Number(s.prob || 0) / sibSum) * rem : rem / sibs.length;
      });
      const ev = evaluateDecisionTree(copy, sense);
      values.push(ev.rootValue);
      const bestCh = (copy.children || []).find((c) => c.id === copy.bestChildId);
      policies.push(bestCh ? bestCh.branchLabel : copy.label);
    }

    return { pGrid, values, policies };
  }

  global.IO2Decisions = { evaluatePayoffMatrix, matrixSensitivity, evaluateDecisionTree, treeSensitivity };
})(window);
