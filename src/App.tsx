import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRightLeft,
  BookOpen,
  Calculator,
  Flame,
  Landmark,
  Link2,
  Link2Off,
  RotateCcw,
  Sigma,
  TrendingUp,
} from "lucide-react";
import { GrowthChart } from "./components/GrowthChart";
import {
  DEFAULT_MACRO,
  annualToBusinessDay,
  annualToMonthly,
  businessDayToAnnual,
  calculateCompoundSeries,
  calculateEquityValuation,
  calculateFire,
  calculateFixedIncome,
  equivalentExemptPercent,
  equivalentTaxablePercent,
  fisherRealRate,
  formatBRL,
  formatPct,
  formatYearsMonths,
  iofRatePercent,
  irRatePercent,
  monthlyToAnnual,
  poupancaAnnualRate,
  type FixedIncomeIndex,
  type MacroRates,
} from "./lib/finance";

type TabKey = "renda-fixa" | "compostos" | "fire" | "acoes" | "conversor";

const TABS: { key: TabKey; label: string; short: string; Icon: typeof Landmark }[] = [
  { key: "renda-fixa", label: "Renda Fixa & CDI", short: "CDI / RF", Icon: Landmark },
  { key: "compostos", label: "Juros Compostos", short: "Compostos", Icon: TrendingUp },
  { key: "fire", label: "Independência (FIRE)", short: "FIRE", Icon: Flame },
  { key: "acoes", label: "Ações & FIIs", short: "Bazin / Graham", Icon: Calculator },
  { key: "conversor", label: "Conversor & IR", short: "Taxas & IR", Icon: ArrowRightLeft },
];

const MACRO_SCENARIOS = [
  { label: "Selic 14,75%", selic: 14.75, ipca: 4.8, tr: 1.2 },
  { label: "Selic 10,50%", selic: 10.5, ipca: 4.0, tr: 0.7 },
  { label: "Selic 7,50%", selic: 7.5, ipca: 3.5, tr: 0.2 },
] as const;

const EQUITY_PRESETS = [
  {
    name: "Elétrica (Dividendos)",
    price: 34.5,
    annualDividend: 3.15,
    eps: 4.2,
    bvps: 21.8,
    monthlyDividend: 0.26,
  },
  {
    name: "Banco Consolidado",
    price: 28.9,
    annualDividend: 2.35,
    eps: 3.85,
    bvps: 24.4,
    monthlyDividend: 0.2,
  },
  {
    name: "FII Logístico",
    price: 102.4,
    annualDividend: 10.56,
    eps: 0,
    bvps: 106.0,
    monthlyDividend: 0.88,
  },
] as const;

