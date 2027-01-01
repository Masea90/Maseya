import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { calculatePersonalScoreBreakdown, personalAlerts } from './scoring';
import { buildActiveProfile } from './activeProfile';
import type { ProductData } from './productLookup';

function food(barcode: string, name: string, ingredients: string | null): ProductData {
  return {
    barcode,
    source: 'maseya',
    name,
    brand: '',
    image: null,
    category: 'food',
    nutriscore_grade: null,
    ingredients_text: ingredients,
    ingredients_tags: [],
    labels_tags: [],
    ingredients_analysis_tags: [],
    allergens_tags: [],
    traces_tags: [],
    raw: {},
  };
}

const profile = (allergy: string) => buildActiveProfile(null, { allergies: [allergy] }, 'es');

/** Personal score starting from a general score of 60, and the allergy alert texts. */
function check(p: ProductData, allergy: string) {
  const pr = profile(allergy);
  const breakdown = calculatePersonalScoreBreakdown(p, [], pr, 60);
  const alerts = personalAlerts(p, pr).map(a => `${a.level}: ${a.text}`);
  return {
    score: breakdown.score,
    detected: alerts.some(a => a.startsWith('warn: Posible presencia')),
    green: alerts.some(a => a.startsWith('good: No hemos detectado')),
    unverified: alerts.some(a => a.startsWith('warn: No hemos podido comprobar')),
  };
}

const NUTELLA = 'Sucre, huile de palme, NOISETTES 13%, LAIT écrémé en poudre 8,7%, cacao maigre 7,4%, émulsifiants: lécithines [SOJA]; vanilline. Sans gluten';

test('Negación: «Sans gluten» de la Nutella 3017620425035 no cuenta como gluten', () => {
  const r = check(food('3017620425035', 'Nutella', NUTELLA), 'gluten');
  assert.equal(r.score, 60);
  assert.equal(r.detected, false);
});

test('Negación: sin gluten, sem glúten, gluten free y sin lactosa no cuentan como presencia', () => {
  for (const text of ['Arroz, sal. Sin gluten.', 'Arroz, sal. Sem glúten', 'Rice, salt, gluten free, store in a cool place', 'Arroz, sal. Sin lácteos y sin gluten.']) {
    assert.equal(check(food('t', 'Producto', text), 'gluten').detected, false, text);
  }
  assert.equal(check(food('t', 'Producto', 'Agua, avellanas, sal, sin lactosa'), 'lactose').detected, false);
});

test('Negación: no sigue por las comas ni borra ingredientes reales', () => {
  const text = 'Sin azúcares añadidos, harina de trigo, leche desnatada en polvo, sal';
  assert.equal(check(food('t', 'Galletas', text), 'gluten').detected, true);
  assert.equal(check(food('t', 'Galletas', text), 'lactose').detected, true);
  const claim = 'Sin gluten, harina de trigo, sal';
  assert.equal(check(food('t', 'Producto', claim), 'gluten').score, 10);
  const milk = 'Leche sin lactosa, fermentos';
  assert.equal(check(food('t', 'Leche sin lactosa', milk), 'lactose').detected, true);
});

test('Plurales en -ces: Nueces sin cáscara 20005733 se detecta como fruto seco', () => {
  const r = check(food('20005733', 'Nueces sin cáscara', 'Nueces sin cáscara.'), 'nuts');
  assert.equal(r.detected, true);
  assert.equal(r.green, false);
  assert.equal(r.score, 10);
  assert.equal(check(food('t', 'Producto', 'Harina de peces, sal'), 'fish').detected, true);
});
