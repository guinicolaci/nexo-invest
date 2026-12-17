import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Calculator, Landmark, PieChart, RotateCcw } from "lucide-react";

type TabId = "portfolio" | "fixed-income" | "projection";

interface AssetClass {
  id: string;
  label: string;
  value: number;
  targetPct: number;
  color: string;
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const INITIAL_ASSETS: AssetClass[] = [
  { id: "rf", label: "Renda fixa", value: 38000, targetPct: 35, color: "#13261E" },
  { id: "acoes", label: "Ações Brasil", value: 24000, targetPct: 25, color: "#A67C37" },
  { id: "exterior", label: "Exterior", value: 20000, targetPct: 20, color: "#526B62" },
  { id: "fiis", label: "FIIs", value: 13000, targetPct: 15, color: "#8B5A3C" },
  { id: "caixa", label: "Caixa", value: 5000, targetPct: 5, color: "#C6BFB2" },
];

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

const brlExact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function irRateForDays(days: number): number {
  if (days <= 180) return 0.225;
  if (days <= 360) return 0.2;
  if (days <= 720) return 0.175;
  return 0.15;
}

export function App() {
  const [tab, setTab] = useState<TabId>("portfolio");
  const [assets, setAssets] = useState<AssetClass[]>(INITIAL_ASSETS);

  // Fixed Income CDB vs LCI state
  const [investAmount, setInvestAmount] = useState(25000);
  const [cdiRate, setCdiRate] = useState(11.25);
  const [cdbPctCdi, setCdbPctCdi] = useState(110);
  const [lciPctCdi, setLciPctCdi] = useState(93);
  const [days, setDays] = useState(540);

  // Projection state
  const [initialCapital, setInitialCapital] = useState(50000);
  const [monthlyContrib, setMonthlyContrib] = useState(2000);
  const [annualRate, setAnnualRate] = useState(10.5);
  const [years, setYears] = useState(10);

  const totalPortfolio = assets.reduce((s, a) => s + a.value, 0);
  const totalTargetPct = assets.reduce((s, a) => s + a.targetPct, 0);

  function updateAsset(id: string, field: "value" | "targetPct", next: number) {
    const safe = Number.isFinite(next) ? Math.max(0, next) : 0;
    setAssets((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: safe } : item))
    );
  }

  // Donut geometry
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const segments = assets.reduce<
    Array<AssetClass & { pct: number; length: number; offset: number }>
  >((acc, item) => {
    const pct = totalPortfolio > 0 ? item.value / totalPortfolio : 0;
    const length = pct * circumference;
    const prevUsed = acc.reduce((sum, s) => sum + s.length, 0);
    acc.push({ ...item, pct, length, offset: -prevUsed });
    return acc;
  }, []);

  // CDB vs LCI math (252 business days approximation -> calendar year factor)
  const yearsFactor = days / 365;
  const cdbAnnual = (cdiRate / 100) * (cdbPctCdi / 100);
  const lciAnnual = (cdiRate / 100) * (lciPctCdi / 100);
  const cdbGrossGain = investAmount * (Math.pow(1 + cdbAnnual, yearsFactor) - 1);
  const irRate = irRateForDays(days);
  const cdbTax = cdbGrossGain * irRate;
  const cdbNetTotal = investAmount + cdbGrossGain - cdbTax;
  const lciNetGain = investAmount * (Math.pow(1 + lciAnnual, yearsFactor) - 1);
  const lciNetTotal = investAmount + lciNetGain;
  const winner = cdbNetTotal >= lciNetTotal ? "CDB" : "LCI / LCA";
  const netDelta = Math.abs(cdbNetTotal - lciNetTotal);

  // Compound projection math
  const monthlyRate = Math.pow(1 + annualRate / 100, 1 / 12) - 1;
  const totalMonths = years * 12;
  const futureInitial = initialCapital * Math.pow(1 + monthlyRate, totalMonths);
  const futureContribs =
    monthlyRate > 0
      ? monthlyContrib * ((Math.pow(1 + monthlyRate, totalMonths) - 1) / monthlyRate)
      : monthlyContrib * totalMonths;
  const projectedTotal = futureInitial + futureContribs;
  const totalInvested = initialCapital + monthlyContrib * totalMonths;
  const totalYield = Math.max(0, projectedTotal - totalInvested);

  const tabs: { id: TabId; label: string; icon: typeof PieChart }[] = [
    { id: "portfolio", label: "Carteira e metas", icon: PieChart },
    { id: "fixed-income", label: "CDB vs LCI", icon: Landmark },
    { id: "projection", label: "Projetar patrimônio", icon: Calculator },
  ];

  return (
    <div className="min-h-svh bg-[#F6F4EF] text-[#13261E]">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <div className="flex items-center gap-2.5">
          <span className="grid size-7 place-items-center rounded-full bg-[#13261E] text-[11px] font-semibold text-[#F6F4EF]">
            NX
          </span>
          <span className="font-serif text-[22px] tracking-[-0.01em] text-[#13261E]">
            Nexo Invest
          </span>
        </div>

        <a
          href="https://github.com/guinicolaci/nexo-invest"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[13px] text-[#526058] transition-colors hover:text-[#13261E]"
        >
          GitHub ↗
        </a>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-24 pt-10 sm:pt-14">
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, ease: EASE }}
          className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12"
        >
          <div className="lg:col-span-8">
            <h1 className="font-serif text-[44px] leading-[1.02] tracking-[-0.02em] text-[#13261E] sm:text-[64px]">
              Sua carteira, analisada com clareza.
            </h1>
            <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-[#4E5C54]">
              Organize a alocação do patrimônio, acompanhe metas por classe e
              compare retornos líquidos com todas as premissas visíveis —
              cálculos locais, sem cadastro.
            </p>
          </div>

          <div className="rounded-xl bg-[#ECE8DF] p-5 lg:col-span-4">
            <p className="text-[12px] text-[#5B6860]">Patrimônio simulado</p>
            <p className="mt-1 font-serif text-[36px] leading-none tabular-nums text-[#13261E]">
              {brl.format(totalPortfolio)}
            </p>
            <p className="mt-2 text-[12px] text-[#5B6860]">
              5 classes editáveis · finalidade educacional
            </p>
          </div>
        </motion.section>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Ferramentas financeiras"
          className="mt-10 flex flex-wrap gap-2"
        >
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = item.id === tab;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-[#13261E] text-[#F6F4EF]"
                    : "bg-[#EAE5DC] text-[#3F4E46] hover:bg-[#E1DBD0]"
                }`}
              >
                <Icon className="size-3.5" aria-hidden />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Panel */}
        <AnimatePresence mode="wait">
          {tab === "portfolio" && (
            <motion.section
              key="portfolio"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              {/* Editable table */}
              <div className="rounded-2xl bg-white p-6 lg:col-span-7">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-[28px] leading-tight text-[#13261E]">
                      Mapa patrimonial
                    </h2>
                    <p className="mt-1 text-[13px] text-[#5B6860]">
                      Edite os valores e metas; o gráfico e o rebalanceamento
                      atualizam na hora.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAssets(INITIAL_ASSETS)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#F2EFE8] px-3 py-1.5 text-[12px] text-[#3F4E46] transition-colors hover:bg-[#E7E2D8]"
                  >
                    <RotateCcw className="size-3" aria-hidden />
                    Restaurar
                  </button>
                </div>

                <div className="mt-6 space-y-3">
                  {assets.map((item) => {
                    const currentPct =
                      totalPortfolio > 0
                        ? (item.value / totalPortfolio) * 100
                        : 0;
                    const diffPct = item.targetPct - currentPct;
                    return (
                      <div
                        key={item.id}
                        className="grid grid-cols-1 items-center gap-3 rounded-xl bg-[#F8F6F1] p-3.5 sm:grid-cols-[1.2fr_1fr_84px_92px]"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                            aria-hidden
                          />
                          <div>
                            <p className="text-[14px] font-medium text-[#13261E]">
                              {item.label}
                            </p>
                            <p className="text-[12px] tabular-nums text-[#5B6860]">
                              Atual: {currentPct.toFixed(1)}%
                            </p>
                          </div>
                        </div>

                        <label className="block">
                          <span className="sr-only">Valor em {item.label}</span>
                          <input
                            type="number"
                            min={0}
                            step={500}
                            value={item.value}
                            onChange={(e) =>
                              updateAsset(item.id, "value", Number(e.target.value))
                            }
                            className="h-9 w-full rounded-lg border border-[#DCD6CA] bg-white px-3 text-[13px] tabular-nums text-[#13261E] outline-none focus-visible:border-[#13261E]"
                          />
                        </label>

                        <label className="block">
                          <span className="sr-only">Meta % {item.label}</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={item.targetPct}
                            onChange={(e) =>
                              updateAsset(
                                item.id,
                                "targetPct",
                                Number(e.target.value)
                              )
                            }
                            className="h-9 w-full rounded-lg border border-[#DCD6CA] bg-white px-2.5 text-right text-[13px] tabular-nums text-[#13261E] outline-none focus-visible:border-[#13261E]"
                          />
                        </label>

                        <span
                          className={`text-right text-[12px] font-medium tabular-nums ${
                            Math.abs(diffPct) < 1
                              ? "text-[#5B6860]"
                              : diffPct > 0
                                ? "text-[#135C3E]"
                                : "text-[#9A5B13]"
                          }`}
                        >
                          {Math.abs(diffPct) < 1
                            ? "No alvo"
                            : diffPct > 0
                              ? `+${diffPct.toFixed(1)}pp`
                              : `${diffPct.toFixed(1)}pp`}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-4 text-[12px] tabular-nums text-[#5B6860]">
                  Soma das metas:{" "}
                  <strong className="text-[#13261E]">{totalTargetPct}%</strong>{" "}
                  {totalTargetPct !== 100 && "(idealmente ajuste para 100%)"}
                </p>
              </div>

              {/* Animated SVG Donut */}
              <div className="flex flex-col justify-between rounded-2xl bg-white p-6 lg:col-span-5">
                <div>
                  <h3 className="font-serif text-[26px] leading-tight text-[#13261E]">
                    Distribuição atual
                  </h3>
                  <p className="mt-1 text-[13px] text-[#5B6860]">
                    Proporção calculada sobre o patrimônio informado.
                  </p>
                </div>

                <div className="my-6 flex items-center justify-center">
                  <svg
                    viewBox="0 0 180 180"
                    className="size-48 -rotate-90"
                    role="img"
                    aria-label="Gráfico de alocação da carteira"
                  >
                    <circle
                      cx="90"
                      cy="90"
                      r={radius}
                      fill="none"
                      stroke="#EFECE4"
                      strokeWidth="22"
                    />
                    {segments.map((seg) => (
                      <motion.circle
                        key={seg.id}
                        cx="90"
                        cy="90"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="22"
                        initial={{ strokeDasharray: `0 ${circumference}` }}
                        animate={{
                          strokeDasharray: `${seg.length} ${circumference}`,
                          strokeDashoffset: seg.offset,
                        }}
                        transition={{ duration: 0.65, ease: EASE }}
                      />
                    ))}
                  </svg>
                </div>

                <ul className="space-y-2">
                  {segments.map((seg) => (
                    <li
                      key={seg.id}
                      className="flex items-center justify-between text-[13px]"
                    >
                      <span className="flex items-center gap-2 text-[#3F4E46]">
                        <span
                          className="size-2 rounded-full"
                          style={{ backgroundColor: seg.color }}
                          aria-hidden
                        />
                        {seg.label}
                      </span>
                      <span className="font-medium tabular-nums text-[#13261E]">
                        {(seg.pct * 100).toFixed(1)}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.section>
          )}

          {tab === "fixed-income" && (
            <motion.section
              key="fixed-income"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              <div className="space-y-4 rounded-2xl bg-white p-6 lg:col-span-6">
                <h2 className="font-serif text-[28px] leading-tight text-[#13261E]">
                  Comparar CDB e LCI / LCA
                </h2>
                <p className="text-[13px] leading-relaxed text-[#5B6860]">
                  Aplica a tabela regressiva de Imposto de Renda sobre o
                  rendimento do CDB (22,5% até 180 dias; 15% acima de 720 dias)
                  para comparar em base líquida com LCI/LCA isento.
                </p>

                <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="block text-[12px] text-[#5B6860]">
                      Valor aplicado (R$)
                    </span>
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={investAmount}
                      onChange={(e) => setInvestAmount(Number(e.target.value))}
                      className="h-10 w-full rounded-lg border border-[#DCD6CA] bg-[#FAF8F4] px-3 text-[14px] tabular-nums"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-[12px] text-[#5B6860]">
                      CDI anual estimado (%)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      step={0.25}
                      value={cdiRate}
                      onChange={(e) => setCdiRate(Number(e.target.value))}
                      className="h-10 w-full rounded-lg border border-[#DCD6CA] bg-[#FAF8F4] px-3 text-[14px] tabular-nums"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-[12px] text-[#5B6860]">
                      Taxa do CDB (% do CDI)
                    </span>
                    <input
                      type="number"
                      min={50}
                      max={200}
                      value={cdbPctCdi}
                      onChange={(e) => setCdbPctCdi(Number(e.target.value))}
                      className="h-10 w-full rounded-lg border border-[#DCD6CA] bg-[#FAF8F4] px-3 text-[14px] tabular-nums"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-[12px] text-[#5B6860]">
                      Taxa da LCI/LCA (% do CDI)
                    </span>
                    <input
                      type="number"
                      min={50}
                      max={200}
                      value={lciPctCdi}
                      onChange={(e) => setLciPctCdi(Number(e.target.value))}
                      className="h-10 w-full rounded-lg border border-[#DCD6CA] bg-[#FAF8F4] px-3 text-[14px] tabular-nums"
                    />
                  </label>
                </div>

                <div className="pt-2">
                  <div className="flex justify-between text-[13px]">
                    <span className="text-[#5B6860]">Prazo da aplicação</span>
                    <strong className="tabular-nums text-[#13261E]">
                      {days} dias (alíquota IR: {(irRate * 100).toFixed(1)}%)
                    </strong>
                  </div>
                  <input
                    type="range"
                    min={90}
                    max={1080}
                    step={30}
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    className="mt-2 w-full accent-[#13261E]"
                  />
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl bg-[#13261E] p-6 text-[#F6F4EF] lg:col-span-6">
                <div>
                  <p className="text-[12px] text-[#A9BCB2]">
                    Resultado líquido estimado
                  </p>
                  <h3 className="mt-2 font-serif text-[34px] leading-tight">
                    {winner} entrega +{brlExact.format(netDelta)} líquidos.
                  </h3>
                </div>

                <div className="my-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-white/[0.06] p-4">
                    <p className="text-[12px] text-[#A9BCB2]">
                      CDB líquido ({cdbPctCdi}% CDI)
                    </p>
                    <p className="mt-1 font-serif text-[28px] tabular-nums">
                      {brlExact.format(cdbNetTotal)}
                    </p>
                    <p className="mt-1 text-[12px] tabular-nums text-[#A9BCB2]">
                      IR descontado: {brlExact.format(cdbTax)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/[0.06] p-4">
                    <p className="text-[12px] text-[#A9BCB2]">
                      LCI/LCA isento ({lciPctCdi}% CDI)
                    </p>
                    <p className="mt-1 font-serif text-[28px] tabular-nums">
                      {brlExact.format(lciNetTotal)}
                    </p>
                    <p className="mt-1 text-[12px] text-[#D7B574]">
                      Isento de IR para pessoa física
                    </p>
                  </div>
                </div>

                <p className="text-[12px] text-[#8DA397]">
                  Simulação ilustrativa sem considerar IOF (prazos acima de 30
                  dias) ou liquidez específica do emissor.
                </p>
              </div>
            </motion.section>
          )}

          {tab === "projection" && (
            <motion.section
              key="projection"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              <div className="space-y-4 rounded-2xl bg-white p-6 lg:col-span-6">
                <h2 className="font-serif text-[28px] leading-tight text-[#13261E]">
                  Projeção de longo prazo
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="block text-[12px] text-[#5B6860]">
                      Capital inicial (R$)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={initialCapital}
                      onChange={(e) => setInitialCapital(Number(e.target.value))}
                      className="h-10 w-full rounded-lg border border-[#DCD6CA] bg-[#FAF8F4] px-3 text-[14px] tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="block text-[12px] text-[#5B6860]">
                      Aporte mensal (R$)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={250}
                      value={monthlyContrib}
                      onChange={(e) => setMonthlyContrib(Number(e.target.value))}
                      className="h-10 w-full rounded-lg border border-[#DCD6CA] bg-[#FAF8F4] px-3 text-[14px] tabular-nums"
                    />
                  </label>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <div className="flex justify-between text-[13px]">
                      <span className="text-[#5B6860]">Taxa anual estimada</span>
                      <strong className="tabular-nums">
                        {annualRate.toFixed(1)}% a.a.
                      </strong>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={18}
                      step={0.5}
                      value={annualRate}
                      onChange={(e) => setAnnualRate(Number(e.target.value))}
                      className="mt-1.5 w-full accent-[#13261E]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[13px]">
                      <span className="text-[#5B6860]">Horizonte</span>
                      <strong className="tabular-nums">{years} anos</strong>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={25}
                      step={1}
                      value={years}
                      onChange={(e) => setYears(Number(e.target.value))}
                      className="mt-1.5 w-full accent-[#13261E]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl bg-white p-6 lg:col-span-6">
                <div>
                  <p className="text-[12px] text-[#5B6860]">
                    Patrimônio projetado em {years}{" "}
                    {years === 1 ? "ano" : "anos"}
                  </p>
                  <p className="mt-2 font-serif text-[42px] leading-none tabular-nums text-[#13261E]">
                    {brl.format(projectedTotal)}
                  </p>
                </div>

                <div className="my-6 space-y-3">
                  <div className="h-5 w-full overflow-hidden rounded-full bg-[#ECE8DF]">
                    <div className="flex h-full">
                      <motion.div
                        className="bg-[#13261E]"
                        animate={{
                          width: `${
                            projectedTotal > 0
                              ? (totalInvested / projectedTotal) * 100
                              : 0
                          }%`,
                        }}
                        transition={{ duration: 0.45, ease: EASE }}
                      />
                      <motion.div
                        className="bg-[#A67C37]"
                        animate={{
                          width: `${
                            projectedTotal > 0
                              ? (totalYield / projectedTotal) * 100
                              : 0
                          }%`,
                        }}
                        transition={{ duration: 0.45, ease: EASE }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-1 text-[13px]">
                    <div>
                      <p className="flex items-center gap-2 text-[#5B6860]">
                        <span className="size-2 rounded-full bg-[#13261E]" />
                        Total aportado
                      </p>
                      <p className="mt-1 font-medium tabular-nums text-[#13261E]">
                        {brl.format(totalInvested)}
                      </p>
                    </div>
                    <div>
                      <p className="flex items-center gap-2 text-[#5B6860]">
                        <span className="size-2 rounded-full bg-[#A67C37]" />
                        Juros compostos
                      </p>
                      <p className="mt-1 font-medium tabular-nums text-[#13261E]">
                        {brl.format(totalYield)}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-[12px] text-[#5B6860]">
                  Premissa de juros compostos mensais constantes. Ferramenta
                  educacional — não constitui recomendação de investimento.
                </p>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      <footer className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-8 text-[13px] text-[#5B6860]">
        <span>Nexo Invest · Simulação educacional local</span>
        <span>Guilherme Nicolaci</span>
      </footer>
    </div>
  );
}