function parseNum(value: string, fallback = 0): number {
  const normalized = value.replace(",", ".");
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>("renda-fixa");

  // Indicadores macroeconômicos globais editáveis
  const [macro, setMacro] = useState<MacroRates>(DEFAULT_MACRO);
  const [linkCdiToSelic, setLinkCdiToSelic] = useState(true);

  const updateSelic = (selicVal: number) => {
    const cleanSelic = Math.max(0, Math.min(40, selicVal));
    setMacro((prev) => ({
      ...prev,
      selic: cleanSelic,
      cdi: linkCdiToSelic ? Math.max(0, Number((cleanSelic - 0.1).toFixed(2))) : prev.cdi,
    }));
  };

  // --- Estado: Aba 1 (Renda Fixa & CDI) ---
  const [rfPrincipal, setRfPrincipal] = useState(50000);
  const [rfMonthly, setRfMonthly] = useState(1500);
  const [rfDays, setRfDays] = useState(721);
  const [rfIndex, setRfIndex] = useState<FixedIncomeIndex>("cdi");
  const [rfRate, setRfRate] = useState(110);
  const [rfTaxExempt, setRfTaxExempt] = useState(false);
  const [rfCustody, setRfCustody] = useState(false);

  // --- Estado: Aba 2 (Juros Compostos) ---
  const [jcPrincipal, setJcPrincipal] = useState(25000);
  const [jcMonthly, setJcMonthly] = useState(2000);
  const [jcRate, setJcRate] = useState(13.5);
  const [jcYears, setJcYears] = useState(15);
  const [jcAdjustContrib, setJcAdjustContrib] = useState(true);
  const [showAnnualTable, setShowAnnualTable] = useState(false);

  // --- Estado: Aba 3 (Independência Financeira / FIRE) ---
  const [fireMonthlyIncome, setFireMonthlyIncome] = useState(8000);
  const [fireCurrentWealth, setFireCurrentWealth] = useState(120000);
  const [fireMonthlyContrib, setFireMonthlyContrib] = useState(3000);
  const [fireSwr, setFireSwr] = useState(4.0);
  const [fireRealReturn, setFireRealReturn] = useState(6.5);

  // --- Estado: Aba 4 (Ações & FIIs — Bazin, Graham & Magic Number) ---
  const [eqPrice, setEqPrice] = useState(34.5);
  const [eqAnnualDiv, setEqAnnualDiv] = useState(3.15);
  const [eqTargetDy, setEqTargetDy] = useState(6.0);
  const [eqEps, setEqEps] = useState(4.2);
  const [eqBvps, setEqBvps] = useState(21.8);
  const [eqMonthlyDiv, setEqMonthlyDiv] = useState(0.26);

  // --- Estado: Aba 5 (Conversor de Taxas) ---
  const [convAnnual, setConvAnnual] = useState(14.65);

  const realCdiAnnual = useMemo(
    () => fisherRealRate(macro.cdi, macro.ipca),
    [macro.cdi, macro.ipca]
  );

  // Cálculos da Aba 1 (Título principal + 3 benchmarks reais)
  const rfResult = useMemo(
    () =>
      calculateFixedIncome({
        principal: rfPrincipal,
        monthlyContribution: rfMonthly,
        days: rfDays,
        indexType: rfIndex,
        rateValue: rfRate,
        taxExempt: rfTaxExempt,
        b3CustodyFee: rfCustody,
        macro,
      }),
    [rfPrincipal, rfMonthly, rfDays, rfIndex, rfRate, rfTaxExempt, rfCustody, macro]
  );

  const rfBenchmarks = useMemo(() => {
    const cdb100 = calculateFixedIncome({
      principal: rfPrincipal,
      monthlyContribution: rfMonthly,
      days: rfDays,
      indexType: "cdi",
      rateValue: 100,
      taxExempt: false,
      b3CustodyFee: false,
      macro,
    });
    const lci90 = calculateFixedIncome({
      principal: rfPrincipal,
      monthlyContribution: rfMonthly,
      days: rfDays,
      indexType: "cdi",
      rateValue: 90,
      taxExempt: true,
      b3CustodyFee: false,
      macro,
    });
    const poupRate = poupancaAnnualRate(macro.selic, macro.tr);
    const poupanca = calculateFixedIncome({
      principal: rfPrincipal,
      monthlyContribution: rfMonthly,
      days: rfDays,
      indexType: "prefixado",
      rateValue: poupRate,
      taxExempt: true,
      b3CustodyFee: false,
      macro,
    });
    return { cdb100, lci90, poupanca, poupRate };
  }, [rfPrincipal, rfMonthly, rfDays, macro]);

  // Cálculos da Aba 2 (Juros Compostos)
  const compoundRows = useMemo(
    () =>
      calculateCompoundSeries({
        principal: jcPrincipal,
        monthlyContribution: jcMonthly,
        annualRatePct: jcRate,
        years: jcYears,
        ipcaPct: macro.ipca,
        adjustContributionsForInflation: jcAdjustContrib,
      }),
    [jcPrincipal, jcMonthly, jcRate, jcYears, macro.ipca, jcAdjustContrib]
  );
  const compoundLast = compoundRows[compoundRows.length - 1];

  // Cálculos da Aba 3 (FIRE)
  const fireResult = useMemo(
    () =>
      calculateFire({
        desiredMonthlyIncome: fireMonthlyIncome,
        currentWealth: fireCurrentWealth,
        monthlyContribution: fireMonthlyContrib,
        safeWithdrawalRatePct: fireSwr,
        realAnnualReturnPct: fireRealReturn,
      }),
    [
      fireMonthlyIncome,
      fireCurrentWealth,
      fireMonthlyContrib,
      fireSwr,
      fireRealReturn,
    ]
  );

  // Cálculos da Aba 4 (Bazin / Graham / Magic Number)
  const equityResult = useMemo(
    () =>
      calculateEquityValuation({
        price: eqPrice,
        annualDividend: eqAnnualDiv,
        bazinTargetYieldPct: eqTargetDy,
        eps: eqEps,
        bvps: eqBvps,
        monthlyDividendPerShare: eqMonthlyDiv,
      }),
    [eqPrice, eqAnnualDiv, eqTargetDy, eqEps, eqBvps, eqMonthlyDiv]
  );

  // Cálculos da Aba 5 (Conversor)
  const convMonthly = annualToMonthly(convAnnual);
  const convBusinessDay = annualToBusinessDay(convAnnual);
  const convPctOfCdi = macro.cdi > 0 ? (convAnnual / macro.cdi) * 100 : 0;
  const convReal = fisherRealRate(convAnnual, macro.ipca);

  const rfIrForDays = irRatePercent(rfDays);
  const rfIofForDays = iofRatePercent(rfDays);

  const rfComparisonBars = [
    {
      label:
        rfIndex === "cdi"
          ? `Seu título (${rfRate}% CDI${rfTaxExempt ? " isento" : ""})`
          : rfIndex === "ipca"
            ? `Seu título (IPCA + ${rfRate}%)`
            : `Seu título (${rfRate}% a.a.)`,
      netTotal: rfResult.netTotal,
      netYield: rfResult.netYield,
      highlight: true,
    },
    {
      label: "LCI / LCA 90% CDI (isento)",
      netTotal: rfBenchmarks.lci90.netTotal,
      netYield: rfBenchmarks.lci90.netYield,
      highlight: false,
    },
    {
      label: "CDB / Tesouro 100% CDI",
      netTotal: rfBenchmarks.cdb100.netTotal,
      netYield: rfBenchmarks.cdb100.netYield,
      highlight: false,
    },
    {
      label: `Poupança (${formatPct(rfBenchmarks.poupRate)} a.a.)`,
      netTotal: rfBenchmarks.poupanca.netTotal,
      netYield: rfBenchmarks.poupanca.netYield,
      highlight: false,
    },
  ];
  const maxBarYield = Math.max(1, ...rfComparisonBars.map((b) => b.netYield));

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#141715]">
      {/* Header + Global Macroeconomic Bar */}
      <header className="border-b border-[#E2E0D8] bg-[#FCFBF8]">
        <div className="mx-auto max-w-[1160px] px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#121714] font-mono text-[15px] font-semibold text-[#F4F3EE]">
                N<span className="text-[#4ADE80]">.</span>
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <h1 className="font-serif text-[23px] leading-none text-[#121714]">
                    Nexo Invest
                  </h1>
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#66706A]">
                    Calculadora Real
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-[#5B645F]">
                  Selic, CDI, IPCA, IR/IOF regressivo, Fisher, Bazin &amp; Graham com fórmulas abertas.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {MACRO_SCENARIOS.map((sc) => (
                <button
                  key={sc.label}
                  type="button"
                  onClick={() => {
                    setLinkCdiToSelic(true);
                    setMacro({
                      selic: sc.selic,
                      cdi: Number((sc.selic - 0.1).toFixed(2)),
                      ipca: sc.ipca,
                      tr: sc.tr,
                    });
                  }}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    Math.abs(macro.selic - sc.selic) < 0.01
                      ? "border-[#121714] bg-[#121714] text-[#F6F5F0]"
                      : "border-[#DAD7CE] bg-white text-[#4A534E] hover:border-[#121714]"
                  }`}
                >
                  {sc.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setLinkCdiToSelic(true);
                  setMacro(DEFAULT_MACRO);
                }}
                title="Restaurar taxas padrão"
                aria-label="Restaurar taxas padrão"
                className="grid size-7 cursor-pointer place-items-center rounded-full border border-[#DAD7CE] bg-white text-[#5B645F] hover:border-[#121714] hover:text-[#121714]"
              >
                <RotateCcw className="size-3.5" />
              </button>
            </div>
          </div>

          {/* Editable Macro Strip */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-[#E4E2DA] bg-[#F6F5F0] p-3 sm:grid-cols-5">
            <label className="flex flex-col gap-1">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#5B645F]">
                Selic Meta (% a.a.)
              </span>
              <input
                type="number"
                step="0.25"
                min="0"
                max="40"
                value={macro.selic}
                onChange={(e) => updateSelic(parseNum(e.target.value, 0))}
                className="h-9 rounded-lg border border-[#D8D5CC] bg-white px-2.5 font-mono text-[13.5px] font-medium text-[#121714] outline-none focus:border-[#1C5D3A]"
              />
            </label>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="macro-cdi"
                  className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#5B645F]"
                >
                  CDI (% a.a.)
                </label>
                <button
                  type="button"
                  onClick={() => setLinkCdiToSelic((v) => !v)}
                  title={
                    linkCdiToSelic
                      ? "CDI vinculado a Selic - 0,10% (clique para editar manualmente)"
                      : "CDI manual (clique para vincular à Selic)"
                  }
                  className="inline-flex cursor-pointer items-center gap-0.5 font-mono text-[10px] text-[#1C5D3A] hover:underline"
                >
                  {linkCdiToSelic ? (
                    <>
                      <Link2 className="size-3" />
                      <span>Selic-0,1</span>
                    </>
                  ) : (
                    <>
                      <Link2Off className="size-3" />
                      <span>Manual</span>
                    </>
                  )}
                </button>
              </div>
              <input
                id="macro-cdi"
                type="number"
                step="0.05"
                min="0"
                max="40"
                value={macro.cdi}
                onChange={(e) => {
                  setLinkCdiToSelic(false);
                  setMacro((prev) => ({
                    ...prev,
                    cdi: Math.max(0, parseNum(e.target.value, 0)),
                  }));
                }}
                className="h-9 rounded-lg border border-[#D8D5CC] bg-white px-2.5 font-mono text-[13.5px] font-medium text-[#121714] outline-none focus:border-[#1C5D3A]"
              />
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#5B645F]">
                IPCA (% a.a.)
              </span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="30"
                value={macro.ipca}
                onChange={(e) =>
                  setMacro((prev) => ({
                    ...prev,
                    ipca: Math.max(0, parseNum(e.target.value, 0)),
                  }))
                }
                className="h-9 rounded-lg border border-[#D8D5CC] bg-white px-2.5 font-mono text-[13.5px] font-medium text-[#121714] outline-none focus:border-[#1C5D3A]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#5B645F]">
                TR (% a.a.)
              </span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={macro.tr}
                onChange={(e) =>
                  setMacro((prev) => ({
                    ...prev,
                    tr: Math.max(0, parseNum(e.target.value, 0)),
                  }))
                }
                className="h-9 rounded-lg border border-[#D8D5CC] bg-white px-2.5 font-mono text-[13.5px] font-medium text-[#121714] outline-none focus:border-[#1C5D3A]"
              />
            </label>

            <div className="col-span-2 flex flex-col justify-center rounded-lg border border-[#DCE5DE] bg-[#EDF5EF] px-3 py-1.5 sm:col-span-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#285A3B]">
                Juro Real CDI
              </span>
              <span className="mt-0.5 font-mono text-[15px] font-semibold tabular-nums text-[#144327]">
                {formatPct(realCdiAnnual)} a.a.
              </span>
              <span className="font-mono text-[10px] text-[#3B6B4D]">
                {formatPct(annualToMonthly(macro.cdi))} a.m. nominal
              </span>
            </div>
          </div>

          {/* Module Tabs */}
          <nav
            aria-label="Módulos da calculadora"
            className="no-scrollbar mt-4 flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {TABS.map(({ key, label, short, Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(key)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-[#121714] text-[#F6F5F0]"
                      : "bg-transparent text-[#525B56] hover:bg-[#ECEAE2] hover:text-[#121714]"
                  }`}
                >
                  <Icon className="size-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">{short}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6 sm:py-8">
        <AnimatePresence mode="wait" initial={false}>
          {/* ================= ABA 1: RENDA FIXA & CDI ================= */}
          {activeTab === "renda-fixa" && (
            <motion.section
              key="renda-fixa"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              {/* Left Form */}
              <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5 lg:col-span-5">
                <h2 className="font-serif text-[24px] leading-tight text-[#121714]">
                  Simulador de Renda Fixa &amp; CDI
                </h2>
                <p className="mt-1 text-[13px] text-[#5B645F]">
                  Aplica automaticamente a tabela regressiva de IR, IOF (para &lt; 30 dias) e inflação real.
                </p>

                <div className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-[#3D4540]">
                        Valor inicial (R$)
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={rfPrincipal}
                        onChange={(e) =>
                          setRfPrincipal(Math.max(0, parseNum(e.target.value, 0)))
                        }
                        className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-[#3D4540]">
                        Aporte mensal (R$)
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="100"
                        value={rfMonthly}
                        onChange={(e) =>
                          setRfMonthly(Math.max(0, parseNum(e.target.value, 0)))
                        }
                        className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                      />
                    </label>
                  </div>

                  {/* Indexador */}
                  <div>
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      Tipo de remuneração
                    </span>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ["cdi", "% do CDI", 110],
                          ["ipca", "IPCA +", 6.5],
                          ["prefixado", "Prefixado", 14.2],
                        ] as const
                      ).map(([idx, lbl, defRate]) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setRfIndex(idx);
                            setRfRate(defRate);
                          }}
                          className={`cursor-pointer rounded-lg border py-2 text-[12.5px] font-medium transition-colors ${
                            rfIndex === idx
                              ? "border-[#121714] bg-[#121714] text-white"
                              : "border-[#DAD7CE] bg-[#FCFBF8] text-[#4A534E] hover:border-[#121714]"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-[#3D4540]">
                        {rfIndex === "cdi"
                          ? "Percentual do CDI (%)"
                          : rfIndex === "ipca"
                            ? "Taxa real além do IPCA (%)"
                            : "Taxa prefixada (% a.a.)"}
                      </span>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={rfRate}
                        onChange={(e) =>
                          setRfRate(Math.max(0, parseNum(e.target.value, 0)))
                        }
                        className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-[#3D4540]">
                        Prazo (dias corridos)
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="10950"
                        value={rfDays}
                        onChange={(e) =>
                          setRfDays(Math.max(1, Math.round(parseNum(e.target.value, 1))))
                        }
                        className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                      />
                    </label>
                  </div>

                  {/* Presets de prazo */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      [15, "15d (IOF)"],
                      [90, "90d"],
                      [180, "180d"],
                      [365, "1 ano"],
                      [721, "2 anos (15% IR)"],
                      [1825, "5 anos"],
                    ].map(([d, label]) => (
                      <button
                        key={String(d)}
                        type="button"
                        onClick={() => setRfDays(Number(d))}
                        className={`cursor-pointer rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
                          rfDays === d
                            ? "border-[#1C5D3A] bg-[#EDF5EF] font-medium text-[#144327]"
                            : "border-[#E2E0D8] bg-white text-[#5B645F] hover:border-[#121714]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Toggles IR & Custódia */}
                  <div className="flex flex-wrap gap-3 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] text-[#3D4540]">
                      <input
                        type="checkbox"
                        checked={rfTaxExempt}
                        onChange={(e) => setRfTaxExempt(e.target.checked)}
                        className="size-4 accent-[#1C5D3A]"
                      />
                      <span>Isento de IR/IOF (LCI, LCA, CRI, CRA)</span>
                    </label>

                    <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] text-[#3D4540]">
                      <input
                        type="checkbox"
                        checked={rfCustody}
                        onChange={(e) => setRfCustody(e.target.checked)}
                        className="size-4 accent-[#1C5D3A]"
                      />
                      <span>Custódia B3 (0,20% a.a.)</span>
                    </label>
                  </div>

                  {/* Equivalência CDB <-> LCI instantânea */}
                  {rfIndex === "cdi" && (
                    <div className="rounded-xl border border-[#DCE5DE] bg-[#F4F8F5] p-3 text-[12.5px] text-[#234330]">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#3B6B4D]">
                        Equivalência Fiscal (faixa IR {formatPct(rfIrForDays, 1)})
                      </p>
                      <p className="mt-1">
                        {rfTaxExempt ? (
                          <>
                            <strong>{formatPct(rfRate, 1)} do CDI isento</strong>{" "}
                            rende o mesmo que um CDB tributado a{" "}
                            <strong className="font-mono">
                              {formatPct(
                                equivalentTaxablePercent(rfRate, rfIrForDays),
                                2
                              )}{" "}
                              do CDI
                            </strong>
                            .
                          </>
                        ) : (
                          <>
                            <strong>{formatPct(rfRate, 1)} do CDI tributado</strong>{" "}
                            rende o mesmo que uma LCI/LCA isenta a{" "}
                            <strong className="font-mono">
                              {formatPct(
                                equivalentExemptPercent(rfRate, rfIrForDays),
                                2
                              )}{" "}
                              do CDI
                            </strong>
                            .
                          </>
                        )}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Results & Comparison */}
              <div className="space-y-5 lg:col-span-7">
                {/* Headline KPI Cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#121714] bg-[#121714] p-4 text-[#F6F5F0]">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#A2ACA6]">
                      Valor Líquido Final
                    </p>
                    <p className="mt-2 font-mono text-[22px] font-semibold tabular-nums text-white">
                      {formatBRL(rfResult.netTotal)}
                    </p>
                    <p className="mt-1 font-mono text-[11.5px] text-[#7FE0A3]">
                      +{formatBRL(rfResult.netYield)} lucro líquido
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E2E0D8] bg-white p-4">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#66706A]">
                      Poder de Compra Real
                    </p>
                    <p className="mt-2 font-mono text-[20px] font-semibold tabular-nums text-[#121714]">
                      {formatBRL(rfResult.realNetTotal)}
                    </p>
                    <p className="mt-1 font-mono text-[11.5px] text-[#B45309]">
                      Real: {formatPct(rfResult.realAnnualNetRate)} a.a.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E2E0D8] bg-white p-4">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#66706A]">
                      Impostos &amp; Taxas
                    </p>
                    <p className="mt-2 font-mono text-[20px] font-semibold tabular-nums text-[#991B1B]">
                      -
                      {formatBRL(
                        rfResult.irAmount +
                          rfResult.iofAmount +
                          rfResult.custodyAmount
                      )}
                    </p>
                    <p className="mt-1 font-mono text-[11.5px] text-[#5B645F]">
                      {rfTaxExempt
                        ? "Isento de IR/IOF"
                        : `IR ${formatPct(rfResult.irRate, 1)}${
                            rfResult.iofRate > 0
                              ? ` · IOF ${rfResult.iofRate}%`
                              : ""
                          }`}
                    </p>
                  </div>
                </div>

                {/* Detailed Breakdown */}
                <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-[#121714]">
                      Comparação líquida no mesmo prazo ({rfDays} dias)
                    </h3>
                    <span className="font-mono text-[11.5px] text-[#66706A]">
                      Aportado: {formatBRL(rfResult.totalInvested)}
                    </span>
                  </div>

                  <div className="mt-4 space-y-3.5">
                    {rfComparisonBars.map((bar) => {
                      const pctWidth = Math.max(
                        6,
                        Math.min(100, (bar.netYield / maxBarYield) * 100)
                      );
                      return (
                        <div key={bar.label}>
                          <div className="flex items-baseline justify-between gap-2 text-[13px]">
                            <span
                              className={
                                bar.highlight
                                  ? "font-semibold text-[#121714]"
                                  : "text-[#4B534E]"
                              }
                            >
                              {bar.label}
                            </span>
                            <div className="flex items-baseline gap-2 font-mono text-[12.5px] tabular-nums">
                              <span className="font-semibold text-[#121714]">
                                {formatBRL(bar.netTotal)}
                              </span>
                              <span className="text-[11px] text-[#1C5D3A]">
                                (+{formatBRL(bar.netYield, 0)})
                              </span>
                            </div>
                          </div>
                          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EFECE4]">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                bar.highlight ? "bg-[#1C5D3A]" : "bg-[#9CA69F]"
                              }`}
                              style={{ width: `${pctWidth}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Granular stats grid */}
                  <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-[#ECEAE2] pt-4 text-[12px] sm:grid-cols-4">
                    <div>
                      <dt className="text-[#66706A]">Taxa bruta</dt>
                      <dd className="mt-0.5 font-mono font-medium text-[#121714]">
                        {formatPct(rfResult.nominalAnnualRate)} a.a.
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#66706A]">Rendimento bruto</dt>
                      <dd className="mt-0.5 font-mono font-medium text-[#121714]">
                        {formatBRL(rfResult.grossYield)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#66706A]">Taxa líquida anual</dt>
                      <dd className="mt-0.5 font-mono font-medium text-[#1C5D3A]">
                        {formatPct(rfResult.effectiveAnnualNetRate)} a.a.
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#66706A]">Taxa líquida mensal</dt>
                      <dd className="mt-0.5 font-mono font-medium text-[#1C5D3A]">
                        {formatPct(rfResult.effectiveMonthlyNetRate)} a.m.
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Fórmulas abertas */}
                <div className="rounded-2xl border border-[#E2E0D8] bg-[#FAF9F5] p-4">
                  <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#121714]">
                    <Sigma className="size-4 text-[#1C5D3A]" />
                    <span>Fórmulas aplicadas neste cálculo</span>
                  </div>
                  <div className="mt-2.5 space-y-1.5 font-mono text-[11.5px] leading-relaxed text-[#454D48]">
                    <p>
                      • Taxa bruta anual:{" "}
                      {rfIndex === "cdi"
                        ? `i = CDI × (${rfRate}% / 100) = ${formatPct(macro.cdi)} × ${(rfRate / 100).toFixed(2)} = ${formatPct(rfResult.nominalAnnualRate)}`
                        : rfIndex === "ipca"
                          ? `i = (1 + IPCA)(1 + taxa) - 1 = (1 + ${(macro.ipca / 100).toFixed(4)})(1 + ${(rfRate / 100).toFixed(4)}) - 1 = ${formatPct(rfResult.nominalAnnualRate)}`
                          : `i = ${formatPct(rfRate)} a.a. prefixado`}
                    </p>
                    <p>
                      • Capitalização diária (365d): M = C × (1 + i)^(d/365) · IOF({rfDays}d) ={" "}
                      {rfIofForDays}% · IR({rfDays}d) = {formatPct(rfIrForDays, 1)}
                    </p>
                    <p>
                      • Poder de compra real (Fisher): M_real = M_líq / (1 +{" "}
                      {formatPct(macro.ipca)})^({(rfDays / 365).toFixed(2)}) ={" "}
                      {formatBRL(rfResult.realNetTotal)}
                    </p>
                    <p>
                      • Regra Poupança (Selic {macro.selic > 8.5 ? "> 8,5%" : "≤ 8,5%"}):{" "}
                      {macro.selic > 8.5
                        ? "(1,005^12 - 1) + TR"
                        : "70% da Selic + TR"}{" "}
                      = {formatPct(rfBenchmarks.poupRate)} a.a.
                    </p>
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {/* ================= ABA 2: JUROS COMPOSTOS ================= */}
          {activeTab === "compostos" && (
            <motion.section
              key="compostos"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5 lg:col-span-4">
                <h2 className="font-serif text-[24px] leading-tight text-[#121714]">
                  Juros Compostos
                </h2>
                <p className="mt-1 text-[13px] text-[#5B645F]">
                  Compare o montante nominal com o poder de compra real ajustado pelo IPCA.
                </p>

                <div className="mt-5 space-y-4">
                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      Patrimônio inicial (R$)
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={jcPrincipal}
                      onChange={(e) =>
                        setJcPrincipal(Math.max(0, parseNum(e.target.value, 0)))
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      Aporte mensal (R$)
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={jcMonthly}
                      onChange={(e) =>
                        setJcMonthly(Math.max(0, parseNum(e.target.value, 0)))
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-medium text-[#3D4540]">
                        Rentabilidade anual (% a.a.)
                      </span>
                      <span className="font-mono text-[11px] text-[#1C5D3A]">
                        {formatPct(annualToMonthly(jcRate))} a.m.
                      </span>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      step="0.25"
                      value={jcRate}
                      onChange={(e) =>
                        setJcRate(Math.max(0, parseNum(e.target.value, 0)))
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setJcRate(macro.cdi)}
                      className="cursor-pointer rounded-md border border-[#E2E0D8] bg-[#FCFBF8] px-2 py-1 font-mono text-[11px] text-[#454D48] hover:border-[#121714]"
                    >
                      CDI ({formatPct(macro.cdi)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setJcRate(macro.selic)}
                      className="cursor-pointer rounded-md border border-[#E2E0D8] bg-[#FCFBF8] px-2 py-1 font-mono text-[11px] text-[#454D48] hover:border-[#121714]"
                    >
                      Selic ({formatPct(macro.selic)})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setJcRate(
                          Number(
                            (((1 + macro.ipca / 100) * 1.06 - 1) * 100).toFixed(2)
                          )
                        )
                      }
                      className="cursor-pointer rounded-md border border-[#E2E0D8] bg-[#FCFBF8] px-2 py-1 font-mono text-[11px] text-[#454D48] hover:border-[#121714]"
                    >
                      IPCA + 6%
                    </button>
                  </div>

                  <label className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-medium text-[#3D4540]">
                        Horizonte (anos)
                      </span>
                      <span className="font-mono text-[12px] font-semibold text-[#121714]">
                        {jcYears} anos ({jcYears * 12} meses)
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="40"
                      value={jcYears}
                      onChange={(e) => setJcYears(Number(e.target.value))}
                      className="w-full accent-[#1C5D3A]"
                    />
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] text-[#3D4540]">
                    <input
                      type="checkbox"
                      checked={jcAdjustContrib}
                      onChange={(e) => setJcAdjustContrib(e.target.checked)}
                      className="size-4 accent-[#1C5D3A]"
                    />
                    <span>Reajustar aporte anual pelo IPCA ({formatPct(macro.ipca)})</span>
                  </label>
                </div>
              </div>

              <div className="space-y-5 lg:col-span-8">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#121714] bg-[#121714] p-4 text-white">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#A2ACA6]">
                      Montante Nominal ({jcYears}a)
                    </p>
                    <p className="mt-2 font-mono text-[22px] font-semibold tabular-nums">
                      {formatBRL(compoundLast.nominalTotal, 0)}
                    </p>
                    <p className="mt-1 font-mono text-[11.5px] text-[#7FE0A3]">
                      {(
                        compoundLast.nominalTotal /
                        Math.max(1, compoundLast.invested)
                      )
                        .toFixed(2)
                        .replace(".", ",")}
                      × sobre o aportado
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E2E0D8] bg-white p-4">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#66706A]">
                      Poder de Compra Real
                    </p>
                    <p className="mt-2 font-mono text-[20px] font-semibold tabular-nums text-[#B45309]">
                      {formatBRL(compoundLast.realTotal, 0)}
                    </p>
                    <p className="mt-1 font-mono text-[11.5px] text-[#5B645F]">
                      Juro real: {formatPct(fisherRealRate(jcRate, macro.ipca))} a.a.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E2E0D8] bg-white p-4">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#66706A]">
                      Total em Juros
                    </p>
                    <p className="mt-2 font-mono text-[20px] font-semibold tabular-nums text-[#1C5D3A]">
                      +{formatBRL(compoundLast.interest, 0)}
                    </p>
                    <p className="mt-1 font-mono text-[11.5px] text-[#5B645F]">
                      Aportado: {formatBRL(compoundLast.invested, 0)}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5">
                  <GrowthChart rows={compoundRows} />

                  <div className="mt-4 flex items-center justify-between border-t border-[#ECEAE2] pt-3">
                    <span className="font-mono text-[11.5px] text-[#5B645F]">
                      i_m = (1 + {formatPct(jcRate)})^(1/12) - 1 ={" "}
                      {formatPct(annualToMonthly(jcRate), 3)} a.m.
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAnnualTable((v) => !v)}
                      className="cursor-pointer font-mono text-[12px] font-medium text-[#1C5D3A] hover:underline"
                    >
                      {showAnnualTable
                        ? "Ocultar tabela anual"
                        : "Ver tabela ano a ano"}
                    </button>
                  </div>

                  {showAnnualTable && (
                    <div className="mt-4 max-h-64 overflow-auto rounded-xl border border-[#E6E4DC]">
                      <table className="w-full text-left font-mono text-[12px] tabular-nums">
                        <thead className="sticky top-0 bg-[#F6F5F0] text-[#5B645F]">
                          <tr>
                            <th className="px-3 py-2">Ano</th>
                            <th className="px-3 py-2">Aportado</th>
                            <th className="px-3 py-2">Juros</th>
                            <th className="px-3 py-2">Nominal</th>
                            <th className="px-3 py-2">Real (hoje)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#ECEAE2]">
                          {compoundRows.slice(1).map((r) => (
                            <tr key={r.year} className="hover:bg-[#FAF9F5]">
                              <td className="px-3 py-1.5 font-medium">{r.year}</td>
                              <td className="px-3 py-1.5">
                                {formatBRL(r.invested, 0)}
                              </td>
                              <td className="px-3 py-1.5 text-[#1C5D3A]">
                                {formatBRL(r.interest, 0)}
                              </td>
                              <td className="px-3 py-1.5 font-medium">
                                {formatBRL(r.nominalTotal, 0)}
                              </td>
                              <td className="px-3 py-1.5 text-[#B45309]">
                                {formatBRL(r.realTotal, 0)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </motion.section>
          )}

          {/* ================= ABA 3: INDEPENDÊNCIA FINANCEIRA (FIRE) ================= */}
          {activeTab === "fire" && (
            <motion.section
              key="fire"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5 lg:col-span-5">
                <h2 className="font-serif text-[24px] leading-tight text-[#121714]">
                  Independência Financeira (FIRE)
                </h2>
                <p className="mt-1 text-[13px] text-[#5B645F]">
                  Cálculo em valores reais (acima da inflação) baseado na taxa de retirada segura.
                </p>

                <div className="mt-5 space-y-4">
                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      Renda passiva mensal desejada hoje (R$)
                    </span>
                    <input
                      type="number"
                      min="500"
                      step="500"
                      value={fireMonthlyIncome}
                      onChange={(e) =>
                        setFireMonthlyIncome(
                          Math.max(100, parseNum(e.target.value, 1000))
                        )
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-[#3D4540]">
                        Patrimônio atual (R$)
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="5000"
                        value={fireCurrentWealth}
                        onChange={(e) =>
                          setFireCurrentWealth(
                            Math.max(0, parseNum(e.target.value, 0))
                          )
                        }
                        className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-[#3D4540]">
                        Aporte mensal (R$)
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="250"
                        value={fireMonthlyContrib}
                        onChange={(e) =>
                          setFireMonthlyContrib(
                            Math.max(0, parseNum(e.target.value, 0))
                          )
                        }
                        className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-[#3D4540]">
                        Taxa de retirada (SWR % a.a.)
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="12"
                        step="0.5"
                        value={fireSwr}
                        onChange={(e) =>
                          setFireSwr(Math.max(1, parseNum(e.target.value, 4)))
                        }
                        className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-[#3D4540]">
                        Juro real na acumulação (% a.a.)
                      </span>
                      <input
                        type="number"
                        min="0"
                        max="20"
                        step="0.5"
                        value={fireRealReturn}
                        onChange={(e) =>
                          setFireRealReturn(
                            Math.max(0, parseNum(e.target.value, 6))
                          )
                        }
                        className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFireSwr(4.0)}
                      className="cursor-pointer rounded-md border border-[#E2E0D8] bg-[#FCFBF8] px-2.5 py-1 font-mono text-[11px] hover:border-[#121714]"
                    >
                      Regra dos 4% (Trinity)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFireSwr(6.0)}
                      className="cursor-pointer rounded-md border border-[#E2E0D8] bg-[#FCFBF8] px-2.5 py-1 font-mono text-[11px] hover:border-[#121714]"
                    >
                      Dividendos 6% a.a.
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFireRealReturn(Number(realCdiAnnual.toFixed(1)))
                      }
                      className="cursor-pointer rounded-md border border-[#E2E0D8] bg-[#FCFBF8] px-2.5 py-1 font-mono text-[11px] hover:border-[#121714]"
                    >
                      Usar juro real CDI ({formatPct(realCdiAnnual, 1)})
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-5 lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#121714] bg-[#121714] p-5 text-white">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#A2ACA6]">
                      Patrimônio-Alvo (Número FIRE)
                    </p>
                    <p className="mt-2 font-mono text-[26px] font-semibold tabular-nums">
                      {formatBRL(fireResult.targetWealth, 0)}
                    </p>
                    <p className="mt-1 font-mono text-[11.5px] text-[#7FE0A3]">
                      Para gerar {formatBRL(fireMonthlyIncome, 0)}/mês a{" "}
                      {formatPct(fireSwr, 1)} a.a.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#66706A]">
                      Tempo Estimado Até a Meta
                    </p>
                    <p className="mt-2 font-serif text-[30px] leading-tight text-[#121714]">
                      {formatYearsMonths(fireResult.monthsToFire)}
                    </p>
                    <p className="mt-1 text-[12.5px] text-[#5B645F]">
                      Renda passiva atual:{" "}
                      <strong className="font-mono text-[#121714]">
                        {formatBRL(fireResult.currentPassiveMonthly, 0)}/mês
                      </strong>
                    </p>
                  </div>
                </div>

                {/* Progress & Sensitivity */}
                <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[13px] font-medium text-[#121714]">
                      Progresso atual rumo à independência
                    </span>
                    <span className="font-mono text-[14px] font-semibold text-[#1C5D3A]">
                      {formatPct(fireResult.progressPct, 1)}
                    </span>
                  </div>
                  <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-[#EFECE4]">
                    <div
                      className="h-full rounded-full bg-[#1C5D3A] transition-all duration-300"
                      style={{ width: `${Math.max(2, fireResult.progressPct)}%` }}
                    />
                  </div>

                  {fireResult.monthsFasterWithPlus500 !== null &&
                    fireResult.monthsFasterWithPlus500 > 0 && (
                      <div className="mt-4 rounded-xl border border-[#DCE5DE] bg-[#F4F8F5] p-3.5 text-[13px] text-[#234330]">
                        <strong>Sensibilidade de aporte:</strong> aumentar o aporte
                        em <strong>+R$ 500/mês</strong> antecipa sua independência
                        financeira em{" "}
                        <strong className="font-mono">
                          {formatYearsMonths(fireResult.monthsFasterWithPlus500)}
                        </strong>
                        .
                      </div>
                    )}

                  <div className="mt-4 rounded-xl border border-[#ECEAE2] bg-[#FAF9F5] p-3.5 font-mono text-[11.5px] leading-relaxed text-[#454D48]">
                    <p>
                      • Número FIRE = (Renda Mensal × 12) / SWR = (
                      {formatBRL(fireMonthlyIncome, 0)} × 12) /{" "}
                      {(fireSwr / 100).toFixed(3)} ={" "}
                      {formatBRL(fireResult.targetWealth, 0)}
                    </p>
                    <p className="mt-1">
                      • Taxa mensal real = (1 + {formatPct(fireRealReturn)})^(1/12)
                      - 1 = {formatPct(annualToMonthly(fireRealReturn), 3)} a.m.
                    </p>
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {/* ================= ABA 4: AÇÕES & FIIS (BAZIN, GRAHAM, MAGIC NUMBER) ================= */}
          {activeTab === "acoes" && (
            <motion.section
              key="acoes"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5 lg:col-span-5">
                <h2 className="font-serif text-[24px] leading-tight text-[#121714]">
                  Valuation: Bazin, Graham &amp; Número Mágico
                </h2>
                <p className="mt-1 text-[13px] text-[#5B645F]">
                  Informe os indicadores fundamentalistas do ativo ou teste um perfil pronto.
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {EQUITY_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => {
                        setEqPrice(p.price);
                        setEqAnnualDiv(p.annualDividend);
                        setEqEps(p.eps);
                        setEqBvps(p.bvps);
                        setEqMonthlyDiv(p.monthlyDividend);
                      }}
                      className="cursor-pointer rounded-full border border-[#DAD7CE] bg-[#FCFBF8] px-2.5 py-1 text-[11.5px] font-medium text-[#3D4540] hover:border-[#121714]"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      Cotação atual (R$)
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.01"
                      value={eqPrice}
                      onChange={(e) =>
                        setEqPrice(Math.max(0.01, parseNum(e.target.value, 1)))
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      DPA 12m (R$/ação)
                    </span>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      value={eqAnnualDiv}
                      onChange={(e) =>
                        setEqAnnualDiv(Math.max(0, parseNum(e.target.value, 0)))
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      DY Alvo Bazin (%)
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      max="20"
                      value={eqTargetDy}
                      onChange={(e) =>
                        setEqTargetDy(Math.max(1, parseNum(e.target.value, 6)))
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      Dividendo mensal (R$)
                    </span>
                    <input
                      type="number"
                      step="0.02"
                      min="0"
                      value={eqMonthlyDiv}
                      onChange={(e) =>
                        setEqMonthlyDiv(Math.max(0, parseNum(e.target.value, 0)))
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      LPA — Lucro/Ação (R$)
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      value={eqEps}
                      onChange={(e) => setEqEps(parseNum(e.target.value, 0))}
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      VPA — Valor Patr. (R$)
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      value={eqBvps}
                      onChange={(e) => setEqBvps(parseNum(e.target.value, 0))}
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* Bazin */}
                  <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#66706A]">
                      Preço Teto · Décio Bazin
                    </p>
                    <p className="mt-2 font-mono text-[26px] font-semibold tabular-nums text-[#121714]">
                      {formatBRL(equityResult.bazinCeilingPrice)}
                    </p>
                    <p
                      className={`mt-1 font-mono text-[12px] font-medium ${
                        equityResult.bazinMarginOfSafetyPct >= 0
                          ? "text-[#1C5D3A]"
                          : "text-[#991B1B]"
                      }`}
                    >
                      Margem:{" "}
                      {equityResult.bazinMarginOfSafetyPct >= 0 ? "+" : ""}
                      {formatPct(equityResult.bazinMarginOfSafetyPct, 1)} · DY atual:{" "}
                      {formatPct(equityResult.currentDividendYieldPct, 2)}
                    </p>
                    <p className="mt-2 font-mono text-[11px] text-[#66706A]">
                      PT = DPA / {(eqTargetDy / 100).toFixed(2)} = {formatBRL(eqAnnualDiv)} /{" "}
                      {(eqTargetDy / 100).toFixed(2)}
                    </p>
                  </div>

                  {/* Graham */}
                  <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#66706A]">
                      Valor Intrínseco · Benjamin Graham
                    </p>
                    <p className="mt-2 font-mono text-[26px] font-semibold tabular-nums text-[#121714]">
                      {equityResult.grahamIntrinsicValue !== null
                        ? formatBRL(equityResult.grahamIntrinsicValue)
                        : "N/A (LPA ≤ 0)"}
                    </p>
                    <p
                      className={`mt-1 font-mono text-[12px] font-medium ${
                        (equityResult.grahamMarginOfSafetyPct ?? -1) >= 0
                          ? "text-[#1C5D3A]"
                          : "text-[#66706A]"
                      }`}
                    >
                      {equityResult.grahamMarginOfSafetyPct !== null
                        ? `Margem: ${
                            equityResult.grahamMarginOfSafetyPct >= 0 ? "+" : ""
                          }${formatPct(equityResult.grahamMarginOfSafetyPct, 1)}`
                        : "Aplica-se a ações com LPA e VPA positivos"}
                    </p>
                    <p className="mt-2 font-mono text-[11px] text-[#66706A]">
                      VI = √(22,5 × LPA × VPA)
                      {equityResult.peRatio !== null && equityResult.pbRatio !== null
                        ? ` · P/L ${equityResult.peRatio.toFixed(1)}× · P/VP ${equityResult.pbRatio.toFixed(2)}×`
                        : ""}
                    </p>
                  </div>
                </div>

                {/* Magic Number */}
                <div className="rounded-2xl border border-[#121714] bg-[#121714] p-5 text-white">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#A2ACA6]">
                      Número Mágico (Efeito Bola de Neve)
                    </p>
                    <span className="font-mono text-[11px] text-[#7FE0A3]">
                      ⌈Cotação / Provento Mensal⌉
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <p className="font-mono text-[28px] font-semibold tabular-nums">
                        {equityResult.magicNumberShares !== null
                          ? `${equityResult.magicNumberShares} cotas`
                          : "—"}
                      </p>
                      <p className="mt-0.5 text-[12.5px] text-[#B8C0BB]">
                        Quantidade necessária para comprar 1 nova cota/mês só com dividendos.
                      </p>
                    </div>
                    <div className="sm:border-l sm:border-white/15 sm:pl-4">
                      <p className="font-mono text-[22px] font-semibold tabular-nums text-[#7FE0A3]">
                        {equityResult.magicNumberCapital !== null
                          ? formatBRL(equityResult.magicNumberCapital)
                          : "—"}
                      </p>
                      <p className="mt-0.5 text-[12.5px] text-[#B8C0BB]">
                        Capital estimado na cotação atual ({formatBRL(eqPrice)}).
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {/* ================= ABA 5: CONVERSOR DE TAXAS & MATRIZ FISCAL ================= */}
          {activeTab === "conversor" && (
            <motion.section
              key="conversor"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              {/* Conversor bidirecional */}
              <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5 lg:col-span-5">
                <h2 className="font-serif text-[24px] leading-tight text-[#121714]">
                  Conversor de Taxas Equivalentes
                </h2>
                <p className="mt-1 text-[13px] text-[#5B645F]">
                  Edite qualquer campo para converter instantaneamente em base composta (252 d.u. ANBIMA).
                </p>

                <div className="mt-5 space-y-3.5">
                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      Taxa efetiva anual (% a.a.)
                    </span>
                    <input
                      type="number"
                      step="0.25"
                      value={Number(convAnnual.toFixed(4))}
                      onChange={(e) =>
                        setConvAnnual(Math.max(0, parseNum(e.target.value, 0)))
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      Taxa efetiva mensal (% a.m.)
                    </span>
                    <input
                      type="number"
                      step="0.05"
                      value={Number(convMonthly.toFixed(4))}
                      onChange={(e) =>
                        setConvAnnual(
                          Math.max(0, monthlyToAnnual(parseNum(e.target.value, 0)))
                        )
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      Taxa por dia útil (% d.u. · 252 dias)
                    </span>
                    <input
                      type="number"
                      step="0.005"
                      value={Number(convBusinessDay.toFixed(5))}
                      onChange={(e) =>
                        setConvAnnual(
                          Math.max(
                            0,
                            businessDayToAnnual(parseNum(e.target.value, 0))
                          )
                        )
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-[#3D4540]">
                      Percentual do CDI atual ({formatPct(macro.cdi)})
                    </span>
                    <input
                      type="number"
                      step="1"
                      value={Number(convPctOfCdi.toFixed(2))}
                      onChange={(e) =>
                        setConvAnnual(
                          Math.max(0, (macro.cdi * parseNum(e.target.value, 0)) / 100)
                        )
                      }
                      className="h-10 rounded-lg border border-[#D8D5CC] bg-[#FCFBF8] px-3 font-mono text-[14px] outline-none focus:border-[#1C5D3A]"
                    />
                  </label>

                  <div className="rounded-xl border border-[#DCE5DE] bg-[#EDF5EF] p-3.5">
                    <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#285A3B]">
                      Juro Real (Equação de Fisher · IPCA {formatPct(macro.ipca)})
                    </p>
                    <p className="mt-1 font-mono text-[20px] font-semibold text-[#144327]">
                      {formatPct(convReal)} a.a.
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#3B6B4D]">
                      (1 + {(convAnnual / 100).toFixed(4)}) / (1 +{" "}
                      {(macro.ipca / 100).toFixed(4)}) - 1
                    </p>
                  </div>
                </div>
              </div>

              {/* Matriz de equivalência LCI/LCA -> CDB */}
              <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5 lg:col-span-7">
                <div className="flex items-center gap-2">
                  <BookOpen className="size-4 text-[#1C5D3A]" />
                  <h3 className="font-serif text-[22px] text-[#121714]">
                    Tabela de Equivalência: LCI / LCA → CDB
                  </h3>
                </div>
                <p className="mt-1 text-[13px] text-[#5B645F]">
                  Quanto um CDB tributado precisa pagar (% do CDI) para empatar com uma LCI/LCA isenta em cada faixa de prazo.
                </p>

                <div className="mt-4 overflow-x-auto rounded-xl border border-[#E6E4DC]">
                  <table className="w-full text-left font-mono text-[12.5px] tabular-nums">
                    <thead className="bg-[#F6F5F0] text-[11px] uppercase text-[#5B645F]">
                      <tr>
                        <th className="px-3 py-2.5">LCI / LCA</th>
                        <th className="px-3 py-2.5">≤ 180d (22,5%)</th>
                        <th className="px-3 py-2.5">181–360d (20%)</th>
                        <th className="px-3 py-2.5">361–720d (17,5%)</th>
                        <th className="px-3 py-2.5">&gt; 720d (15%)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECEAE2]">
                      {[80, 85, 88, 90, 92, 95, 100].map((exemptPct) => (
                        <tr key={exemptPct} className="hover:bg-[#FAF9F5]">
                          <td className="px-3 py-2 font-semibold text-[#1C5D3A]">
                            {exemptPct}% CDI
                          </td>
                          {[22.5, 20, 17.5, 15].map((ir) => (
                            <td key={ir} className="px-3 py-2 text-[#121714]">
                              {formatPct(
                                equivalentTaxablePercent(exemptPct, ir),
                                1
                              )}{" "}
                              CDI
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="mt-3 font-mono text-[11.5px] text-[#5B645F]">
                  Fórmula: CDB_equivalente = LCI_isenta / (1 - alíquota_IR)
                </p>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        <footer className="mt-10 border-t border-[#E2E0D8] pt-5 text-[12px] text-[#66706A]">
          Nexo Invest · Ferramenta matemática educacional. Os cálculos utilizam fórmulas financeiras oficiais brasileiras (IR/IOF regressivo, regra da Poupança, base 252 d.u. e Equação de Fisher) e não constituem recomendação de investimento.
        </footer>
      </main>
    </div>
  );
}
