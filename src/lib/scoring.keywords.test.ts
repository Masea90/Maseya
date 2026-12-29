import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  calculateScoreBreakdown,
  flagIngredients,
  getAdditiveRisks,
  naturalness,
  personalAlerts,
  pregnancyFoodFindings,
} from './scoring';
import type { ProductData } from './productLookup';

// Pruebas del buscador general de palabras (`norm`, scoring.ts).
// Productos reales del catálogo, tal como están guardados el 29/12/2026.
// Para ampliar: añade el producto a la lista que corresponda con su resultado esperado.

type Fixture = { barcode: string; name: string; category: string; ingredients: string | null; categoryTag?: string | null };

function product(fixture: Fixture): ProductData {
  return {
    barcode: fixture.barcode,
    source: 'maseya',
    name: fixture.name,
    brand: '',
    image: null,
    category: fixture.category === 'cosmetic' ? 'cosmetic' : 'food',
    nutriscore_grade: null,
    ingredients_text: fixture.ingredients,
    ingredients_tags: [],
    labels_tags: [],
    ingredients_analysis_tags: [],
    allergens_tags: [],
    traces_tags: [],
    raw: fixture.categoryTag
      ? { category_tag: fixture.categoryTag, categories_tags: [fixture.categoryTag], nutriscore_version_used: 'computed' }
      : { nutriscore_version_used: 'computed' },
  };
}

// --- B1: los guiones bajos y asteriscos de Open Food Facts no esconden nada ---

const sulphiteCases: Array<Fixture & { additive: string }> = [
  { barcode: "3036810201280", name: "Dijon Originale", category: "food", ingredients: "Agua, semillas de _mostaza_, vinagre de alcohol, sal, acidulante (ácido cítrico), conservador (_metabisulfito_ de potasio).", additive: "e224" },
  { barcode: "3270190124924", name: "Mostaza de dijon", category: "food", ingredients: "Agua, semillas de _mostaza_, vinagre de alcohol, sal, antioxidante: _metabisulfito_ potásico, acidulante: ácido cítrico.", additive: "e224" },
  { barcode: "5410041001204", name: "Tuc Original", category: "food", ingredients: "Harina de _TRIGO_, grasa de palma, extracto de malta de _CEBADA_, gasificantes (carbonatos de amonio, carbonatos de sodio), sal, _HUEVO_, aroma, agente de tratamiento de la harina (_METABISULFITO_ sódico).", additive: "e223" },
  { barcode: "8410376010701", name: "María Zero Sin Azúcares", category: "food", ingredients: "Harina de _trigo_ 67%, edulcorante (maltitol), aceite  vegetal (girasol alto oleico) 10%, fibra vegetal, gasificantes (Carbonato ácido de sodio y carbonato ácido de amonio), sal, emulgente (lecitina de _soja_), aromas, antioxidante (_metabisulfito_ sódico)", additive: "e223" },
  { barcode: "8410376051940", name: "Mini bites quinoa y chía", category: "food", ingredients: "Harina de _trigo_, aceite vegetal 17% (girasol alto oleico), oligofructosa, azúcar, jarabe de malta (_cebada_, _trigo_), semillas de chía 3.5% (Salvia hispanica), semillas de lino, semillas de quinoa 4%, sal 3%, gasificantes (carbonato ácido de sodio, carbonato ácido de amonio), ajo en polvo (_sulfitos_), orégano desecado, antioxidantes (_metabisulfito_ sódico, extracto rico en tocoferoles).", additive: "e223" },
  { barcode: "8434165466333", name: "Krit krititas galletas saladas", category: "food", ingredients: "Harina de _trigo_, aceite de girasol alto oleico (26%), azúcar, jarabe de glucosa y fructosa, extracto de malta de _cebada_, sal, gasificantes (carbonatos de amonio, carbonatos sodio), corrector de acidez (fosfatos de calcio), sal mineral de potasio, levadura, agente de tratamiento de la harina (_metabisulfito_ sódico). Puede contener _sésamo, leche, mostaza, soja,huevo._", additive: "e223" },
  { barcode: "8480000158444", name: "Galletas chocolate 0%", category: "food", ingredients: "Harina de _trigo_ 46%, crema de chocolate 37% (edulcorante (maltitol), grasa vegetal (palma), cacao desgrasado en polvo 11,4%, leche desnatada en polvo, suero de leche en polvo, emulgente (lecitina (girasol)), aromas), edulcorante (maltitol), aceite vegetal (girasol alto oleico), fibra vegetal (oligofructosa), suero de leche en polvo, sal, leche desnatada en polvo, proteínas de la leche, gasificantes (carbonato ácido de sodio, carbonato ácido de amonio), antioxidante (_metabisulfito_ sódico), aroma,", additive: "e223" },
];

