/**
 * Motor matemático real para investidores brasileiros.
 * Todas as taxas percentuais recebidas nas funções são expressas em % (ex: 14.75 para 14,75%).
 */

export interface MacroRates {
  selic: number; // % a.a.
  cdi: number; // % a.a. (normalmente Selic - 0,10 p.p.)
  ipca: number; // % a.a.
  tr: number; // % a.a.
}

export const DEFAULT_MACRO: MacroRates = {
  selic: 14.75,
  cdi: 14.65,
  ipca: 4.8,
  tr: 1.2,
};

/** Tabela oficial de IOF regressivo sobre rendimentos de renda fixa (1 a 29 dias corridos). */
const IOF_TABLE: readonly number[] = [
  0, 96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36,
  33, 30, 26, 23, 20, 16, 13, 10, 6, 3,
];

export function iofRatePercent(days: number): number {
  const d = Math.max(0, Math.floor(days));
  if (d === 0 || d >= 30) return 0;
  return IOF_TABLE[d] ?? 0;
}

/** Tabela regressiva oficial de Imposto de Renda para renda fixa tributada. */
export function irRatePercent(days: number): number {
  if (days <= 180) return 22.5;
  if (days <= 360) return 20.0;
  if (days <= 720) return 17.5;
  return 15.0;
}

/** Converte taxa efetiva anual (% a.a.) em mensal (% a.m.) — juros compostos. */
export function annualToMonthly(annualPct: number): number {
  return (Math.pow(1 + annualPct / 100, 1 / 12) - 1) * 100;
}

/** Converte taxa mensal (% a.m.) em efetiva anual (% a.a.). */
export function monthlyToAnnual(monthlyPct: number): number {
  return (Math.pow(1 + monthlyPct / 100, 12) - 1) * 100;
}

/** Converte taxa anual (% a.a.) em taxa por dia útil (base ANBIMA 252 d.u.). */
export function annualToBusinessDay(annualPct: number): number {
  return (Math.pow(1 + annualPct / 100, 1 / 252) - 1) * 100;
}

/** Converte taxa por dia útil (252 d.u.) em efetiva anual (% a.a.). */
export function businessDayToAnnual(dailyPct: number): number {
  return (Math.pow(1 + dailyPct / 100, 252) - 1) * 100;
}

/** Equação de Fisher: taxa real descontada a inflação. */
export function fisherRealRate(nominalAnnualPct: number, ipcaPct: number): number {
  return ((1 + nominalAnnualPct / 100) / (1 + ipcaPct / 100) - 1) * 100;
}

/** Regra legal da Poupança no Brasil (Lei 12.703/2012): Selic > 8,5% -> 0,5% a.m. + TR; caso contrário 70% Selic + TR. */
export function poupancaAnnualRate(selicPct: number, trPct: number): number {
  const baseAnnual =
    selicPct > 8.5 ? (Math.pow(1.005, 12) - 1) * 100 : selicPct * 0.7;
  return ((1 + baseAnnual / 100) * (1 + trPct / 100) - 1) * 100;
}

/** Qual % do CDI um CDB tributado precisa render para igualar um título isento (LCI/LCA). */
export function equivalentTaxablePercent(
  exemptPctOfCdi: number,
  irPct: number
): number {
  return exemptPctOfCdi / (1 - irPct / 100);
}

/** Qual % do CDI um título isento (LCI/LCA) equivale frente a um CDB tributado. */
export function equivalentExemptPercent(
  taxablePctOfCdi: number,
  irPct: number
): number {
  return taxablePctOfCdi * (1 - irPct / 100);
}

export type FixedIncomeIndex = "cdi" | "ipca" | "prefixado";

export interface FixedIncomeInput {
  principal: number;
  monthlyContribution: number;
  days: number;
  indexType: FixedIncomeIndex;
  rateValue: number; // % do CDI (ex 110), spread IPCA+ (ex 6.5) ou taxa prefixada (ex 14.2)
  taxExempt: boolean;
  b3CustodyFee: boolean; // 0,20% a.a. (Tesouro Direto acima de R$10k)
  macro: MacroRates;
}

export interface FixedIncomeResult {
  nominalAnnualRate: number;
  effectiveAnnualNetRate: number;
  effectiveMonthlyNetRate: number;
  realAnnualNetRate: number;
  totalInvested: number;
  grossTotal: number;
  grossYield: number;
  iofRate: number;
  iofAmount: number;
  irRate: number;
  irAmount: number;
  custodyAmount: number;
  netYield: number;
  netTotal: number;
  realNetTotal: number; // Poder de compra em R$ de hoje
}

