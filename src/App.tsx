import { useMemo, useState } from "react";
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
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Progress,
  Separator,
  Slider,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "./components/ui/shadcn";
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
  const [macro, setMacro] = useState<MacroRates>(DEFAULT_MACRO);
  const [linkCdiToSelic, setLinkCdiToSelic] = useState(true);

  const updateSelic = (selicVal: number) => {
    const cleanSelic = Math.max(0, Math.min(40, selicVal));
    setMacro((prev) => ({
      ...prev,
      selic: cleanSelic,
      cdi: linkCdiToSelic
        ? Math.max(0, Number((cleanSelic - 0.1).toFixed(2)))
        : prev.cdi,
    }));
  };

  // Renda Fixa & CDI
  const [rfPrincipal, setRfPrincipal] = useState(50000);
  const [rfMonthly, setRfMonthly] = useState(1500);
  const [rfDays, setRfDays] = useState(721);
  const [rfIndex, setRfIndex] = useState<FixedIncomeIndex>("cdi");
  const [rfRate, setRfRate] = useState(110);
  const [rfTaxExempt, setRfTaxExempt] = useState(false);
  const [rfCustody, setRfCustody] = useState(false);

  // Juros Compostos
  const [jcPrincipal, setJcPrincipal] = useState(25000);
  const [jcMonthly, setJcMonthly] = useState(2000);
  const [jcRate, setJcRate] = useState(13.5);
  const [jcYears, setJcYears] = useState(15);
  const [jcAdjustContrib, setJcAdjustContrib] = useState(true);
  const [showAnnualTable, setShowAnnualTable] = useState(false);

  // FIRE
  const [fireMonthlyIncome, setFireMonthlyIncome] = useState(8000);
  const [fireCurrentWealth, setFireCurrentWealth] = useState(120000);
  const [fireMonthlyContrib, setFireMonthlyContrib] = useState(3000);
  const [fireSwr, setFireSwr] = useState(4.0);
  const [fireRealReturn, setFireRealReturn] = useState(6.5);

  // Ações & FIIs
  const [eqPrice, setEqPrice] = useState(34.5);
  const [eqAnnualDiv, setEqAnnualDiv] = useState(3.15);
  const [eqTargetDy, setEqTargetDy] = useState(6.0);
  const [eqEps, setEqEps] = useState(4.2);
  const [eqBvps, setEqBvps] = useState(21.8);
  const [eqMonthlyDiv, setEqMonthlyDiv] = useState(0.26);

  // Conversor
  const [convAnnual, setConvAnnual] = useState(14.65);

  const realCdiAnnual = useMemo(
    () => fisherRealRate(macro.cdi, macro.ipca),
    [macro.cdi, macro.ipca]
  );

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
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-[#FCFBF8]">
        <div className="mx-auto max-w-[1160px] px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary font-mono text-[15px] font-semibold text-primary-foreground">
                N<span className="text-[#4ADE80]">.</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-serif text-[24px] leading-none text-foreground">
                    Nexo Invest
                  </h1>
                  <Badge variant="emerald">Calculadora Real</Badge>
                </div>
                <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                  Selic, CDI, IPCA, IR/IOF regressivo, Fisher, FIRE, Bazin e Graham com fórmulas abertas.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {MACRO_SCENARIOS.map((sc) => (
                <Button
                  key={sc.label}
                  size="xs"
                  variant={
                    Math.abs(macro.selic - sc.selic) < 0.01 ? "default" : "outline"
                  }
                  onClick={() => {
                    setLinkCdiToSelic(true);
                    setMacro({
                      selic: sc.selic,
                      cdi: Number((sc.selic - 0.1).toFixed(2)),
                      ipca: sc.ipca,
                      tr: sc.tr,
                    });
                  }}
                >
                  {sc.label}
                </Button>
              ))}
              <Button
                size="icon"
                variant="outline"
                title="Restaurar taxas padrão"
                aria-label="Restaurar taxas padrão"
                onClick={() => {
                  setLinkCdiToSelic(true);
                  setMacro(DEFAULT_MACRO);
                }}
              >
                <RotateCcw className="size-3.5" />
              </Button>
            </div>
          </div>

          {/* Global Editable Macro Strip */}
          <Card className="mt-4 bg-background/80">
            <CardContent className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-5">
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">
                  Selic Meta (% a.a.)
                </span>
                <Input
                  type="number"
                  step="0.25"
                  min="0"
                  max="40"
                  value={macro.selic}
                  onChange={(e) => updateSelic(parseNum(e.target.value, 0))}
                  className="bg-card"
                />
              </label>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="macro-cdi"
                    className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground"
                  >
                    CDI (% a.a.)
                  </label>
                  <button
                    type="button"
                    onClick={() => setLinkCdiToSelic((v) => !v)}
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
                <Input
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
                  className="bg-card"
                />
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">
                  IPCA (% a.a.)
                </span>
                <Input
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
                  className="bg-card"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">
                  TR (% a.a.)
                </span>
                <Input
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
                  className="bg-card"
                />
              </label>

              <div className="col-span-2 flex flex-col justify-center rounded-lg border border-[#CCE0D2] bg-[#EDF5EF] px-3 py-1.5 sm:col-span-1">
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
            </CardContent>
          </Card>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6 sm:py-7">
        <Tabs defaultValue="renda-fixa" className="space-y-6">
          <TabsList className="w-full justify-start sm:w-auto">
            <TabsTrigger value="renda-fixa">
              <Landmark className="size-3.5" />
              <span>Renda Fixa &amp; CDI</span>
            </TabsTrigger>
            <TabsTrigger value="compostos">
              <TrendingUp className="size-3.5" />
              <span>Juros Compostos</span>
            </TabsTrigger>
            <TabsTrigger value="fire">
              <Flame className="size-3.5" />
              <span>Independência (FIRE)</span>
            </TabsTrigger>
            <TabsTrigger value="acoes">
              <Calculator className="size-3.5" />
              <span>Ações &amp; FIIs</span>
            </TabsTrigger>
            <TabsTrigger value="conversor">
              <ArrowRightLeft className="size-3.5" />
              <span>Conversor &amp; IR</span>
            </TabsTrigger>
          </TabsList>

          {/* ================= RENDA FIXA & CDI ================= */}
          <TabsContent value="renda-fixa" className="mt-0">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Simulador de Renda Fixa &amp; CDI</CardTitle>
                  <CardDescription>
                    Aplica tabela regressiva de IR, IOF (&lt; 30 dias), custódia B3 e poder de compra real.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">Valor inicial (R$)</span>
                      <Input
                        type="number"
                        min="0"
                        step="1000"
                        value={rfPrincipal}
                        onChange={(e) =>
                          setRfPrincipal(Math.max(0, parseNum(e.target.value, 0)))
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">Aporte mensal (R$)</span>
                      <Input
                        type="number"
                        min="0"
                        step="100"
                        value={rfMonthly}
                        onChange={(e) =>
                          setRfMonthly(Math.max(0, parseNum(e.target.value, 0)))
                        }
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[12px] font-medium">Indexador</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ["cdi", "% do CDI", 110],
                          ["ipca", "IPCA +", 6.5],
                          ["prefixado", "Prefixado", 14.2],
                        ] as const
                      ).map(([idx, lbl, defRate]) => (
                        <Button
                          key={idx}
                          size="sm"
                          variant={rfIndex === idx ? "default" : "outline"}
                          onClick={() => {
                            setRfIndex(idx);
                            setRfRate(defRate);
                          }}
                        >
                          {lbl}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">
                        {rfIndex === "cdi"
                          ? "Percentual do CDI (%)"
                          : rfIndex === "ipca"
                            ? "Taxa real IPCA+ (%)"
                            : "Taxa prefixada (% a.a.)"}
                      </span>
                      <Input
                        type="number"
                        step="0.5"
                        min="0"
                        value={rfRate}
                        onChange={(e) =>
                          setRfRate(Math.max(0, parseNum(e.target.value, 0)))
                        }
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">Prazo (dias corridos)</span>
                      <Input
                        type="number"
                        min="1"
                        max="10950"
                        value={rfDays}
                        onChange={(e) =>
                          setRfDays(Math.max(1, Math.round(parseNum(e.target.value, 1))))
                        }
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      [15, "15d (IOF)"],
                      [90, "90d"],
                      [180, "180d"],
                      [365, "1 ano"],
                      [721, "2 anos (15% IR)"],
                      [1825, "5 anos"],
                    ].map(([d, label]) => (
                      <Button
                        key={String(d)}
                        size="xs"
                        variant={rfDays === d ? "secondary" : "outline"}
                        onClick={() => setRfDays(Number(d))}
                        className={rfDays === d ? "border-[#1C5D3A] bg-[#EDF5EF] text-[#144327]" : ""}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>

                  <Separator />

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="rf-exempt" className="text-[12.5px] font-medium">
                        Isento de IR/IOF (LCI, LCA, CRI, CRA)
                      </label>
                      <Switch
                        id="rf-exempt"
                        checked={rfTaxExempt}
                        onCheckedChange={setRfTaxExempt}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="rf-custody" className="text-[12.5px] font-medium">
                        Custódia B3 (0,20% a.a.)
                      </label>
                      <Switch
                        id="rf-custody"
                        checked={rfCustody}
                        onCheckedChange={setRfCustody}
                      />
                    </div>
                  </div>

                  {rfIndex === "cdi" && (
                    <div className="rounded-lg border border-[#CCE0D2] bg-[#F4F8F5] p-3 text-[12.5px] text-[#234330]">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#3B6B4D]">
                        Equivalência Fiscal (IR {formatPct(rfIrForDays, 1)})
                      </p>
                      <p className="mt-1">
                        {rfTaxExempt ? (
                          <>
                            <strong>{formatPct(rfRate, 1)} CDI isento</strong> equivale a{" "}
                            <strong className="font-mono">
                              {formatPct(equivalentTaxablePercent(rfRate, rfIrForDays), 2)}{" "}
                              CDI tributado
                            </strong>
                            .
                          </>
                        ) : (
                          <>
                            <strong>{formatPct(rfRate, 1)} CDI tributado</strong> equivale a{" "}
                            <strong className="font-mono">
                              {formatPct(equivalentExemptPercent(rfRate, rfIrForDays), 2)}{" "}
                              CDI isento (LCI/LCA)
                            </strong>
                            .
                          </>
                        )}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="space-y-5 lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Card className="border-primary bg-primary text-primary-foreground">
                    <CardContent className="p-4">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#A2ACA6]">
                        Valor Líquido Final
                      </p>
                      <p className="mt-2 font-mono text-[22px] font-semibold tabular-nums text-white">
                        {formatBRL(rfResult.netTotal)}
                      </p>
                      <p className="mt-1 font-mono text-[11.5px] text-[#7FE0A3]">
                        +{formatBRL(rfResult.netYield)} lucro líquido
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-4">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">
                        Poder de Compra Real
                      </p>
                      <p className="mt-2 font-mono text-[20px] font-semibold tabular-nums">
                        {formatBRL(rfResult.realNetTotal)}
                      </p>
                      <p className="mt-1 font-mono text-[11.5px] text-[#B45309]">
                        Real: {formatPct(rfResult.realAnnualNetRate)} a.a.
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-4">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted-foreground">
                        Impostos &amp; Taxas
                      </p>
                      <p className="mt-2 font-mono text-[20px] font-semibold tabular-nums text-[#991B1B]">
                        -
                        {formatBRL(
                          rfResult.irAmount + rfResult.iofAmount + rfResult.custodyAmount
                        )}
                      </p>
                      <p className="mt-1 font-mono text-[11.5px] text-muted-foreground">
                        {rfTaxExempt
                          ? "Isento de IR/IOF"
                          : `IR ${formatPct(rfResult.irRate, 1)}${
                              rfResult.iofRate > 0 ? ` · IOF ${rfResult.iofRate}%` : ""
                            }`}
                      </p>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardContent className="p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-[14px] font-semibold">
                        Comparação líquida ({rfDays} dias)
                      </h3>
                      <Badge variant="outline">
                        Aportado: {formatBRL(rfResult.totalInvested)}
                      </Badge>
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
                                    ? "font-semibold text-foreground"
                                    : "text-muted-foreground"
                                }
                              >
                                {bar.label}
                              </span>
                              <div className="flex items-baseline gap-2 font-mono text-[12.5px] tabular-nums">
                                <span className="font-semibold">
                                  {formatBRL(bar.netTotal)}
                                </span>
                                <span className="text-[11px] text-[#1C5D3A]">
                                  (+{formatBRL(bar.netYield, 0)})
                                </span>
                              </div>
                            </div>
                            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-secondary">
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

                    <Separator className="my-5" />

                    <dl className="grid grid-cols-2 gap-3 text-[12px] sm:grid-cols-4">
                      <div>
                        <dt className="text-muted-foreground">Taxa bruta</dt>
                        <dd className="mt-0.5 font-mono font-medium">
                          {formatPct(rfResult.nominalAnnualRate)} a.a.
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Rendimento bruto</dt>
                        <dd className="mt-0.5 font-mono font-medium">
                          {formatBRL(rfResult.grossYield)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Taxa líquida anual</dt>
                        <dd className="mt-0.5 font-mono font-medium text-[#1C5D3A]">
                          {formatPct(rfResult.effectiveAnnualNetRate)} a.a.
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Taxa líquida mensal</dt>
                        <dd className="mt-0.5 font-mono font-medium text-[#1C5D3A]">
                          {formatPct(rfResult.effectiveMonthlyNetRate)} a.m.
                        </dd>
                      </div>
                    </dl>
                  </CardContent>
                </Card>

                <Card className="bg-[#FAF9F5]">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 text-[12.5px] font-semibold">
                      <Sigma className="size-4 text-[#1C5D3A]" />
                      <span>Fórmulas aplicadas neste cálculo</span>
                    </div>
                    <div className="mt-2.5 space-y-1.5 font-mono text-[11.5px] leading-relaxed text-[#454D48]">
                      <p>
                        • Taxa bruta:{" "}
                        {rfIndex === "cdi"
                          ? `i = CDI × (${rfRate}% / 100) = ${formatPct(macro.cdi)} × ${(rfRate / 100).toFixed(2)} = ${formatPct(rfResult.nominalAnnualRate)}`
                          : rfIndex === "ipca"
                            ? `i = (1 + IPCA)(1 + taxa) - 1 = ${formatPct(rfResult.nominalAnnualRate)}`
                            : `i = ${formatPct(rfRate)} a.a. prefixado`}
                      </p>
                      <p>
                        • Capitalização (365d): M = C × (1 + i)^(d/365) · IOF({rfDays}d) ={" "}
                        {rfIofForDays}% · IR({rfDays}d) = {formatPct(rfIrForDays, 1)}
                      </p>
                      <p>
                        • Poder real (Fisher): M_real = M_líq / (1 + {formatPct(macro.ipca)})^(
                        {(rfDays / 365).toFixed(2)}) = {formatBRL(rfResult.realNetTotal)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* ================= JUROS COMPOSTOS ================= */}
          <TabsContent value="compostos" className="mt-0">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-4">
                <CardHeader>
                  <CardTitle>Juros Compostos</CardTitle>
                  <CardDescription>
                    Evolução nominal comparada ao poder de compra real ajustado pelo IPCA.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <label className="block space-y-1">
                    <span className="text-[12px] font-medium">Patrimônio inicial (R$)</span>
                    <Input
                      type="number"
                      min="0"
                      step="1000"
                      value={jcPrincipal}
                      onChange={(e) =>
                        setJcPrincipal(Math.max(0, parseNum(e.target.value, 0)))
                      }
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[12px] font-medium">Aporte mensal (R$)</span>
                    <Input
                      type="number"
                      min="0"
                      step="100"
                      value={jcMonthly}
                      onChange={(e) =>
                        setJcMonthly(Math.max(0, parseNum(e.target.value, 0)))
                      }
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-medium">Rentabilidade (% a.a.)</span>
                      <span className="font-mono text-[11px] text-[#1C5D3A]">
                        {formatPct(annualToMonthly(jcRate))} a.m.
                      </span>
                    </div>
                    <Input
                      type="number"
                      min="0"
                      max="60"
                      step="0.25"
                      value={jcRate}
                      onChange={(e) =>
                        setJcRate(Math.max(0, parseNum(e.target.value, 0)))
                      }
                    />
                  </label>

                  <div className="flex flex-wrap gap-1.5">
                    <Button size="xs" variant="outline" onClick={() => setJcRate(macro.cdi)}>
                      CDI ({formatPct(macro.cdi)})
                    </Button>
                    <Button size="xs" variant="outline" onClick={() => setJcRate(macro.selic)}>
                      Selic ({formatPct(macro.selic)})
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        setJcRate(
                          Number((((1 + macro.ipca / 100) * 1.06 - 1) * 100).toFixed(2))
                        )
                      }
                    >
                      IPCA + 6%
                    </Button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium">Horizonte</span>
                      <span className="font-mono font-semibold">
                        {jcYears} anos ({jcYears * 12}m)
                      </span>
                    </div>
                    <Slider
                      value={[jcYears]}
                      onValueChange={([v]) => setJcYears(v)}
                      min={1}
                      max={40}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label htmlFor="jc-ipca" className="text-[12.5px] font-medium">
                      Corrigir aportes pelo IPCA ({formatPct(macro.ipca)})
                    </label>
                    <Switch
                      id="jc-ipca"
                      checked={jcAdjustContrib}
                      onCheckedChange={setJcAdjustContrib}
                    />
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-5 lg:col-span-8">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Card className="border-primary bg-primary text-white">
                    <CardContent className="p-4">
                      <p className="font-mono text-[10.5px] uppercase text-[#A2ACA6]">
                        Montante Nominal ({jcYears}a)
                      </p>
                      <p className="mt-2 font-mono text-[22px] font-semibold tabular-nums">
                        {formatBRL(compoundLast.nominalTotal, 0)}
                      </p>
                      <p className="mt-1 font-mono text-[11.5px] text-[#7FE0A3]">
                        {(compoundLast.nominalTotal / Math.max(1, compoundLast.invested))
                          .toFixed(2)
                          .replace(".", ",")}
                        × sobre o aportado
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-4">
                      <p className="font-mono text-[10.5px] uppercase text-muted-foreground">
                        Poder de Compra Real
                      </p>
                      <p className="mt-2 font-mono text-[20px] font-semibold tabular-nums text-[#B45309]">
                        {formatBRL(compoundLast.realTotal, 0)}
                      </p>
                      <p className="mt-1 font-mono text-[11.5px] text-muted-foreground">
                        Real: {formatPct(fisherRealRate(jcRate, macro.ipca))} a.a.
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-4">
                      <p className="font-mono text-[10.5px] uppercase text-muted-foreground">
                        Total em Juros
                      </p>
                      <p className="mt-2 font-mono text-[20px] font-semibold tabular-nums text-[#1C5D3A]">
                        +{formatBRL(compoundLast.interest, 0)}
                      </p>
                      <p className="mt-1 font-mono text-[11.5px] text-muted-foreground">
                        Aportado: {formatBRL(compoundLast.invested, 0)}
                      </p>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardContent className="p-5">
                    <GrowthChart rows={compoundRows} />
                    <Separator className="my-4" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11.5px] text-muted-foreground">
                        i_m = (1 + {formatPct(jcRate)})^(1/12) - 1 ={" "}
                        {formatPct(annualToMonthly(jcRate), 3)} a.m.
                      </span>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => setShowAnnualTable((v) => !v)}
                      >
                        {showAnnualTable ? "Ocultar tabela anual" : "Ver tabela ano a ano"}
                      </Button>
                    </div>

                    {showAnnualTable && (
                      <div className="mt-4 max-h-60 overflow-auto rounded-lg border border-border">
                        <table className="w-full text-left font-mono text-[12px] tabular-nums">
                          <thead className="sticky top-0 bg-muted text-muted-foreground">
                            <tr>
                              <th className="px-3 py-2">Ano</th>
                              <th className="px-3 py-2">Aportado</th>
                              <th className="px-3 py-2">Juros</th>
                              <th className="px-3 py-2">Nominal</th>
                              <th className="px-3 py-2">Real (hoje)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {compoundRows.slice(1).map((r) => (
                              <tr key={r.year}>
                                <td className="px-3 py-1.5 font-medium">{r.year}</td>
                                <td className="px-3 py-1.5">{formatBRL(r.invested, 0)}</td>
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
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* ================= FIRE ================= */}
          <TabsContent value="fire" className="mt-0">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Independência Financeira (FIRE)</CardTitle>
                  <CardDescription>
                    Planejamento em valores reais (acima da inflação) baseado na taxa de retirada segura.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <label className="block space-y-1">
                    <span className="text-[12px] font-medium">
                      Renda passiva mensal desejada (R$ hoje)
                    </span>
                    <Input
                      type="number"
                      min="500"
                      step="500"
                      value={fireMonthlyIncome}
                      onChange={(e) =>
                        setFireMonthlyIncome(Math.max(100, parseNum(e.target.value, 1000)))
                      }
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">Patrimônio atual</span>
                      <Input
                        type="number"
                        min="0"
                        step="5000"
                        value={fireCurrentWealth}
                        onChange={(e) =>
                          setFireCurrentWealth(Math.max(0, parseNum(e.target.value, 0)))
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">Aporte mensal</span>
                      <Input
                        type="number"
                        min="0"
                        step="250"
                        value={fireMonthlyContrib}
                        onChange={(e) =>
                          setFireMonthlyContrib(Math.max(0, parseNum(e.target.value, 0)))
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">Retirada SWR (% a.a.)</span>
                      <Input
                        type="number"
                        min="1"
                        max="12"
                        step="0.5"
                        value={fireSwr}
                        onChange={(e) =>
                          setFireSwr(Math.max(1, parseNum(e.target.value, 4)))
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">Juro real (% a.a.)</span>
                      <Input
                        type="number"
                        min="0"
                        max="20"
                        step="0.5"
                        value={fireRealReturn}
                        onChange={(e) =>
                          setFireRealReturn(Math.max(0, parseNum(e.target.value, 6)))
                        }
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="xs" variant="outline" onClick={() => setFireSwr(4.0)}>
                      Regra 4%
                    </Button>
                    <Button size="xs" variant="outline" onClick={() => setFireSwr(6.0)}>
                      Dividendos 6%
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setFireRealReturn(Number(realCdiAnnual.toFixed(1)))}
                    >
                      Usar juro real CDI ({formatPct(realCdiAnnual, 1)})
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-4 lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Card className="border-primary bg-primary text-white">
                    <CardContent className="p-5">
                      <p className="font-mono text-[10.5px] uppercase text-[#A2ACA6]">
                        Número FIRE (Patrimônio-Alvo)
                      </p>
                      <p className="mt-2 font-mono text-[26px] font-semibold tabular-nums">
                        {formatBRL(fireResult.targetWealth, 0)}
                      </p>
                      <p className="mt-1 font-mono text-[11.5px] text-[#7FE0A3]">
                        Gera {formatBRL(fireMonthlyIncome, 0)}/mês a {formatPct(fireSwr, 1)} a.a.
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-5">
                      <p className="font-mono text-[10.5px] uppercase text-muted-foreground">
                        Prazo Estimado
                      </p>
                      <p className="mt-2 font-serif text-[30px] leading-tight">
                        {formatYearsMonths(fireResult.monthsToFire)}
                      </p>
                      <p className="mt-1 text-[12.5px] text-muted-foreground">
                        Renda passiva hoje:{" "}
                        <strong className="font-mono text-foreground">
                          {formatBRL(fireResult.currentPassiveMonthly, 0)}/mês
                        </strong>
                      </p>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardContent className="space-y-4 p-5">
                    <div>
                      <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                        <span className="font-medium">Progresso atual</span>
                        <span className="font-mono font-semibold text-[#1C5D3A]">
                          {formatPct(fireResult.progressPct, 1)}
                        </span>
                      </div>
                      <Progress value={fireResult.progressPct} />
                    </div>

                    {fireResult.monthsFasterWithPlus500 !== null &&
                      fireResult.monthsFasterWithPlus500 > 0 && (
                        <div className="rounded-lg border border-[#CCE0D2] bg-[#F4F8F5] p-3 text-[13px] text-[#234330]">
                          <strong>Sensibilidade:</strong> +R$ 500/mês no aporte antecipa sua
                          meta em{" "}
                          <strong className="font-mono">
                            {formatYearsMonths(fireResult.monthsFasterWithPlus500)}
                          </strong>
                          .
                        </div>
                      )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* ================= AÇÕES & FIIS ================= */}
          <TabsContent value="acoes" className="mt-0">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Bazin, Graham &amp; Número Mágico</CardTitle>
                  <CardDescription>
                    Informe os indicadores do ativo ou selecione um perfil pronto.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {EQUITY_PRESETS.map((p) => (
                      <Button
                        key={p.name}
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setEqPrice(p.price);
                          setEqAnnualDiv(p.annualDividend);
                          setEqEps(p.eps);
                          setEqBvps(p.bvps);
                          setEqMonthlyDiv(p.monthlyDividend);
                        }}
                      >
                        {p.name}
                      </Button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">Cotação (R$)</span>
                      <Input
                        type="number"
                        step="0.1"
                        min="0.01"
                        value={eqPrice}
                        onChange={(e) =>
                          setEqPrice(Math.max(0.01, parseNum(e.target.value, 1)))
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">DPA 12m (R$)</span>
                      <Input
                        type="number"
                        step="0.05"
                        min="0"
                        value={eqAnnualDiv}
                        onChange={(e) =>
                          setEqAnnualDiv(Math.max(0, parseNum(e.target.value, 0)))
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">DY Alvo Bazin (%)</span>
                      <Input
                        type="number"
                        step="0.5"
                        min="1"
                        max="20"
                        value={eqTargetDy}
                        onChange={(e) =>
                          setEqTargetDy(Math.max(1, parseNum(e.target.value, 6)))
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">Provento mensal (R$)</span>
                      <Input
                        type="number"
                        step="0.02"
                        min="0"
                        value={eqMonthlyDiv}
                        onChange={(e) =>
                          setEqMonthlyDiv(Math.max(0, parseNum(e.target.value, 0)))
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">LPA (R$)</span>
                      <Input
                        type="number"
                        step="0.1"
                        value={eqEps}
                        onChange={(e) => setEqEps(parseNum(e.target.value, 0))}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-medium">VPA (R$)</span>
                      <Input
                        type="number"
                        step="0.1"
                        value={eqBvps}
                        onChange={(e) => setEqBvps(parseNum(e.target.value, 0))}
                      />
                    </label>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-4 lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Card>
                    <CardContent className="p-5">
                      <p className="font-mono text-[10.5px] uppercase text-muted-foreground">
                        Preço Teto · Décio Bazin
                      </p>
                      <p className="mt-2 font-mono text-[26px] font-semibold tabular-nums">
                        {formatBRL(equityResult.bazinCeilingPrice)}
                      </p>
                      <p
                        className={`mt-1 font-mono text-[12px] font-medium ${
                          equityResult.bazinMarginOfSafetyPct >= 0
                            ? "text-[#1C5D3A]"
                            : "text-[#991B1B]"
                        }`}
                      >
                        Margem: {equityResult.bazinMarginOfSafetyPct >= 0 ? "+" : ""}
                        {formatPct(equityResult.bazinMarginOfSafetyPct, 1)} · DY{" "}
                        {formatPct(equityResult.currentDividendYieldPct, 2)}
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-5">
                      <p className="font-mono text-[10.5px] uppercase text-muted-foreground">
                        Valor Intrínseco · Graham
                      </p>
                      <p className="mt-2 font-mono text-[26px] font-semibold tabular-nums">
                        {equityResult.grahamIntrinsicValue !== null
                          ? formatBRL(equityResult.grahamIntrinsicValue)
                          : "N/A (LPA ≤ 0)"}
                      </p>
                      <p className="mt-1 font-mono text-[12px] text-muted-foreground">
                        {equityResult.grahamMarginOfSafetyPct !== null
                          ? `Margem: ${
                              equityResult.grahamMarginOfSafetyPct >= 0 ? "+" : ""
                            }${formatPct(equityResult.grahamMarginOfSafetyPct, 1)} · P/L ${equityResult.peRatio?.toFixed(1)}×`
                          : "Para ações com LPA e VPA positivos"}
                      </p>
                    </CardContent>
                  </Card>
                </div>

                <Card className="border-primary bg-primary text-white">
                  <CardContent className="p-5">
                    <p className="font-mono text-[10.5px] uppercase text-[#A2ACA6]">
                      Número Mágico (⌈Cotação / Provento Mensal⌉)
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <p className="font-mono text-[28px] font-semibold">
                          {equityResult.magicNumberShares !== null
                            ? `${equityResult.magicNumberShares} cotas`
                            : "—"}
                        </p>
                        <p className="mt-0.5 text-[12.5px] text-[#B8C0BB]">
                          Para comprar 1 nova cota por mês só com dividendos.
                        </p>
                      </div>
                      <div className="sm:border-l sm:border-white/15 sm:pl-4">
                        <p className="font-mono text-[22px] font-semibold text-[#7FE0A3]">
                          {equityResult.magicNumberCapital !== null
                            ? formatBRL(equityResult.magicNumberCapital)
                            : "—"}
                        </p>
                        <p className="mt-0.5 text-[12.5px] text-[#B8C0BB]">
                          Capital estimado a {formatBRL(eqPrice)}.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* ================= CONVERSOR & IR ================= */}
          <TabsContent value="conversor" className="mt-0">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Conversor de Taxas</CardTitle>
                  <CardDescription>
                    Edite qualquer campo para conversão composta imediata (252 d.u. ANBIMA).
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3.5">
                  <label className="block space-y-1">
                    <span className="text-[12px] font-medium">Anual (% a.a.)</span>
                    <Input
                      type="number"
                      step="0.25"
                      value={Number(convAnnual.toFixed(4))}
                      onChange={(e) =>
                        setConvAnnual(Math.max(0, parseNum(e.target.value, 0)))
                      }
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[12px] font-medium">Mensal (% a.m.)</span>
                    <Input
                      type="number"
                      step="0.05"
                      value={Number(convMonthly.toFixed(4))}
                      onChange={(e) =>
                        setConvAnnual(
                          Math.max(0, monthlyToAnnual(parseNum(e.target.value, 0)))
                        )
                      }
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[12px] font-medium">Dia útil (% d.u. · 252d)</span>
                    <Input
                      type="number"
                      step="0.005"
                      value={Number(convBusinessDay.toFixed(5))}
                      onChange={(e) =>
                        setConvAnnual(
                          Math.max(0, businessDayToAnnual(parseNum(e.target.value, 0)))
                        )
                      }
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[12px] font-medium">
                      % do CDI atual ({formatPct(macro.cdi)})
                    </span>
                    <Input
                      type="number"
                      step="1"
                      value={Number(convPctOfCdi.toFixed(2))}
                      onChange={(e) =>
                        setConvAnnual(
                          Math.max(0, (macro.cdi * parseNum(e.target.value, 0)) / 100)
                        )
                      }
                    />
                  </label>

                  <div className="rounded-lg border border-[#CCE0D2] bg-[#EDF5EF] p-3">
                    <p className="font-mono text-[10.5px] uppercase text-[#285A3B]">
                      Juro Real (Fisher · IPCA {formatPct(macro.ipca)})
                    </p>
                    <p className="mt-1 font-mono text-[20px] font-semibold text-[#144327]">
                      {formatPct(convReal)} a.a.
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="size-4 text-[#1C5D3A]" />
                    <span>Tabela de Equivalência LCI/LCA → CDB</span>
                  </CardTitle>
                  <CardDescription>
                    Quanto um CDB tributado precisa render (% do CDI) para empatar com uma LCI/LCA isenta.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-left font-mono text-[12.5px] tabular-nums">
                      <thead className="bg-muted text-[11px] uppercase text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2.5">LCI / LCA</th>
                          <th className="px-3 py-2.5">≤ 180d (22,5%)</th>
                          <th className="px-3 py-2.5">181–360d (20%)</th>
                          <th className="px-3 py-2.5">361–720d (17,5%)</th>
                          <th className="px-3 py-2.5">&gt; 720d (15%)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {[80, 85, 88, 90, 92, 95, 100].map((exemptPct) => (
                          <tr key={exemptPct} className="hover:bg-muted/40">
                            <td className="px-3 py-2 font-semibold text-[#1C5D3A]">
                              {exemptPct}% CDI
                            </td>
                            {[22.5, 20, 17.5, 15].map((ir) => (
                              <td key={ir} className="px-3 py-2">
                                {formatPct(equivalentTaxablePercent(exemptPct, ir), 1)} CDI
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        <footer className="mt-10 border-t border-border pt-5 text-[12px] text-muted-foreground">
          Nexo Invest · Construído com React, TypeScript, Radix UI e shadcn/ui. Cálculos educacionais baseados nas fórmulas financeiras brasileiras oficiais.
        </footer>
      </main>
    </div>
  );
}
