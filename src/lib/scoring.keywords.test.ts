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

// --- B2: un salto de línea en mitad de un nombre no lo esconde ---
// Las líneas se unen siempre. Los 8 productos tenían el nombre partido por la mitad.

const splitAllergenCases: Array<Fixture & { detected: string }> = [
  { barcode: "3600542024242", name: "Fructis Fuerza y Brillo", category: "cosmetic", ingredients: "agua.\r\n1165895 B - INGREDIENTS: AQUA/WATER, SODIUM LAURETH SULFATE,\r\nCOCO-BETAINE, GLYCOL DISTEARATE, SODIUM CHLORIDE, GUAR HYDROXY\r\nPROPYLTRIMONIUM CHLORIDE, NIACINAMIDE, SACCHARUM OFFICINARUM EXTRACT\r\n/SUGAR CANE EXTRACT, SODIUM BENZOATE, HYDROXYPROPYL-TRIMONIUM LEMON\r\nPROTEIN, SODIUM HYDROXIDE, PHENOXYETHANOL, PPG-5-CETETH-20, SALICYLIC\r\nACID, LIMONENE, FUMARIC ACID, CAMELLIA SINENSIS LEAF EXTRACT, LINALOOL,\r\nBENZYL ALCOHOL, BENZYL SALICYLATE, PYRUS MALUS FRUIT EXTRACT/APPLE\r\nFRUIT EXTRACT, CARBOMER, PYRIDOXINE HCI, GERANIOL, OCTYLDODECANOL,\r\nCITRIC ACID, CITRONELLOL, CITRUS LIMON FRUIT EXTRACT/LEMON FRUIT EXTRACT,\r\nCITRUS GRANDIS PEEL OIL/GRAPEFRUIT PEEL OIL, CITRUS LIMON PEEL EXTRACT\r\n/LEMON PEEL EXTRACT, LEUCONOSTOC/RADISH ROOT FERMENT FILTRATE, HEXYL\r\nCINNAMAL, PARFUM/FRAGRANCE (F.I.L C191360/1).\r\nServicio Atencion Consumidores", detected: "hexyl cinnamal" },
  { barcode: "4056489152750", name: "Champú reparación intensa", category: "cosmetic", ingredients: "Aqua, Sodium Laureth Sulfate, Cocamidopropyl\r\nBetaine, Sodium Chloride, Dimethiconol, Glycol Distearate,\r\nParfum, Sodium Benzoate, PEG-3 Distearate, Polyquaternium-10, L DL\r\nCitric Acid, Cetearyl Alcohol, Panthenol, \focamide MEA,\r\nLaureth-4, Potassium Sorbate, Ceteareth-18, Sodium C10-13 Alkyl\r\nBenzenesulfonate, Trideceth-10, Benzoic Acid, Phenoxyethanol, Linalool,\r\nHydrolyzed Keratin, Benzyl Alcohol, Hexyl Cinnamal, Formic Acid, Sodium\r\nHydroxide, Sorbic Acid\r\nR)\r\nWIN COSMETIC GmbH", detected: "cocamidopropyl betaine" },
  { barcode: "8001090223623", name: "Leche de coco champú", category: "cosmetic", ingredients: "Aqua, Sodium Laureth Sulfate, Cocamidopropyl Betaine\r\ndium Lauryl Sulfate, Sodium Citrate, Sodium Xylenesultonate,\r\nSodium Chloride, Stearyl Alcohol, Parfum, Cetyl Alcohol, Glycol\r\nDistearate, Glycerin, Dimethiconol, Citric Acid, Sodium Benzoate,\r\nDimethicone, Hexyl Cinnamal, Guar Hydroxypropytrimonium Chloride,\r\nTetrasodium EDTA Sodium Hydroxide, TEA-Dodecylbenzenesulfonate,\r\nPolyquaternium-6, Trihydroxystearin, Trideceth-10, Histidine, Benzyl\r\nSalicylate, Limonene, Linalool, Propylene Glycol, Butylene Glycol,\r\nMagnesium Nitrate, Ecklonia Radiata Extract, Aloe Barbadensis Leaf\r\nJuice, Zea Mays Silk Extract, Orchis Mascula Flower Extract, Cocos\r\nNucifera Fruit Extract, Alcohol Denat, Methylchloroisothiazolinone,\r\nMagnesium Chloride, Methylisothiazolinone\r\nmateriales con ingredientes de", detected: "benzyl salicylate" },
  { barcode: "8001090223746", name: "Champú purificante fresa blanca y menta dulce", category: "cosmetic", ingredients: "Aqua, Sodium Laureth Sulfate, Sodium Lauryl Sulfate, Sodium Chloride,\r\nSodium Citrate, Sodium Xylenesulfonate, Cocamidopropyl Betaine, Parfum, Sodium\r\nBenzoate, Hydroxypropyl Methylcellulose, Citric Acid, Benzyl Benzoate, Hexyl\r\nCinnamal, Tetrasodium EDTA, Sodium Hydroxide, Linalool, Butylene Glycol, Limonene,\r\nHistidine, Mentha Piperita Oil, Menthol, Mentha Arvensis Leaf Oil, Magnesium Nitrate,\r\nFragaria Chiloensis Fruit Extract, Ecklonia Radiata Extract, Aloe Barbadensis Leaf Juice,\r\nAlcohol Denat., Methylchloroisothiazolinone,\r\nMagnesium Chloride, Methylisothiazolinone\r\ningredientes\r\ntorialo S con", detected: "hexyl cinnamal" },
  { barcode: "8410213327405", name: "Huevo", category: "cosmetic", ingredients: "Aqua (Water (Eau)), Sodium Laureth Sulfate, Sodium Chloride, Cocamidopropyl\r\nBetaine, Glycol Distearate, Laureth-7, Lauramine Oxide, Sodium Cocoamphoacetate, Hydrolyzed\r\nAlbumen, Cocamide MEA, Parfum (Fragrance), Citric Acid, Methylchloroisothiazolinone,\r\nMethylisothiazolinone, Yellow 5 (CI 19140), Yellow 6 (CI 15985).", detected: "cocamidopropyl betaine" },
  { barcode: "8710908043383", name: "Champu reflejos dorados Timotei", category: "cosmetic", ingredients: "Aqua, Sodium Laureth Sulfate, Cocamidopropyl Betaine, Sodium\nChloride, Chamomilla Recutita Flower Extract, Parfum, Sodium Benzoate, Citric Acid,\nGuar Hydroxypropyltrimonium Chloride, Disodium EDTA, Maltodextrin, PPG-6,\nS0dium Hydroxide, Alpha-Isomethyl lonone, Amyl Cinnamal, Benzyl Alcohol, Benzyl\nSalicylate, Citronellol, Hexyl Cinnamal, Limonene, Linalool, CI 15985, CI 19140.", detected: "benzyl salicylate" },
];

