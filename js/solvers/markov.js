/**
 * Cadenas de Markov (Unidad 4):
 * - Transiciones de n pasos (P^n y pi(n))
 * - Estado estable y detección automática de cadenas cíclicas / periódicas
 * - Cadenas absorbentes (N = (I-Q)^(-1), t = N*1, B = N*R)
 */
(function (global) {
  function matMul(A, B) {
    const r = A.length;
    const c = B[0].length;
    const kLen = B.length;
    const out = Array.from({ length: r }, () => new Array(c).fill(0));
    for (let i = 0; i < r; i++) {
      for (let k = 0; k < kLen; k++) {
        const aik = A[i][k];
        if (aik === 0) continue;
        for (let j = 0; j < c; j++) out[i][j] += aik * B[k][j];
      }
    }
    return out;
  }

  function matPow(P, n) {
    const k = P.length;
    let res = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === j ? 1 : 0)));
    let base = P.map((r) => [...r]);
    let exp = Math.max(0, Math.floor(n));
    while (exp > 0) {
      if (exp % 2 === 1) res = matMul(res, base);
      base = matMul(base, base);
      exp = Math.floor(exp / 2);
    }
    return res;
  }

  function solveLinearSystem(A, b) {
    const n = A.length;
    const M = A.map((row, i) => [...row, b[i]]);
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) {
        if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      }
      if (Math.abs(M[piv][col]) < 1e-10) return null;
      [M[col], M[piv]] = [M[piv], M[col]];

      const div = M[col][col];
      for (let j = col; j <= n; j++) M[col][j] /= div;
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const factor = M[r][col];
        for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j];
      }
    }
    return M.map((row) => row[n]);
  }

  function invertMatrix(A) {
    const n = A.length;
    const M = A.map((row, i) => [
      ...row,
      ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
    ]);
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) {
        if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      }
      if (Math.abs(M[piv][col]) < 1e-10) return null;
      [M[col], M[piv]] = [M[piv], M[col]];
      const div = M[col][col];
      for (let j = 0; j < 2 * n; j++) M[col][j] /= div;
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const factor = M[r][col];
        for (let j = 0; j < 2 * n; j++) M[r][j] -= factor * M[col][j];
      }
    }
    return M.map((row) => row.slice(n));
  }

  function analyzeMarkov({ states, P, pi0, steps = 4, horizon = 20 }) {
    const k = states.length;
    const rowSums = P.map((r) => r.reduce((a, b) => a + b, 0));
    const badRow = rowSums.findIndex((s) => Math.abs(s - 1) > 1e-4);
    if (badRow !== -1) {
      return { error: `La fila "${states[badRow]}" suma ${rowSums[badRow].toFixed(4)} (debe sumar exactamente 1.0).` };
    }
    const piSum = pi0.reduce((a, b) => a + b, 0);
    if (Math.abs(piSum - 1) > 1e-4) {
      return { error: `El vector inicial π(0) suma ${piSum.toFixed(4)} (debe sumar 1.0).` };
    }

    const Pn = matPow(P, steps);
    const piN = matMul([pi0], Pn)[0];

    const history = [[...pi0]];
    for (let t = 1; t <= horizon; t++) {
      history.push(matMul([history[t - 1]], P)[0]);
    }

    const A = Array.from({ length: k }, (_, i) =>
      Array.from({ length: k }, (_, j) => P[j][i] - (i === j ? 1 : 0))
    );
    A[k - 1] = new Array(k).fill(1);
    const b = new Array(k).fill(0);
    b[k - 1] = 1;
    const steadyState = solveLinearSystem(A, b);

    // Detectar si es cadena cíclica / periódica (P^60 y P^61 difieren)
    let isPeriodic = false;
    if (steadyState) {
      const P60 = matPow(P, 60);
      const P61 = matMul(P60, P);
      let maxDiff = 0;
      for (let i = 0; i < k; i++) {
        for (let j = 0; j < k; j++) {
          maxDiff = Math.max(maxDiff, Math.abs(P60[i][j] - P61[i][j]));
        }
      }
      if (maxDiff > 1e-4) isPeriodic = true;
    }

    const absIdx = [];
    const transIdx = [];
    for (let i = 0; i < k; i++) {
      if (Math.abs(P[i][i] - 1) < 1e-6) absIdx.push(i);
      else transIdx.push(i);
    }

    let absorbing = null;
    let closedTransientWarning = false;
    if (absIdx.length > 0 && transIdx.length > 0) {
      const Q = transIdx.map((i) => transIdx.map((j) => P[i][j]));
      const R = transIdx.map((i) => absIdx.map((j) => P[i][j]));
      const IminusQ = Q.map((row, i) => row.map((v, j) => (i === j ? 1 : 0) - v));
      const N = invertMatrix(IminusQ);
      if (N) {
        const expectedSteps = N.map((row) => row.reduce((a, b) => a + b, 0));
        const B = matMul(N, R);
        absorbing = {
          transientStates: transIdx.map((i) => states[i]),
          absorbingStates: absIdx.map((i) => states[i]),
          N,
          expectedSteps,
          B
        };
      } else {
        closedTransientWarning = true;
      }
    }

    return { Pn, piN, history, steadyState, isPeriodic, absorbing, closedTransientWarning };
  }

  global.IO2Markov = { analyzeMarkov };
})(window);
