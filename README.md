# Tabelas Oficiais do Simples Nacional e Fator R (JSON / Node.js)

Pacote open-source **zero dependências** contendo as **tabelas oficiais do Simples Nacional** (Anexos I a V — todas as 30 faixas da Lei Complementar nº 123/2006, atualizada pela LC nº 155/2016) e funções puras em Node.js para cálculo da **alíquota efetiva**, **DAS estimado** e **Fator R**.

Mantido pela **[Adviaas](https://adviaas.com)** — ferramentas gratuitas de planejamento financeiro e tributário para PMEs brasileiras.

---

## Calculadoras interativas gratuitas (sem cadastro)

Precisa simular rapidamente no navegador sem escrever código? Use as calculadoras oficiais gratuitas da Adviaas:

- **[Calculadora do Simples Nacional](https://adviaas.com/calculadora-simples-nacional)** — alíquota efetiva, DAS mensal e alertas de sublimite e Anexo IV.
- **[Calculadora de Fator R do Simples Nacional](https://adviaas.com/calculadora-fator-r-simples-nacional)** — verifique a regra dos 28% (Anexo III vs. Anexo V) e simule o ajuste de folha/pró-labore.
- **[Comparador de Regimes Tributários](https://adviaas.com/comparador-regimes-tributarios)** — compare Simples Nacional, Lucro Presumido e Lucro Real lado a lado.
- **[Calculadoras para PMEs](https://adviaas.com/calculadoras-para-pmes)** — hub completo de simuladores gratuitos para empresas brasileiras.

---

## Estrutura do `simples-nacional.json`

O arquivo [`simples-nacional.json`](./simples-nacional.json) pode ser consumido diretamente em qualquer linguagem (Python, Go, Rust, PHP, Java, TypeScript, etc.):

- **`metadata`**:
  - `base_legal`: Lei Complementar nº 123/2006 (atualizada pela LC nº 155/2016)
  - `moeda`: `"BRL"`
  - `sublimite_icms_iss`: `3600000` (R$ 3,6 milhões)
  - `teto_anual`: `4800000` (R$ 4,8 milhões)
  - `fator_r_minimo`: `0.28` (28%)
  - `mantenedor`, `calculadoras_gratuitas` e `referencia_academica`
- **`anexos`** (`I`, `II`, `III`, `IV`, `V`):
  - Cada anexo possui `nome`, `descricao`, `base_legal`, `cpp_fora_das` e `faixas` (6 faixas por anexo, totalizando **30 faixas**).
  - Cada faixa contém `faixa` (1 a 6), `min`, `max`, `aliquota_nominal` (decimal, ex.: `0.107` = 10,70%) e `parcela_deduzir` (BRL).
  - A **6ª faixa** de todos os anexos inclui `icms_iss_fora_das: true` (sublimite estadual/municipal de R$ 3,6 milhões).
  - O **Anexo IV** inclui `cpp_fora_das: true` e `terceiros_isento: true` (LC nº 123/2006, art. 13, § 3º).

---

## Exemplo de uso em Node.js

Sem dependências externas (CommonJS puro, compatível com Node.js 18+):

```js
const {
  data,
  calcularSimplesNacional,
  calcularFatorR
} = require('./index.js');

// 1. Cálculo de alíquota efetiva e DAS (Anexo I — Comércio)
const comercio = calcularSimplesNacional({
  anexo: 'I',
  rbt12: 1500000,
  receitaMes: 100000
});

console.log(comercio);
// {
//   anexo: 'I',
//   rbt12: 1500000,
//   receitaMes: 100000,
//   desenquadrado: false,
//   faixa: 4,
//   aliquotaNominal: 0.107,
//   parcelaDeduzir: 22500,
//   aliquotaEfetiva: 0.092,
//   aliquotaEfetivaPercentual: 9.2,
//   dasEstimado: 9200,
//   sublimiteExcedido: false,
//   icmsIssForaDas: false,
//   cppForaDas: false,
//   terceirosIsento: false,
//   alertas: []
// }

// 2. Cálculo do Fator R (Anexo III vs. Anexo V)
const fatorR = calcularFatorR({
  folha12Meses: 280000,
  rbt12: 1000000
});

console.log(fatorR);
// {
//   fatorR: 0.28,
//   fatorRPercentual: 28,
//   limiteMinimo: 0.28,
//   atingiuMinimo: true,
//   anexo: 'III',
//   folha12Meses: 280000,
//   rbt12: 1000000,
//   folhaMinimaParaAnexoIII: 280000,
//   diferencaFolha: 0
// }

// 3. Acesso direto às tabelas JSON
console.log(data.metadata.teto_anual); // 4800000
```

### Fórmula da Alíquota Efetiva

```text
Alíquota Efetiva = (RBT12 × Alíquota Nominal − Parcela a Deduzir) / RBT12
```

### Executando os testes

```bash
node test.js
```

---

## Base Legal

- **Lei Complementar nº 123/2006** — Institui o Estatuto Nacional da Microempresa e da Empresa de Pequeno Porte (Simples Nacional).
- **Lei Complementar nº 155/2016** — Atualiza as tabelas dos Anexos I a V (6 faixas progressivas com parcela a deduzir), o teto anual de R$ 4,8 milhões, o sublimite de R$ 3,6 milhões para ICMS/ISS e a regra do Fator R (28%).
- **LC nº 123/2006, art. 13, § 3º e art. 18, § 5º-C** — No Anexo IV, a Contribuição Previdenciária Patronal (CPP) é recolhida fora do DAS, mantendo-se a isenção das contribuições destinadas a terceiros (Sistema S).
- **Resolução CGSN nº 140/2018** — Regulamenta o cálculo do RBT12, da alíquota efetiva e do Fator R (incluindo empresas em início de atividade).

> **Aviso:** Os cálculos fornecidos têm caráter informativo e de referência. Para apuração oficial do DAS, segregação de receitas (ICMS-ST, PIS/Cofins monofásico, retenções de ISS) e planejamento tributário, consulte um contador habilitado.

---

## Referência Acadêmica

> Boeira, R. A. A.; Silva, F. M.; Lima, B. M. B. (2024). *Comparativo entre regimes tributários: análise qualitativa do planejamento tributário para uma rede varejista de acessórios para celulares do Simples Nacional.* Anais da XVIII Mostra de Iniciação Científica do Cesuca, nov. 2024, pp. 824–844, **ISSN 2317-5915**.

---

## Licença

Distribuído sob a licença [MIT](./LICENSE) © 2026 [Adviaas](https://adviaas.com).

---

## English Note

This repository provides a clean, zero-dependency JSON dataset and pure CommonJS Node.js module implementing Brazil's official **Simples Nacional** progressive tax tables (**Anexos I–V**, all 30 brackets under Complementary Law No. 123/2006 as amended by LC No. 155/2016) and the **Fator R** (28% payroll-to-revenue ratio) rule. Maintained by [Adviaas](https://adviaas.com).