export function calculateFixedIncome(input: FixedIncomeInput): FixedIncomeResult {
  const {
    principal,
    monthlyContribution,
    days,
    indexType,
    rateValue,
    taxExempt,
    b3CustodyFee,
    macro,
  } = input;

  const safeDays = Math.max(1, Math.round(days));
  const years = safeDays / 365;
  const fullMonths = Math.floor(safeDays / 30);

  let nominalAnnualRate = 0;
  if (indexType === "cdi") {
    nominalAnnualRate = (macro.cdi * rateValue) / 100;
  } else if (indexType === "ipca") {
    nominalAnnualRate =
      ((1 + macro.ipca / 100) * (1 + rateValue / 100) - 1) * 100;
  } else {
    nominalAnnualRate = rateValue;
  }

  const dailyRate = Math.pow(1 + nominalAnnualRate / 100, 1 / 365) - 1;
  const custodyAnnual = b3CustodyFee ? 0.002 : 0;

  // Capital inicial capitalizado por dias corridos
  let grossTotal = principal * Math.pow(1 + dailyRate, safeDays);
  let totalInvested = principal;

  // Aportes mensais (a cada 30 dias) capitalizados pelos dias remanescentes
  if (monthlyContribution > 0 && fullMonths > 0) {
    for (let m = 1; m <= fullMonths; m++) {
      const remainingDays = Math.max(0, safeDays - m * 30);
      totalInvested += monthlyContribution;
      grossTotal += monthlyContribution * Math.pow(1 + dailyRate, remainingDays);
    }
  }

  const grossYield = Math.max(0, grossTotal - totalInvested);

  // Custódia B3 simplificada sobre saldo médio
  const avgBalance = (totalInvested + grossTotal) / 2;
  const custodyAmount = b3CustodyFee ? avgBalance * custodyAnnual * years : 0;

  const iofRate = taxExempt ? 0 : iofRatePercent(safeDays);
  const iofAmount = grossYield * (iofRate / 100);

  const taxableBase = Math.max(0, grossYield - iofAmount);
  const irRate = taxExempt ? 0 : irRatePercent(safeDays);
  const irAmount = taxableBase * (irRate / 100);

  const netYield = Math.max(0, grossYield - iofAmount - irAmount - custodyAmount);
  const netTotal = totalInvested + netYield;

  // Desconta a inflação acumulada no período para obter poder de compra em reais de hoje
  const inflationFactor = Math.pow(1 + macro.ipca / 100, years);
  const realNetTotal = netTotal / inflationFactor;

  // Taxa líquida efetiva aproximada (baseada no fator sobre o capital equivalente)
  const netRatio = totalInvested > 0 ? netTotal / totalInvested : 1;
  const effectiveAnnualNetRate =
    years > 0 ? (Math.pow(netRatio, 1 / years) - 1) * 100 : 0;
  const effectiveMonthlyNetRate = annualToMonthly(effectiveAnnualNetRate);
  const realAnnualNetRate = fisherRealRate(effectiveAnnualNetRate, macro.ipca);

  return {
    nominalAnnualRate,
    effectiveAnnualNetRate,
    effectiveMonthlyNetRate,
    realAnnualNetRate,
    totalInvested,
    grossTotal,
    grossYield,
    iofRate,
    iofAmount,
    irRate,
    irAmount,
    custodyAmount,
    netYield,
    netTotal,
    realNetTotal,
  };
}

export interface CompoundRow {
  year: number;
  invested: number;
  nominalTotal: number;
  realTotal: number;
  interest: number;
}

export function calculateCompoundSeries(params: {
  principal: number;
  monthlyContribution: number;
  annualRatePct: number;
  years: number;
  ipcaPct: number;
  adjustContributionsForInflation: boolean;
}): CompoundRow[] {
  const {
    principal,
    monthlyContribution,
    annualRatePct,
    years,
    ipcaPct,
    adjustContributionsForInflation,
  } = params;

  const monthlyRate = Math.pow(1 + annualRatePct / 100, 1 / 12) - 1;
  const monthlyInflation = Math.pow(1 + ipcaPct / 100, 1 / 12) - 1;

  let balance = principal;
  let invested = principal;
  let currentContribution = monthlyContribution;
  let inflationAcc = 1;

  const rows: CompoundRow[] = [
    {
      year: 0,
      invested: principal,
      nominalTotal: principal,
      realTotal: principal,
      interest: 0,
    },
  ];

  for (let y = 1; y <= years; y++) {
    for (let m = 1; m <= 12; m++) {
      balance = balance * (1 + monthlyRate) + currentContribution;
      invested += currentContribution;
      inflationAcc *= 1 + monthlyInflation;
      if (adjustContributionsForInflation) {
        currentContribution *= 1 + monthlyInflation;
      }
    }
    rows.push({
      year: y,
      invested,
      nominalTotal: balance,
      realTotal: balance / inflationAcc,
      interest: Math.max(0, balance - invested),
    });
  }

  return rows;
}

export interface FireResult {
  targetWealth: number;
  monthsToFire: number | null; // null se inatingível em 80 anos
  currentPassiveMonthly: number;
  progressPct: number;
  monthsFasterWithPlus500: number | null;
}

