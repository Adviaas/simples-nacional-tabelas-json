'use strict';

const assert = require('node:assert/strict');
const { data, calcularSimplesNacional, calcularFatorR } = require('./index.js');

let passed = 0;

function test(name, fn) {
  fn();
  passed += 1;
  console.log(`✔ ${name}`);
}

// 1. Integridade do JSON oficial
test('JSON contém os 5 anexos e todas as 30 faixas oficiais', () => {
  const anexos = Object.keys(data.anexos);
  assert.deepEqual(anexos, ['I', 'II', 'III', 'IV', 'V']);

  let totalFaixas = 0;
  for (const chave of anexos) {
    const anexo = data.anexos[chave];
    assert.equal(anexo.faixas.length, 6, `Anexo ${chave} deve ter 6 faixas`);
    assert.equal(
      anexo.faixas[5].icms_iss_fora_das,
      true,
      `6ª faixa do Anexo ${chave} deve marcar icms_iss_fora_das: true`
    );
    totalFaixas += anexo.faixas.length;
  }

  assert.equal(totalFaixas, 30);
  assert.equal(data.metadata.moeda, 'BRL');
  assert.equal(data.metadata.sublimite_icms_iss, 3600000);
  assert.equal(data.metadata.teto_anual, 4800000);
  assert.equal(data.metadata.fator_r_minimo, 0.28);
  assert.equal(data.anexos.IV.cpp_fora_das, true);
  assert.equal(data.anexos.IV.terceiros_isento, true);
});

// 2. Alíquota efetiva — Anexo I, RBT12 = 1.500.000 -> 9,20%
test('Anexo I com RBT12 = 1.500.000 resulta em alíquota efetiva de 9,20%', () => {
  const res = calcularSimplesNacional({
    anexo: 'I',
    rbt12: 1500000,
    receitaMes: 100000
  });

  assert.equal(res.desenquadrado, false);
  assert.equal(res.faixa, 4);
  assert.equal(res.aliquotaNominal, 0.107);
  assert.equal(res.parcelaDeduzir, 22500);
  assert.ok(Math.abs(res.aliquotaEfetiva - 0.092) < 1e-12);
  assert.equal(res.aliquotaEfetivaPercentual, 9.2);
  assert.equal(res.dasEstimado, 9200);
  assert.equal(res.icmsIssForaDas, false);
  assert.equal(res.cppForaDas, false);
  assert.equal(res.alertas.length, 0);
});

// 3. Início de atividade (RBT12 = 0) e 1ª faixa
test('RBT12 = 0 usa alíquota nominal da 1ª faixa sem divisão por zero', () => {
  const res = calcularSimplesNacional({
    anexo: 'III',
    rbt12: 0,
    receitaMes: 20000
  });

  assert.equal(res.desenquadrado, false);
  assert.equal(res.faixa, 1);
  assert.equal(res.aliquotaEfetiva, 0.06);
  assert.equal(res.dasEstimado, 1200);
});

// 4. Cálculo nos demais anexos (II, III e V)
test('Anexo II (Indústria) e Anexo V (Serviços) calculam alíquota efetiva corretamente', () => {
  const ind = calcularSimplesNacional({ anexo: 2, rbt12: 600000, receitaMes: 50000 });
  // (600000 * 0.10 - 13860) / 600000 = 46140 / 600000 = 0.0769 (7,69%)
  assert.equal(ind.anexo, 'II');
  assert.equal(ind.faixa, 3);
  assert.ok(Math.abs(ind.aliquotaEfetiva - 0.0769) < 1e-12);
  assert.equal(ind.dasEstimado, 3845);

  const servV = calcularSimplesNacional({ anexo: 'v', rbt12: 300000, receitaMes: 25000 });
  // (300000 * 0.18 - 4500) / 300000 = 49500 / 300000 = 0.165 (16,50%)
  assert.equal(servV.anexo, 'V');
  assert.equal(servV.faixa, 2);
  assert.ok(Math.abs(servV.aliquotaEfetiva - 0.165) < 1e-12);
  assert.equal(servV.dasEstimado, 4125);
});

