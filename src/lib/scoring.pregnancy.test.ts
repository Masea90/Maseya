import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { pregnancyFoodFindings, type PregnancyFinding } from './scoring';
import type { ProductData } from './productLookup';

type Fixture = {
  barcode: string;
  name: string;
  ingredients: string | null;
  categoryTag: string | null;
};
type ExpectedFinding = Pick<PregnancyFinding, 'id' | 'level'>;

function food(fixture: Fixture): ProductData {
  return {
    barcode: fixture.barcode,
    source: 'maseya',
    name: fixture.name,
    brand: '',
    image: null,
    category: 'food',
    ingredients_text: fixture.ingredients,
    ingredients_tags: [],
    labels_tags: [],
    ingredients_analysis_tags: [],
    allergens_tags: [],
    traces_tags: [],
    raw: fixture.categoryTag
      ? { category_tag: fixture.categoryTag, categories_tags: [fixture.categoryTag] }
      : {},
  };
}

function findingShape(findings: PregnancyFinding[]): ExpectedFinding[] {
  return findings.map(({ id, level }) => ({ id, level }));
}

const cookedDeliCases: Fixture[] = [
  { barcode: "8480000592491", name: "Jamón cocido extra", ingredients: "Jamón (85% ), agua, sal, dextrosa, estabilizantes (E-451i, E-407), antioxidante (ascorbato sódico), especias, aromas, conservador (nitrito sódico),", categoryTag: null },
  { barcode: "8410843144007", name: "jamón cocido extra 1954", ingredients: "Jamón de cerdo (92%), agua, sal, aroma de humo, estabilizantes:E-407, E-451 y E-420, antioxidantes: E-316 y E-331, conservador: E-250. Puede contener trazas de proteína de leche y soja.", categoryTag: "en:white-hams" },
  { barcode: "8480000860743", name: "Jamón cocido extra finas lonchas", ingredients: "Jamón (85%), \r\nagua, \r\nsal, \r\njarabe de glucosa, \r\nestabilizantes (E-451, E-407), \r\nantioxidante (ascorbato sódico), \r\nespecias, \r\naromas, \r\nconservadores (acetato potásico, nitrito sódico).", categoryTag: "en:white-hams" },
  { barcode: "8480000592569", name: "Jamón cocido lonchas", ingredients: "Jamón (90%), sal, dextrosa, antioxidante (ascorbato sódico), estabilizante (carragenato), especias, aromas, conservador (nitrito sódico). Manténgase entre 0°C y 5°C. Abrir 5 minutos antes de servir. Una vez abierto consumir en 48 horas.", categoryTag: null },
  { barcode: "8480000403612", name: "MORTADELA", ingredients: "Carne de cerdo (64%), agua, fécula, proteína de soja, dextrosa, sal, aromas, especias, estabilizantes (E-451i, E-407), antioxidante (E-301), ajo, colorante (E-120), conservador (nitrito sódico). Carne de suino (64%), água, amido, proteína de soja, dextrose, sal, aromas, especiarias, estabilizadores (E-451i, E-407), antioxidante (E-301), alho, corante (E-120), conservante (nitrito de sódio).", categoryTag: "en:mortadelas" },
  { barcode: "8402001035531", name: "Italiana Fincas Lonchas Mortadela", ingredients: "Producto cocido de carne de cerdo. Ingredientes. Carne de cerdo (96,8%), sal, aromas, especias. Antioxidante: ascorbato sódico. Conservante: nitrito sódico. Abrir 5 minutos antes de servir.", categoryTag: "en:mortadellas" },
  { barcode: "8402001029448", name: "MORTADELA DE PAVO", ingredients: "Carne de pavo (50%), agua, aceite refinado de girasol, fécula de patata, sal, proteína de soja, dextrosa, azúcar, aromas, especias, estabilizantes (E-451, E-407), antioxidante (E-301), conservador (nitrito sódico), colorante (E-120).", categoryTag: "en:mortadellas" },
  { barcode: "8410783344468", name: "Delizias pechuga de pavo", ingredients: "Pechuga de pavo cocida (70%), agua, fibra Vegetal, estabilizantes (sorbitol, carragenato, tripolifosfato sódico, goma garrofin), sal, antioxidantes (lactato potásico, eritorbato sódico), jarabe de glucosa, sal de potasio, aroma, conservadores (nitrito sódico)", categoryTag: "en:cooked-turkey-breast-slices" },
  { barcode: "8480000057105", name: "Pechuga de Pavo Cocida 92%", ingredients: "Pechuga de pavo (92%), agua, cloruro sódico, jarabe de glucosa, estabilizantes (E-451i, E-407), aroma, cloruro potásico, antioxidante (ascorbato sódico), conservador (nitrito sódico).", categoryTag: null },
  { barcode: "4335619495357", name: "PECHUGA DE PAVO COCIDA FINAS LONCHAS", ingredients: "93% pechuga de pavo, agua, sal, antioxidantes: lactato potásico, ascorbato sódico; jarabe de glucosa, aroma, cloruro potásico, aroma de humo, conservador: nitrito sódico.", categoryTag: "en:cooked-turkey-breast" },
  { barcode: "8480000679727", name: "Pechuga de pavo finas lonchas", ingredients: "Pechuga de pavo (70%), agua, cloruro sódico, cloruro potásico, jarabe de glucosa, proteína de soja, estabilizantes (E-451i, E-407), especias, aromas, antioxidante (E-301), conservadores (E-261, E-250),", categoryTag: null },
  { barcode: "8410764018319", name: "PECHUGA DE PAVO LONCHAS ENTERAS", ingredients: "Pechuga de pavo (95%), agua, sal, dextrosa, fibras vegetales, estabilizantes (carragenanos, trifosfatos, sorbitol), aromas, extractos de especias, antioxidante (eritorbato sódico) y conservador (nitrito sódico, acetato sódico).", categoryTag: "en:turkey-breasts" },
  { barcode: "8480000867865", name: "Pechuga de pavo reducido en sal finas lonchas", ingredients: "Pechuga de pavo(65%), agua, jarabe de glucosa, dextrosa, cloruro potásico, cloruro sódico, estabilizantes e451, e-407,aromas, antioxidante e301, conservadores e261, e250", categoryTag: "en:turkey-breasts" },
  { barcode: "8436028972296", name: "FIAMBRE DE LOMO COCIDO Y ADOBADO", ingredients: "INGREDIENTES: LOMO DE CERDO (52,7%), AGUA,FÉCULA DE PATATA,SAL,DEXTROSA,ESTABILIZANTES (E-451i,E-450iii,E-450v), AZÚCARES,GELIFICANTES (E-407,E-410,E-415),FIBRA DE PULPA CÍTRICA,ANTIOXIDANTES (E-316,E-301i),CONSERVADORES (E-250,E-262i),PIMENTON,EXTRACTO DE PIMENTÓN (E-160c), AROMAS Y POTENCIADOR DEL SABOR (E-621).", categoryTag: "en:cooked-pork-loin" },
  { barcode: "8402001030277", name: "LOMBO DE PAVO", ingredients: "Lomo de pavo (80g para obtener 100g de producto final), sal, dextrosa, antioxidante (ascorbato sódico), maltodextrina y conservador (nitrito sódico).", categoryTag: "en:turkey-loin" },
  { barcode: "8480000086679", name: "Pechuga de Pollo 92%", ingredients: "Pechuga de pollo (92%), agua, cloruro sódico, jarabe de glucosa, estabilizantes (E-451i, E-407), aroma natural, cloruro potásico, antioxidante (ascorbato sódico), conservador (nitrito sódico).", categoryTag: null },
];

