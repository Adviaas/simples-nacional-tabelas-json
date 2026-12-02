'use strict';

const data = require('./simples-nacional.json');

const ANEXO_MAP = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  I: 'I',
  II: 'II',
  III: 'III',
  IV: 'IV',
  V: 'V'
};

function normalizarAnexo(anexo) {
  const chave = typeof anexo === 'string' ? anexo.trim().toUpperCase() : anexo;
  const normalizado = ANEXO_MAP[chave];
  if (!normalizado || !data.anexos[normalizado]) {
    throw new RangeError(
      `Anexo inválido: "${anexo}". Use I, II, III, IV ou V (ou números de 1 a 5).`
    );
  }
  return normalizado;
}

function validarNumeroNaoNegativo(valor, nome) {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0) {
    throw new RangeError(`${nome} deve ser um número finito maior ou igual a zero.`);
  }
}

/**
 * Calcula a alíquota efetiva e o DAS estimado do Simples Nacional (LC nº 123/2006).
 *
 * @param {object} params
 * @param {string|number} params.anexo - Anexo do Simples Nacional ('I' a 'V' ou 1 a 5).
 * @param {number} params.rbt12 - Receita Bruta acumulada nos últimos 12 meses (BRL).
 * @param {number} [params.receitaMes=0] - Receita bruta do mês de apuração (BRL).
 * @returns {object} Resultado detalhado do cálculo, incluindo alertas legais.
 */
function calcularSimplesNacional({ anexo, rbt12, receitaMes = 0 } = {}) {
  const anexoChave = normalizarAnexo(anexo);
  validarNumeroNaoNegativo(rbt12, 'rbt12');
  validarNumeroNaoNegativo(receitaMes, 'receitaMes');

  const tabelaAnexo = data.anexos[anexoChave];
  const cppForaDas = Boolean(tabelaAnexo.cpp_fora_das);
  const terceirosIsento = Boolean(tabelaAnexo.terceiros_isento);
  const { teto_anual: tetoAnual, sublimite_icms_iss: sublimiteIcmsIss } = data.metadata;

  if (rbt12 > tetoAnual) {
    return {
      anexo: anexoChave,
      rbt12,
      receitaMes,
      desenquadrado: true,
      motivoDesenquadramento: `RBT12 (R$ ${rbt12.toFixed(2)}) excede o teto anual do Simples Nacional (R$ ${tetoAnual.toFixed(2)}).`,
      faixa: null,
      aliquotaNominal: null,
      parcelaDeduzir: null,
      aliquotaEfetiva: null,
      aliquotaEfetivaPercentual: null,
      dasEstimado: null,
      sublimiteExcedido: true,
      icmsIssForaDas: true,
      cppForaDas,
      terceirosIsento,
      alertas: [
        'Receita bruta acumulada excede o teto de R$ 4.800.000,00 do Simples Nacional (LC nº 123/2006, art. 3º, II).'
      ]
    };
  }

  const faixaObj = tabelaAnexo.faixas.find((f) => rbt12 <= f.max);
  const aliquotaEfetiva =
    rbt12 === 0
      ? faixaObj.aliquota_nominal
      : (rbt12 * faixaObj.aliquota_nominal - faixaObj.parcela_deduzir) / rbt12;

  const icmsIssForaDas = Boolean(faixaObj.icms_iss_fora_das);
  const sublimiteExcedido = rbt12 > sublimiteIcmsIss;
  const dasEstimado = Number((receitaMes * aliquotaEfetiva).toFixed(2));

  const alertas = [];
  if (sublimiteExcedido || icmsIssForaDas) {
    alertas.push(
      'Sublimite de R$ 3.600.000,00 excedido (6ª faixa): ICMS e ISS devem ser recolhidos fora do DAS.'
    );
  }
  if (cppForaDas) {
    alertas.push(
      'Anexo IV: a CPP patronal (20% sobre a folha) é recolhida fora do DAS; a contribuição a terceiros (Sistema S) permanece isenta (LC nº 123/2006, art. 13, § 3º).'
    );
  }

  return {
    anexo: anexoChave,
    rbt12,
    receitaMes,
    desenquadrado: false,
    faixa: faixaObj.faixa,
    aliquotaNominal: faixaObj.aliquota_nominal,
    parcelaDeduzir: faixaObj.parcela_deduzir,
    aliquotaEfetiva,
    aliquotaEfetivaPercentual: Number((aliquotaEfetiva * 100).toFixed(4)),
    dasEstimado,
    sublimiteExcedido,
    icmsIssForaDas,
    cppForaDas,
    terceirosIsento,
    alertas
  };
}

/**
 * Calcula o Fator R (LC nº 123/2006, art. 18, §§ 5º-J e 5º-M) para definir o
 * enquadramento entre Anexo III (>= 28%) e Anexo V (< 28%).
 *
 * @param {object} params
 * @param {number} params.folha12Meses - Folha de salários (incl. pró-labore e encargos) dos últimos 12 meses (BRL).
 * @param {number} params.rbt12 - Receita Bruta acumulada nos últimos 12 meses (BRL).
 * @returns {object} Resultado do Fator R e anexo aplicável.
 */
function calcularFatorR({ folha12Meses, rbt12 } = {}) {
  validarNumeroNaoNegativo(folha12Meses, 'folha12Meses');
  validarNumeroNaoNegativo(rbt12, 'rbt12');

  const limiteMinimo = data.metadata.fator_r_minimo;

  let fatorR;
  if (rbt12 === 0) {
    // Resolução CGSN nº 140/2018, art. 26, § 3º
    fatorR = folha12Meses > 0 ? limiteMinimo : 0;
  } else {
    fatorR = folha12Meses / rbt12;
  }

  const atingiuMinimo = fatorR >= limiteMinimo;
  const folhaMinimaParaAnexoIII = Number((rbt12 * limiteMinimo).toFixed(2));
  const diferencaFolha = Math.max(
    0,
    Number((folhaMinimaParaAnexoIII - folha12Meses).toFixed(2))
  );

  return {
    fatorR,
    fatorRPercentual: Number((fatorR * 100).toFixed(2)),
    limiteMinimo,
    atingiuMinimo,
    anexo: atingiuMinimo ? 'III' : 'V',
    folha12Meses,
    rbt12,
    folhaMinimaParaAnexoIII,
    diferencaFolha
  };
}

module.exports = {
  data,
  calcularSimplesNacional,
  calcularFatorR
};