// 5. Alerta de 6ª faixa (RBT12 > 3,6M)
test('RBT12 acima de 3.600.000 aciona 6ª faixa e alerta de ICMS/ISS fora do DAS', () => {
  const res = calcularSimplesNacional({
    anexo: 'I',
    rbt12: 4000000,
    receitaMes: 350000
  });

  // (4000000 * 0.19 - 378000) / 4000000 = 382000 / 4000000 = 0.0955 (9,55%)
  assert.equal(res.desenquadrado, false);
  assert.equal(res.faixa, 6);
  assert.ok(Math.abs(res.aliquotaEfetiva - 0.0955) < 1e-12);
  assert.equal(res.sublimiteExcedido, true);
  assert.equal(res.icmsIssForaDas, true);
  assert.ok(res.alertas.some((msg) => msg.includes('3.600.000')));
});

// 6. RBT12 acima do teto anual (4,8M)
test('RBT12 acima de 4.800.000 marca desenquadrado: true', () => {
  const res = calcularSimplesNacional({
    anexo: 'III',
    rbt12: 4800000.01,
    receitaMes: 400000
  });

  assert.equal(res.desenquadrado, true);
  assert.equal(res.faixa, null);
  assert.equal(res.aliquotaEfetiva, null);
  assert.equal(res.sublimiteExcedido, true);
  assert.equal(res.icmsIssForaDas, true);
  assert.ok(res.alertas.length > 0);
});

// 7. Anexo IV (CPP fora do DAS e terceiros isento)
test('Anexo IV marca cppForaDas: true e terceirosIsento: true com alerta legal', () => {
  const res = calcularSimplesNacional({
    anexo: 'IV',
    rbt12: 600000,
    receitaMes: 50000
  });

  // (600000 * 0.102 - 12420) / 600000 = 48780 / 600000 = 0.0813 (8,13%)
  assert.equal(res.faixa, 3);
  assert.ok(Math.abs(res.aliquotaEfetiva - 0.0813) < 1e-12);
  assert.equal(res.dasEstimado, 4065);
  assert.equal(res.cppForaDas, true);
  assert.equal(res.terceirosIsento, true);
  assert.ok(res.alertas.some((msg) => msg.includes('CPP')));
});

// 8. Fronteira do Fator R (28% -> Anexo III vs. < 28% -> Anexo V)
test('Fator R exatamente em 28% enquadra no Anexo III', () => {
  const res = calcularFatorR({
    folha12Meses: 280000,
    rbt12: 1000000
  });

  assert.equal(res.fatorR, 0.28);
  assert.equal(res.fatorRPercentual, 28);
  assert.equal(res.atingiuMinimo, true);
  assert.equal(res.anexo, 'III');
  assert.equal(res.folhaMinimaParaAnexoIII, 280000);
  assert.equal(res.diferencaFolha, 0);
});

test('Fator R abaixo de 28% enquadra no Anexo V e calcula diferença da folha', () => {
  const res = calcularFatorR({
    folha12Meses: 279999,
    rbt12: 1000000
  });

  assert.equal(res.atingiuMinimo, false);
  assert.equal(res.anexo, 'V');
  assert.equal(res.folhaMinimaParaAnexoIII, 280000);
  assert.equal(res.diferencaFolha, 1);
});

test('Fator R com RBT12 = 0 segue regra de início de atividade', () => {
  const comFolha = calcularFatorR({ folha12Meses: 5000, rbt12: 0 });
  assert.equal(comFolha.anexo, 'III');
  assert.equal(comFolha.atingiuMinimo, true);

  const semFolha = calcularFatorR({ folha12Meses: 0, rbt12: 0 });
  assert.equal(semFolha.anexo, 'V');
  assert.equal(semFolha.atingiuMinimo, false);
});

// 9. Validação de entradas inválidas
test('Entradas inválidas lançam RangeError', () => {
  assert.throws(() => calcularSimplesNacional({ anexo: 'VI', rbt12: 100000 }), RangeError);
  assert.throws(() => calcularSimplesNacional({ anexo: 'I', rbt12: -1 }), RangeError);
  assert.throws(() => calcularFatorR({ folha12Meses: -10, rbt12: 100000 }), RangeError);
});

console.log(`\nTodos os ${passed} testes passaram com sucesso.`);