const splitPreservativeCase: Fixture =
  { barcode: "8480000440389", name: "Hidrocrema alosadora", category: "cosmetic", ingredients: "AQUA, CYCLOPENTASILOXANE, DIMETHICONE, POLYACRYLAMIDE, BAMBUSA\r\nVULGARIS LEAF EXTRACT, HYDROLYZED PEARL C13-14 ISOPARAFFIN,\r\nGLYCERIN,GUAR HYDROXYPROPYLTRIMONIUM CHLORIDE, POLYSORBATE\r\n20, PROPYLENE GLYCOL, PARFUM, LAURETH-7, PEG-33, DIAZOLIDINYL\r\nUREA, PEG-8 DIMETHICONE, PEG-14, BHT, CITRIC ACID, TETRASODIUM\r\nEDTA, LINALOOL, ALPHA-ISOMETHYL IONONE, CITRONELLOL, SODIUM\r\nHYDROXIDE, BUTYLPHENYL METHYLPRO PIONAL, IODOPROPYNYL\r\nBUTYLCARBAMATE, XANTHAN GUM, SODIUM BENZOATE, LACTIC\r\nACID, POTASSIUM SORBATE.\r\nDermatologicamente testado. No utilizar para ninos\r\nmenores de 3 anos. Utilicese preferentemente antes\r\ndel final de: (mes/ano).",  }

// DATO SOSPECHOSO: el texto guardado empieza por «Paraffinum Liquidum» y acaba en «FABRICANTT»;
// parece una lectura defectuosa, quizá de otro producto. La prueba fija que el motor lee lo que hay.
const splitBannedCase: Fixture =
  { barcode: "8480000745385", name: "Eau de toilette mujer 9.60 Sport water", category: "cosmetic", ingredients: "Paraffinum Liquidum, Triiso onanon\r\nCetearyl Ethylhexanoate,Ispre\r\nMyristate, Retinyl Palmitate\r\nHelianthus Annuus Seed\r\nTocopheryl Acetate, Antheris Nobils\r\nFlower Oil, Lavandula Angustiolia\r\n01, Rosmarinus Officinalis\r\no1, Calendula Officinalis Extract\r\nGlycine Soja Oil, BHT, Bisabolol\r\nParfum, Alpha-Isomethyl lonone,\r\nAmyl Cinnamal, Benzyl Salicylate\r\nCitronellol, Coumarin, Eugenol,\r\nFarnesol, Geraniol, Hydroxycitronl\r\nHydroxyisohexyl 3-Cyclohexene\r\nCarboxaldehyde, Limonene Lina\r\nCI 26100.\r\nFABRICANTT",  }

test('B2: un alérgeno de contacto partido por un salto de línea genera la alerta de piel atópica', () => {
  for (const fixture of splitAllergenCases) {
    const alerts = personalAlerts(product(fixture), { skin: ['atopic'], allergies: [], language: 'es' });
    assert.ok(
      alerts.some(a => a.level === 'warn' && a.text.includes(`detectado: "${fixture.detected}"`)),
      `${fixture.barcode}: falta ${fixture.detected}`,
    );
  }
});

test('B2: «diazolidinyl⏎urea» aparece como liberador de formaldehído sin mover la nota', () => {
  const p = product(splitPreservativeCase);
  const breakdown = calculateScoreBreakdown(p, flagIngredients(p), 'es');
  assert.equal(breakdown.score, 43);
  assert.ok(breakdown.factors.some(f => f.label.startsWith('diazolidinyl urea')));
});

test('B2: un ingrediente prohibido partido por un salto de línea limita la nota a 20', () => {
  const p = product(splitBannedCase);
  const breakdown = calculateScoreBreakdown(p, flagIngredients(p), 'es');
  assert.equal(breakdown.score, 20);
  assert.ok(breakdown.factors.some(f => f.label.includes('hydroxyisohexyl 3-cyclohexene carboxaldehyde')));
});