export function calculateFire(params: {
  desiredMonthlyIncome: number;
  currentWealth: number;
  monthlyContribution: number;
  safeWithdrawalRatePct: number; // ex: 4.0% a.a.
  realAnnualReturnPct: number; // taxa real acima do IPCA
}): FireResult {
  const {
    desiredMonthlyIncome,
    currentWealth,
    monthlyContribution,
    safeWithdrawalRatePct,
    realAnnualReturnPct,
  } = params;

  const swr = Math.max(0.5, safeWithdrawalRatePct) / 100;
  const targetWealth = (desiredMonthlyIncome * 12) / swr;
  const currentPassiveMonthly = (currentWealth * swr) / 12;
  const progressPct =
    targetWealth > 0 ? Math.min(100, (currentWealth / targetWealth) * 100) : 0;

  const simulateMonths = (contrib: number): number | null => {
    if (currentWealth >= targetWealth) return 0;
    const monthlyReal = Math.pow(1 + realAnnualReturnPct / 100, 1 / 12) - 1;
    let wealth = currentWealth;
    for (let m = 1; m <= 960; m++) {
      wealth = wealth * (1 + monthlyReal) + contrib;
      if (wealth >= targetWealth) return m;
    }
    return null;
  };

  const monthsToFire = simulateMonths(monthlyContribution);
  const monthsPlus500 = simulateMonths(monthlyContribution + 500);
  const monthsFasterWithPlus500 =
    monthsToFire !== null && monthsPlus500 !== null
      ? Math.max(0, monthsToFire - monthsPlus500)
      : null;

  return {
    targetWealth,
    monthsToFire,
    currentPassiveMonthly,
    progressPct,
    monthsFasterWithPlus500,
  };
}

export interface EquityValuationInput {
  price: number;
  annualDividend: number; // DPA últimos 12m
  bazinTargetYieldPct: number; // padrão 6%
  eps: number; // LPA
  bvps: number; // VPA
  monthlyDividendPerShare: number; // Para Número Mágico (FIIs / ações mensais)
}

export interface EquityValuationResult {
  currentDividendYieldPct: number;
  bazinCeilingPrice: number;
  bazinMarginOfSafetyPct: number;
  grahamIntrinsicValue: number | null;
  grahamMarginOfSafetyPct: number | null;
  peRatio: number | null;
  pbRatio: number | null;
  magicNumberShares: number | null;
  magicNumberCapital: number | null;
}

export function calculateEquityValuation(
  input: EquityValuationInput
): EquityValuationResult {
  const {
    price,
    annualDividend,
    bazinTargetYieldPct,
    eps,
    bvps,
    monthlyDividendPerShare,
  } = input;

  const currentDividendYieldPct = price > 0 ? (annualDividend / price) * 100 : 0;
  const targetDec = Math.max(0.01, bazinTargetYieldPct / 100);
  const bazinCeilingPrice = annualDividend / targetDec;
  const bazinMarginOfSafetyPct =
    price > 0 ? ((bazinCeilingPrice - price) / price) * 100 : 0;

  const grahamValid = eps > 0 && bvps > 0;
  const grahamIntrinsicValue = grahamValid ? Math.sqrt(22.5 * eps * bvps) : null;
  const grahamMarginOfSafetyPct =
    grahamIntrinsicValue !== null && price > 0
      ? ((grahamIntrinsicValue - price) / price) * 100
      : null;

  const peRatio = eps > 0 && price > 0 ? price / eps : null;
  const pbRatio = bvps > 0 && price > 0 ? price / bvps : null;

  const magicNumberShares =
    monthlyDividendPerShare > 0 && price > 0
      ? Math.ceil(price / monthlyDividendPerShare)
      : null;
  const magicNumberCapital =
    magicNumberShares !== null ? magicNumberShares * price : null;

  return {
    currentDividendYieldPct,
    bazinCeilingPrice,
    bazinMarginOfSafetyPct,
    grahamIntrinsicValue,
    grahamMarginOfSafetyPct,
    peRatio,
    pbRatio,
    magicNumberShares,
    magicNumberCapital,
  };
}

export function formatBRL(value: number, decimals = 2): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatPct(value: number, decimals = 2): string {
  return `${(Number.isFinite(value) ? value : 0)
    .toFixed(decimals)
    .replace(".", ",")}%`;
}

export function formatYearsMonths(totalMonths: number | null): string {
  if (totalMonths === null) return "Mais de 80 anos";
  if (totalMonths === 0) return "Meta já atingida";
  const y = Math.floor(totalMonths / 12);
  const m = totalMonths % 12;
  if (y === 0) return `${m} ${m === 1 ? "mês" : "meses"}`;
  if (m === 0) return `${y} ${y === 1 ? "ano" : "anos"}`;
  return `${y} ${y === 1 ? "ano" : "anos"} e ${m} ${m === 1 ? "mês" : "meses"}`;
}