const unchangedCases: Array<Fixture & { expected: ExpectedFinding[] }> = [
  { ...{ barcode: "8710411045058", name: "Pate d'arachide", ingredients: "Arachides grillées 90%, huile de tournesol, matière grasse végétale de palme totalement hydrogénée, sucre, sel", categoryTag: null }, expected: [] },
  { ...{ barcode: "3560070179886", name: "Emmental Lonchas", ingredients: "_Leche_ pasteurizada de vaca, sal, fermentos _lácticos_, coagulante microbiano. Origen de la leche: la UE.", categoryTag: null }, expected: [] },
  { ...{ barcode: "5202390020490", name: "SABOR SEMICURADO lonchas / fatias", ingredients: "Agua, Aceite de coco (26%), Almidón modificado, Almidón, Sal marina, Fosfato de calcio, Aroma, Extracto de serbal, Proteína de lentejas, Correctores de acidez (Glucono-delta-lactona, Ácido cítrico), Colorante (Beta-caroteno), Vitamina B12", categoryTag: "en:vegan-cheese-substitutes" }, expected: [] },
  { ...{ barcode: "8435407822016", name: "Cordon bleu de pollo y pavo", ingredients: "Producto cárnico. Ingredientes: Carne de Pechuga de Pollo (55%), agua, fibras vegetales, sal, antioxidantes (citratos de sodio y ascorbato sódico), correctores de acidez (acetato de potasio y diacetato de potasio) y aroma. Cobertura (13%): Harina de maíz, harina de arroz, agua, aceite refinado de girasol, sal, espesante (goma xantana) y colorantes (caramelo natural y extracto de pimentón). FARCITURA DE PAVO (12%): Pechuga de pavo 60%, agua, almidón, dextrosa, sal, vinagre, extractos vegetales y aromas. QUESO FUNDIDO (8%): queso, agua, mantequilla, sólidos lácteos, lactosa, LECHE en polvo, dextrosa, proteínas de LECHE, sal, almidón modificado (patata y tapioca) y sales fundido (polifosfatos, citratos de sodio, ácido cítrico y sal). ALÉRGENOS: contiene LECHE y sus derivados (incluida LACTOSA). Puede contener SOJA.", categoryTag: "en:breaded-preparations" }, expected: [] },
  { ...{ barcode: "8402001036262", name: "Paté de hígado de cerdo Sabor Suave", ingredients: "INGREDIENTES: 1) PATÉ DE HÍGADO DE CERDO SIN GLUTAMATO MONOSÓDICO: Agua, hígado de cerdo (23%), carne de cerdo (16%), almendra (2%), proteínas de leche, almidón, sal, fibra vegetal, aromas, especias y conservador (nitrito sódico). 2) CUERPO: Cuenco comestible de paté con almendras: harina de trigo, margarina vegetal (grasas y aceites vegetales (palma, girasol, karité), agua, sal, emulgente (monoglicéridos y diglicéridos de ácidos grasos), corrector de acidez (ácido cítrico)), azúcar, agua, almendras (3,7%) y sal. PUEDE CONTENER TRAZAS DE FRUTOS DE CÁSCARA Y CACAHUETE.", categoryTag: "en:pates" }, expected: [{"id": "pate", "level": "B"}] },
  { ...{ barcode: "8402001046513", name: "Paté de Hígado Ibérico", ingredients: "Tocino de cerdo ibérico, agua, hígado de cerdo ibérico (23,5%), fibra de guisante, sal, proteína de cerdo, azúcar, aroma, especias, antioxidante (ascorbato sódico) y conservador (nitrito sódico).", categoryTag: "en:pates" }, expected: [{"id": "pate", "level": "B"}] },
  { ...{ barcode: "8412500691831", name: "PATÉ NEGRA", ingredients: "PATÉ DE HÍGADO DE CERDO (78%): Tocino, hígado de cerdo (29%), carne de cerdo (24%), agua, harina de arroz, fibra vegetal, proteína de cerdo, aroma, sal, conservador (nitrito sódico), especias. PATÉ DE HÍGADO DE POLLO (78%): Tocino, hígado de pollo (29%), carne de cerdo (24%), agua, harina de arroz, fibra vegetal, proteína de cerdo, aroma, sal, conservador (nitrito sódico), especias.", categoryTag: "en:pates" }, expected: [{"id": "pate", "level": "B"}] },
  { ...{ barcode: "8424058023651", name: "PECHUGA DE PAVO PEITO DE PERU", ingredients: "INGREDIENTES: Pan de molde 100% integral de TRIGO (46%): harina integral de TRIGO (69%), agua, levadura, azúcar, aceite refinado de girasol, sal, GLUTEN de TRIGO, almidón de maíz, conservadores (E-282, E-200, E-202), vinagre de vino, emulgentes (E-481, E-472e), agentes de tratamiento de la harina (E-341, E-300). Lechuga (20%). HUEVO cocido (17%): HUEVO, agua, vinagre de alcohol y sal. Pechuga de pavo cocida (12%): pechuga de pavo (84,5%), agua, sal, proteína de SOJA, azúcar, dextrosa, aromas, estabilizantes (E-407, E-420), antioxidantes (E-331, E-330). Salsa fina (5%): agua, aceite refinado de girasol, almidón modificado de maíz, jarabe de glucosa y fructosa, yema de HUEVO, vinagre de uva, sal, aroma y acidulante (E-330).", categoryTag: "en:sandwiches" }, expected: [{"id": "ready-to-eat", "level": "B"}] },
  { ...{ barcode: "8410486078233", name: "JUMBO PAVO", ingredients: "SALCHICHAS COCIDAS Y AHUMADAS DE PAVO (84%). INGREDIENTES: carne separada mecánicamente de pavo, agua, grasa de pollo, antioxidantes (E-407, E-450, E-466 y E-508), proteína de SOJA, aromas, estabilizantes (E-250, E-262i), conservador (E-250). Puede contener trazas de huevo, leche, pistacho.", categoryTag: "en:poultry-sausages" }, expected: [] },
];

