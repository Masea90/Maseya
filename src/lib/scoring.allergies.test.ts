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

test('Especies: Atún Claro al Natural 20094683 se detecta como pescado', () => {
  const r = check(food('20094683', 'Atún Claro al Natural', '_Atún_ claro, agua, sal.'), 'fish');
  assert.equal(r.detected, true);
  assert.equal(r.green, false);
  assert.equal(r.score, 10);
});

test('Especies y términos reales: marisco, lácteos, frutos secos y cereales', () => {
  assert.equal(check(food('t', 'Mejillones', 'Mejillones (molusco), aceite de girasol, sal'), 'fish').detected, true);
  assert.equal(check(food('t', 'Queso', 'Queso curado, sal'), 'lactose').detected, true);
  assert.equal(check(food('t', 'Galletas', 'Harina de arroz, mantequilla, sal'), 'lactose').detected, true);
  assert.equal(check(food('t', 'Anacardos', 'Anacardos.'), 'nuts').detected, true);
  assert.equal(check(food('t', 'Pan', 'Harina de espelta, agua, sal'), 'gluten').detected, true);
});

test('Términos descartados por ruido y frases que no son el alérgeno', () => {
  assert.equal(check(food('t', 'Ensalada', 'Agua, quinoa dorada 28%, calabacín'), 'fish').detected, false);
  assert.equal(check(food('t', 'Producto', 'Arroz, sal. Cod. postal: 46290'), 'fish').detected, false);
  assert.equal(check(food('t', 'Crema', 'Puerro, patata, especias (ajo y nuez moscada)'), 'nuts').detected, false);
  assert.equal(check(food('t', 'Cacao', 'Cacao, aroma natural (extracto de nuez de cola)'), 'nuts').detected, false);
  assert.equal(check(food('t', 'Crema', 'Mantequilla de cacahuete, sal'), 'lactose').detected, false);
  assert.equal(check(food('t', 'Tortitas', 'Harina de trigo sarraceno, sal'), 'gluten').detected, false);
});

test('Avena: cuenta como gluten salvo cuando la etiqueta dice «sin gluten»', () => {
  const plain = check(food('t', 'Copos de avena', 'Copos de avena integral.'), 'gluten');
  assert.equal(plain.detected, true);
  assert.equal(plain.score, 10);
  const certified = check(food('8402001022135', 'Copos de avena sin gluten', 'Copos de avena sin gluten / grão de aveia sem glúten (sem alergénios).'), 'gluten');
  assert.equal(certified.detected, false);
  assert.equal(certified.score, 60);
  const byName = check(food('t', 'Bebida de Avena sin gluten', 'Agua, avena (16%), aceite de girasol, sal'), 'gluten');
  assert.equal(byName.score, 60);
  const withWheat = check(food('t', 'Galletas', 'Avena sin gluten, harina de trigo, sal'), 'gluten');
  assert.equal(withWheat.detected, true);
});

test('Idiomas: la Nutella 3017620425035 en francés avisa por avellanas y leche, no por gluten', () => {
  const p = food('3017620425035', 'Nutella', NUTELLA);
  assert.equal(check(p, 'nuts').detected, true);
  assert.equal(check(p, 'nuts').score, 10);
  assert.equal(check(p, 'lactose').detected, true);
  assert.equal(check(p, 'gluten').detected, false);
  assert.equal(check(p, 'gluten').score, 60);
});

test('Idiomas: términos en francés y portugués, y las frases que no son el alérgeno', () => {
  assert.equal(check(food('t', 'Pain', 'Farine de blé, eau, sel'), 'gluten').detected, true);
  assert.equal(check(food('t', 'Thon', 'Thon 65%, sauce tomate'), 'fish').detected, true);
  assert.equal(check(food('t', 'Bolachas', 'Farinha de arroz, manteiga, amêndoas, sal'), 'lactose').detected, true);
  assert.equal(check(food('t', 'Bolachas', 'Farinha de arroz, manteiga, amêndoas, sal'), 'nuts').detected, true);
  assert.equal(check(food('t', 'Atum', 'Atum, óleo de girassol, sal'), 'fish').detected, true);
  assert.equal(check(food('t', 'Lait de coco', 'Eau, noix de coco 60%'), 'nuts').detected, false);
  assert.equal(check(food('t', 'Chocolat', 'Pâte de cacao, beurre de cacao, sucre de canne'), 'lactose').detected, false);
  assert.equal(check(food('t', 'Gratin', 'Pommes de terre, emmental râpé, sel'), 'fish').detected, false);
  assert.equal(check(food('t', 'Cacao', 'Cacao en polvo, azúcar'), 'fish').detected, false);
  assert.equal(check(food('t', "Flocons d'avoine sans gluten", "Flocons d'avoine"), 'gluten').detected, false);
});

test('No comprobable: Salmón ahumado 4056489530268 con la lista en alemán no recibe el tick verde', () => {
  const p = food('4056489530268', 'Salmon ahumado', '_Lachs_, Speisesalz, Säureregulator: Natriumlactat, Buchenholzrauch,');
  for (const allergy of ['fish', 'gluten', 'lactose', 'nuts']) {
    const r = check(p, allergy);
    assert.equal(r.green, false, allergy);
    assert.equal(r.unverified, true, allergy);
    assert.equal(r.score, 60, allergy);
  }
});

test('No comprobable: sin lista, en otro alfabeto o con un alérgeno destacado que no reconocemos', () => {
  assert.equal(check(food('t', 'Atún claro', null), 'fish').unverified, true);
  assert.equal(check(food('t', 'Producto', '   '), 'gluten').green, false);
  assert.equal(check(food('t', 'Chocolate', 'Какаова маса, нискомаслено какао на прах, какаово масло, захар'), 'nuts').unverified, true);
  assert.equal(check(food('t', 'Pizza', 'Weizenmehl, Wasser, Salz, Zucker, Milch'), 'fish').unverified, true);
  const highlighted = check(food('t', 'Producto', 'Agua, harina de arroz, _Jordnødder_, sal'), 'gluten');
  assert.equal(highlighted.unverified, true);
  assert.equal(highlighted.green, false);
});

test('No comprobable: una lista legible sin el alérgeno conserva el tick verde, y una detección sigue siendo detección', () => {
  const tuna = food('20094683', 'Atún Claro al Natural', '_Atún_ claro, agua, sal.');
  assert.equal(check(tuna, 'gluten').green, true);
  assert.equal(check(tuna, 'gluten').unverified, false);
  assert.equal(check(tuna, 'fish').detected, true);
  assert.equal(check(tuna, 'fish').unverified, false);
  const german = food('t', 'Pizza', 'Weizenmehl, Wasser, Salz, Zucker, _Milch_');
  const declared = { ...german, allergens_tags: ['en:milk'] };
  const pr = profile('nuts');
  assert.ok(personalAlerts(declared, pr).some(a => a.level === 'good' && a.text.startsWith('No hemos detectado')));
});
