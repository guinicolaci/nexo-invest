# Nexo Invest — Calculadora Completa para Investidores

Suíte de calculadoras financeiras reais para investidores brasileiros, construída com **indicadores macroeconômicos editáveis em tempo real** (**Selic**, **CDI**, **IPCA** e **TR**), fórmulas matemáticas explícitas e memória de cálculo transparente em cada simulação.

---

## Demonstração em funcionamento

### Fluxo interativo (mudando Selic/CDI, comparando Renda Fixa, Juros Compostos, FIRE e Valuation)

![Demonstração Nexo Invest no computador](docs/demo-desktop.gif)

### Capturas reais (Computador e Celular)

| Computador (`1440×900`) | Celular (`390×844`) |
| --- | --- |
| ![Nexo Invest Desktop](docs/preview-desktop.png) | ![Nexo Invest Mobile](docs/preview-mobile.png) |

### Juros Compostos (Nominal vs Poder de Compra Real) & Valuation (Bazin / Graham)

| Juros Compostos + IPCA | Preço Teto Bazin, Graham & Número Mágico |
| --- | --- |
| ![Juros Compostos](docs/feature-compostos.png) | ![Bazin e Graham](docs/feature-valuation.png) |

---

## Calculadoras e fórmulas implementadas

### 1. Indicadores Macroeconômicos Globais (editáveis)
- **Taxa Selic Meta (% a.a.)** com cenários prontos e ajuste fino.
- **Taxa CDI (% a.a.)** sincronizada automaticamente em `Selic - 0,10 p.p.` ou editável manualmente.
- **IPCA (% a.a.)** e **TR (% a.a.)** aplicados globalmente em todos os cálculos reais e na regra da Poupança.
- **Juro Real do CDI (Equação de Fisher):** $r_{\text{real}} = \frac{1 + r_{\text{nom}}}{1 + \text{IPCA}} - 1$.

### 2. Renda Fixa & CDI (CDB, LCI/LCA, IPCA+, Prefixado, Tesouro e Poupança)
- **IOF regressivo oficial** (tabela dia a dia de 1 a 29 dias corridos sobre o rendimento bruto).
- **IR regressivo oficial:** `22,5%` (≤ 180d), `20%` (181–360d), `17,5%` (361–720d) e `15%` (> 720d).
- **Custódia B3 opcional** (`0,20% a.a.`) e toggle de **isenção fiscal** (LCI, LCA, CRI, CRA).
- **Regra legal da Poupança (Lei 12.703/2012):** `0,5% a.m. + TR` quando `Selic > 8,5%`, ou `70% Selic + TR` quando `Selic ≤ 8,5%`.
- **Equivalência fiscal instantânea:** $\text{CDB}_{\text{equiv}} = \frac{\text{LCI}_{\text{isenta}}}{1 - \text{IR}}$.

### 3. Juros Compostos & Aportes (Nominal vs Real)
- Conversão composta $i_m = (1 + i_a)^{1/12} - 1$, opção de **reajuste de aportes pelo IPCA**, gráfico SVG comparando **Aportado × Nominal × Poder de Compra Real** e tabela anual expansível.

### 4. Independência Financeira (FIRE & Renda Passiva)
- **Número FIRE:** $\text{Patrimônio-alvo} = \frac{\text{Renda Mensal} \times 12}{\text{SWR}}$ (Regra dos 4% ou carteira de dividendos), prazo exato em anos/meses e análise de sensibilidade (+R$ 500/mês).

### 5. Ações & FIIs (Bazin, Graham & Número Mágico)
- **Preço Teto (Décio Bazin):** $\text{PT} = \frac{\text{DPA}}{\text{DY}_{\text{alvo}}}$ + Margem de Segurança.
- **Valor Intrínseco (Benjamin Graham):** $VI = \sqrt{22{,}5 \times \text{LPA} \times \text{VPA}}$ + P/L e P/VP automáticos.
- **Número Mágico:** $\lceil \frac{\text{Cotação}}{\text{Provento Mensal}} \rceil$ cotas + capital estimado para reinvestimento automático.

### 6. Conversor de Taxas & Matriz CDB ↔ LCI/LCA
- Conversão bidirecional entre `% a.a.`, `% a.m.`, `% d.u.` (base ANBIMA 252 dias úteis) e `% do CDI`, mais matriz completa de equivalência fiscal por faixa de IR.

---

## Stack técnica

- **React 19** + **TypeScript** + **Vite 6**
- **shadcn/ui** (`Card`, `Tabs`, `Input`, `Button`, `Badge`, `Switch`, `Slider`, `Progress`, `Separator`) + **Radix UI**
- **Tailwind CSS v4** + **Lucide React**
- Motor matemático isolado em [`src/lib/finance.ts`](./src/lib/finance.ts)

## Como rodar localmente

```bash
npm install
npm run dev
```

Build de produção:

```bash
npm run build
npm run preview
```