test('los 16 fiambres cocidos generan exactamente un aviso de nivel B', () => {
  for (const fixture of cookedDeliCases) {
    const findings = pregnancyFoodFindings(food(fixture), 'es');
    assert.deepEqual(
      findingShape(findings),
      [{ id: 'cooked-deli-meat', level: 'B' }],
      fixture.barcode,
    );
  }
});

test('los controles y los dos casos dudosos conservan sus avisos', () => {
  for (const fixture of unchangedCases) {
    const findings = pregnancyFoodFindings(food(fixture), 'es');
    assert.deepEqual(findingShape(findings), fixture.expected, fixture.barcode);
  }
});

test('los textos de temperatura respetan la formulación de AESAN en los tres idiomas', () => {
  const soft = food({ barcode: 'test-soft-cheese', name: 'Brie', ingredients: null, categoryTag: 'en:soft-cheeses' });
  const cured = food({ barcode: 'test-cured-meat', name: 'Jamón serrano', ingredients: null, categoryTag: null });
  const deli = food({ barcode: 'test-cooked-deli', name: 'Jamón cocido', ingredients: null, categoryTag: null });
  const cases = [
    ['es', 'más de 70 °C durante al menos 2 minutos', 'más de 70 °C durante 2 minutos en el centro del producto', 'recalientas'],
    ['en', 'above 70 °C for at least 2 minutes', 'above 70 °C for 2 minutes in the centre of the product', 'reheated'],
    ['fr', 'plus de 70 °C pendant au moins 2 minutes', 'plus de 70 °C pendant 2 minutes au centre du produit', 'réchauffes'],
  ] as const;
  for (const [language, softFragment, curedFragment, deliFragment] of cases) {
    const softText = pregnancyFoodFindings(soft, language).find(f => f.id === 'soft-cheese')?.text || '';
    const curedText = pregnancyFoodFindings(cured, language).find(f => f.id === 'cured-meat')?.text || '';
    const deliText = pregnancyFoodFindings(deli, language).find(f => f.id === 'cooked-deli-meat')?.text || '';
    assert.ok(softText.includes(softFragment), `${language}: queso blando`);
    assert.ok(curedText.includes(curedFragment), `${language}: embutido curado`);
    assert.ok(deliText.includes(deliFragment), `${language}: fiambre cocido`);
    assert.ok(!softText.includes('centro') && !softText.includes('centre'), `${language}: el queso no añade el centro`);
  }
});
