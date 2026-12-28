/**
 * Modelos de Líneas de Espera (Unidad 5):
 * - M/M/1 (población infinita, 1 servidor, cola infinita)
 * - M/M/1/K (1 servidor, capacidad máxima K) — estabilizado en escala log para K grande
 * - M/M/s/N/N (población finita de tamaño N, s servidores)
 * - M/M/s (población infinita, s servidores) + Optimización económica + Probabilidades P(W > t)
 */
(function (global) {
  function logFact(n) {
    let s = 0;
    for (let i = 2; i <= n; i++) s += Math.log(i);
    return s;
  }

  function solveMM1(lam, mu, maxN = 10) {
    if (lam <= 0 || mu <= 0) return { error: 'λ y μ deben ser mayores que cero.' };
    const rho = lam / mu;
    if (rho >= 1) return { error: `Sistema inestable: ρ = ${rho.toFixed(4)} ≥ 1 (λ debe ser menor que μ).` };
    const p0 = 1 - rho;
    const L = lam / (mu - lam);
    const Lq = (lam * lam) / (mu * (mu - lam));
    const W = 1 / (mu - lam);
    const Wq = lam / (mu * (mu - lam));
    const pn = Array.from({ length: maxN + 1 }, (_, n) => p0 * Math.pow(rho, n));
    return { rho, p0, L, Lq, W, Wq, pn, mu, lam };
  }

  function solveMM1K(lam, mu, K) {
    if (lam <= 0 || mu <= 0 || K < 1) return { error: 'λ, μ y K deben ser positivos.' };
    const rho = lam / mu;
    let pn;
    if (Math.abs(rho - 1) < 1e-7) {
      const p0 = 1 / (K + 1);
      pn = Array.from({ length: K + 1 }, () => p0);
    } else {
      // Estabilizado con log-sum-exp para evitar desbordamiento si rho > 1 y K es grande
      const logRho = Math.log(rho);
      const logTerms = Array.from({ length: K + 1 }, (_, n) => n * logRho);
      const maxLog = Math.max(...logTerms);
      const scaled = logTerms.map((lt) => Math.exp(lt - maxLog));
      const sumScaled = scaled.reduce((a, b) => a + b, 0);
      pn = scaled.map((v) => v / sumScaled);
    }
    const p0 = pn[0];
    const pk = pn[K];
    const L = pn.reduce((acc, p, n) => acc + n * p, 0);
    const lamEff = lam * (1 - pk);
    const Lq = L - (1 - p0);
    const W = L / lamEff;
    const Wq = Lq / lamEff;
    return { rho, p0, pk, lamEff, L, Lq, W, Wq, pn };
  }

  function solveFinitePopulation(lamIndiv, mu, N, s = 1) {
    if (lamIndiv <= 0 || mu <= 0 || N < 1 || s < 1) return { error: 'Parámetros inválidos.' };
    const r = lamIndiv / mu;
    const logR = Math.log(r);
    const lfN = logFact(N);
    const lfs = logFact(s);

    const logTerms = [];
    for (let n = 0; n <= N; n++) {
      let logC;
      if (n < s) {
        logC = lfN - logFact(n) - logFact(N - n) + n * logR;
      } else {
        logC = lfN - logFact(N - n) - lfs - (n - s) * Math.log(s) + n * logR;
      }
      logTerms.push(logC);
    }

    const maxLog = Math.max(...logTerms);
    const scaled = logTerms.map((lt) => Math.exp(lt - maxLog));
    const sumScaled = scaled.reduce((a, b) => a + b, 0);
    const pn = scaled.map((v) => v / sumScaled);
    const p0 = pn[0];

    const L = pn.reduce((acc, p, n) => acc + n * p, 0);
    const Lq = pn.reduce((acc, p, n) => acc + (n > s ? (n - s) * p : 0), 0);
    const lamEff = lamIndiv * (N - L);
    const W = L / lamEff;
    const Wq = Lq / lamEff;
    return { p0, lamEff, L, Lq, W, Wq, pn };
  }

  function solveMMs(lam, mu, s, maxN = 10) {
    if (lam <= 0 || mu <= 0 || s < 1) return { error: 'λ, μ y s deben ser mayores que cero.' };
    const rho = lam / (s * mu);
    if (rho >= 1) return { error: `Sistema inestable con s=${s}: ρ = ${rho.toFixed(4)} ≥ 1.` };
    const r = lam / mu;
    let sum1 = 0;
    let term = 1;
    for (let n = 0; n < s; n++) {
      if (n > 0) term *= r / n;
      sum1 += term;
    }
    const rPowSOverSFact = Math.exp(s * Math.log(r) - logFact(s));
    const termS = rPowSOverSFact / (1 - rho);
    const p0 = 1 / (sum1 + termS);
    const pWait = termS * p0;
    const Lq = (p0 * rPowSOverSFact * rho) / Math.pow(1 - rho, 2);
    const L = Lq + r;
    const Wq = Lq / lam;
    const W = Wq + 1 / mu;

    const pn = [];
    for (let n = 0; n <= maxN; n++) {
      if (n < s) {
        pn.push(p0 * Math.exp(n * Math.log(r) - logFact(n)));
      } else {
        pn.push(p0 * Math.exp(n * Math.log(r) - logFact(s) - (n - s) * Math.log(s)));
      }
    }
    return { s, rho, p0, pWait, L, Lq, W, Wq, pn, lam, mu };
  }

  function waitingTimeProbabilities({ model, res, lam, mu, s = 1, tHours }) {
    if (tHours < 0) return null;
    if (model === 'mm1') {
      const rate = mu - lam;
      return {
        pWgt: Math.exp(-rate * tHours),
        pWqgt: (lam / mu) * Math.exp(-rate * tHours)
      };
    }
    if (model === 'mms') {
      const pWqgt = res.pWait * Math.exp(-(s * mu - lam) * tHours);
      return { pWgt: null, pWqgt };
    }
    return null;
  }

  function economicAnalysisMMs({ lam, mu, sMax = 8, cs = 120, cw = 85, waitBase = 'L' }) {
    const sMin = Math.floor(lam / mu) + 1;
    const rows = [];
    const upper = Math.max(sMin + 2, sMax);
    for (let s = sMin; s <= upper; s++) {
      const m = solveMMs(lam, mu, s);
      if (m.error) continue;
      const waitQty = waitBase === 'Lq' ? m.Lq : m.L;
      const serviceCost = cs * s;
      const waitCost = cw * waitQty;
      rows.push({
        s,
        rho: m.rho,
        Lq: m.Lq,
        L: m.L,
        Wq: m.Wq,
        W: m.W,
        serviceCost,
        waitCost,
        totalCost: serviceCost + waitCost
      });
    }
    if (rows.length === 0) return { error: 'No hay valores estables en el rango indicado.' };
    let opt = rows[0];
    rows.forEach((r) => { if (r.totalCost < opt.totalCost) opt = r; });
    return { sMin, rows, optimal: opt };
  }

  global.IO2Queues = {
    solveMM1,
    solveMM1K,
    solveFinitePopulation,
    solveMMs,
    waitingTimeProbabilities,
    economicAnalysisMMs
  };
})(window);
