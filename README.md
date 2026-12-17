# Nexo Invest

Ferramenta web educacional para **organização patrimonial, metas por classe de ativo, comparação líquida de CDB vs LCI/LCA e projeção de juros compostos**, construída com **React 19, TypeScript, Vite, Tailwind CSS v4 e Framer Motion**.

## Previews

| Computador (Desktop 1440×900) | Celular (Mobile 390×844) |
| --- | --- |
| ![Preview Desktop](docs/preview-desktop.png) | ![Preview Mobile](docs/preview-mobile.png) |

## Como funciona

- **Mapa patrimonial editável:** altere valores e percentuais-alvo das 5 classes (*Renda fixa, Ações Brasil, Exterior, FIIs e Caixa*) para atualizar em tempo real o gráfico SVG animado e os desvios em pontos percentuais (`pp`).
- **Comparador líquido CDB vs LCI/LCA:** aplica automaticamente a tabela regressiva do IR (`22,5%` até 180d, `20%` até 360d, `17,5%` até 720d, `15%` acima de 720d) para mostrar o valor líquido final e o imposto descontado.
- **Projeção patrimonial:** barra composta animada separando total aportado e rendimento por juros compostos em horizontes de 1 a 25 anos.
- **Transparência:** todos os cálculos acontecem localmente no navegador, sem cadastro e com aviso explícito de caráter educacional.

## Stack

- React 19 + TypeScript
- Vite 6
- Tailwind CSS v4
- Framer Motion 12 + Lucide Icons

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

## Autor

Criado por **Guilherme Nicolaci** — [GitHub](https://github.com/guinicolaci) · [LinkedIn](https://www.linkedin.com/in/guilhermenicolaci)