const asteriskWaterCase: Fixture =
  { barcode: "5600493402944", name: "Pro-Cachos Definidos Shampoo", category: "cosmetic", ingredients: "Ingredientes: Aqua***. Sodium Laureth Sulfate, Sodium Lauroyl Sarcosinate, Cocamidopropyl Betaine, Lauroyl Glucoside, Cocamide DEA, Parfum-b, Glycerin***, Polyquaternium-7, Aloe Barbadensis Leaf Water*, Ceramide 3***, PEG-120 Methyl Glucose Dioleate, Glycol Distearate, Citric Acid***, PEG-150 Distearate, Polyquaternium-10, Guar Hydroxypropyl Trimonium Chloride***, Parfum, Ethylhexylglycerin, Phenoxyethanol, Citronellal, Alpha-Isomethyl-lonone, Linalool",  }

test('B1: el sulfito marcado como alérgeno («_metabisulfito_ sódico») se detecta como aditivo', () => {
  for (const fixture of sulphiteCases) {
    const p = product(fixture);
    const codes = getAdditiveRisks(p).map(r => r.code);
    assert.ok(codes.includes(fixture.additive), `${fixture.barcode}: falta ${fixture.additive}`);
    const flagged = flagIngredients(p).find(f => /metabisulfito/i.test(f.name));
    assert.ok(flagged && flagged.level !== 'safe', `${fixture.barcode}: el ingrediente sigue como seguro`);
  }
});

test('B1: «Aqua***» se reconoce como agua y no cuenta como ingrediente natural', () => {
  const p = product(asteriskWaterCase);
  assert.equal(naturalness(p, flagIngredients(p)).pct, 56);
});

test('el buscador general no cambia los avisos de embarazo', () => {
  const food = (name: string, ingredients: string | null, categoryTag: string | null = null) =>
    product({ barcode: 'test', name, category: 'food', ingredients, categoryTag });
  const shape = (p: ProductData) => pregnancyFoodFindings(p, 'es').map(f => `${f.id}:${f.level}`);
  assert.deepEqual(shape(food('Comté', '_Leche_ cruda de vaca, sal, fermentos lácticos, cuajo')), ['raw-milk-hard-cheese:C']);
  assert.deepEqual(shape(food('Reblochon de Savoie', '_Lait_ cru, sel, ferments, présure.')), ['raw-milk:A']);
  assert.deepEqual(shape(food('Emmental Lonchas', '_Leche_ pasteurizada de vaca, sal, fermentos _lácticos_')), ['sliced-grated-cheese:B']);
  assert.deepEqual(shape(food('Jamón serrano', 'Jamón de cerdo, sal,\r\nconservadores')), ['cured-meat:B']);
  assert.deepEqual(shape(food('Lentejas con Chorizo', 'Lentejas cocidas, agua,\r\nchorizo ahumado', 'en:prepared-dishes')), []);
  // Los sulfitos de B1 no son un aviso de embarazo.
  for (const fixture of sulphiteCases) assert.deepEqual(shape(product(fixture)), [], fixture.barcode);
});
