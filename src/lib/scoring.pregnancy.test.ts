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

// --- Avisos que deben mantenerse y platos cocinados que no deben avisar ---
// Para ampliar: añade el producto real a la lista que corresponda.

// Incluye CHORIZO CRIOLLO AL HORNO: no se sabe si se vende asado o crudo, así que avisa.
const curedMeatCases: Fixture[] = [
  { barcode: "8421384009724", name: "Jamón serrano", ingredients: "Jamón de cerdo, sal, conservadores (E-252,E-250)", categoryTag: null },
  { barcode: "8421384012014", name: "Jamón Serrano", ingredients: "Jamón de cerdo, sal, azúcar, antioxidantes (E-331, E-301) y conservadores (E-252, E-250)", categoryTag: null },
  { barcode: "8480000551085", name: "Fuet espetec extra", ingredients: "Pork shoulder, bacon, ham and lean pork, salt, lactose (from milk), spices, antioxidant (sodium ascorbate), preservative (potassium nitrate). Natural edible casing", categoryTag: null },
  { barcode: "200314913038", name: "Lomo Embuchado", ingredients: "Lomo embuchado. Para elaborar 100 g de lomo embuchado, se han utilizado 166 g de carne de lomo de cerdo. Ingredientes: lomo de cerdo, sal, especias, dextrosa, antioxidante: ascorbato sódico; conservadores: nitrito sódico, nitrato potásico; fermentos.", categoryTag: "en:cured-loin" },
  { barcode: "2602063002793", name: "CHORIZO CRUD. CURADO EXTRA LALINENSE KG", ingredients: "Ingredientes:Carne de cerdo, pimenton, sal y ajo. Tripa de cerdo natural.", categoryTag: "en:chorizos" },
  { barcode: "2659118005391", name: "SALSITXÓ", ingredients: "INGREDIENTES: carne cerdo de cebo iberico, sal, LACTOSA, especias, dextrina, PROTEINA DE SOJA, azucar, estabilizante e-450iii, PROTEINA LACTEA, pimienta negra, antioxidantes e-316, conservadores, e-252, e-250, colorante e-120, PUEDE CONTENER: MOSTAZA.", categoryTag: "en:salamis" },
  { barcode: "8436009658256", name: "CHORIZO CRIOLLO AL HORNO", ingredients: "PAPADA DE CERDO (40%), MAGRO DE CERDO (33%), AGUA, PROTEÍNA DE SOJA, SAL, FÉCULA DE PATATA, DEXTROSA, ESTABILIZANTES (E-450i, E-451i), ESPECIAS, EXTRACTO DE ESPECIAS, CONSERVANTES (E-252i, E-250i), POTENCIADOR DEL SABOR (E-621), ANTIOXIDANTES (E-301, E-331iii), AROMAS NATURALES, COLORANTE (E-120)", categoryTag: "en:chorizos" },
];

const softCheeseCases: Fixture[] = [
  { barcode: "3560070149278", name: "Feta", ingredients: "_Leche_ de oveja pasteurizada (70% mín.), _leche_ de cabra pasteurizada (30% máx.), sal, coagulante microbiano, fermentos _lácticos_.", categoryTag: null },
  { barcode: "4056489163534", name: "Burrata", ingredients: "pasteurized cow's milk, 48% cream, table salt, microbial rennet, cheese cultures, acidity regulator: lactic acid, preservative: sorbic acid,", categoryTag: null },
  { barcode: "8480010249439", name: "Burrata De Búfala", ingredients: "Queso fresco de búfala de pasta hilada con nata. Ingredientes: Leche pasteurizada de búfala, nata de búfala (40%), suero de leche, sal y cuajo.", categoryTag: "en:buffalo-milk-cheeses" },
  { barcode: "8480000511911", name: "Queso fresco vaca", ingredients: "LECHE DE VACA PASTEURIZADA, SAL, Y CUAJO MICROBIANO.", categoryTag: "en:pasteurized-cheeses" },
  { barcode: "8480000511973", name: "Queso feta", ingredients: "Leche de oveja y cabra pasteurizada, sal fermentos lácticos, cuajo. Salmuera: agua, sal. 43% materia grasas sobre extracto seco", categoryTag: null },
  { barcode: "20002183", name: "Cottage Cheese", ingredients: "Queso fresco leche devaca cultivos microbianos [contienen leche), cuajo microbiano), sal.", categoryTag: null },
  { barcode: "8480000609632", name: "Queso fresco cottage", ingredients: "Leche de vaca desnatada pasteurizada, \r\nnata, \r\nsal, \r\nconservador (E202), \r\nfermentos lácticos, \r\ncuajo microbiano.", categoryTag: null },
  { barcode: "8480017324399", name: "QUESO FRESCO COTTAGE", ingredients: "Ingredientes: leche desnatada pasteurizada de vaca, nata, sal, coagulante de leche microbiano, fermentos lácticos y conservador (E202). Origen de la leche: España.", categoryTag: "en:cottage-cheeses" },
  { barcode: "3245414229228", name: "Queso fresco", ingredients: "_Leche_ pasteurizada de cabra, fermentos _lácticos_, sal, cuajo.\nOrigen de la leche: Francia.", categoryTag: "en:fresh-goat-cheese" },
  { barcode: "8436039431768", name: "Selection 5 QUESOS", ingredients: "Mozzarella fundida con queso azul (30%): mozzarella (leche pasteurizada de vaca), queso azul (leche pasteurizada de vaca), mantequilla, proteína de la leche, almidón, gelatina, sales de fundido (E 331, E 339, E 452), sal, estabilizante (E 470) y conservador (E 202). Emmental 25%: leche pasteurizada de vaca, sal, fermentos lácticos (leche) y cuajo. Gouda 25%: leche pasteurizada de vaca, cuajo, fermentos lácticos (leche) y sal. Cheddar Rojo 20%: leche pasteurizada de vaca, cuajo, fermentos lácticos (leche), sal y colorante (E 160a (iii)). Antiapelmazante (almidón de patata).", categoryTag: "en:grated-cheese" },
];

const cookedDishCases: Fixture[] = [
  { barcode: "7613287014689", name: "Cocido Madrileño -30% Sal y grasas", ingredients: "Ingredientes: garbanzos cocidos 50,9% (agua, garbanzos 21,2%), salsa (agua, carne de pollo, cebolla, puerro, tomate concentrado, puré de garbanzos, sal, aceite de oliva 0,1%, ajo, pimentón, laurel), carne de vacuno 7,0%, chorizo extra 4,9% (carne y grasa de cerdo, pimentón, sal, ajo), panceta ahumada 3,1% (panceta de cerdo, sal, humo natural), zanahoria.", categoryTag: "en:canned-legumes" },
  { barcode: "8410416002420", name: "Lentejas con Chorizo", ingredients: "INGREDIENTES: Lentejas cocidas (45%), agua, verduras en proporción variable (9%) (cebolla y zanahoria), chorizo ahumado (5%), aceite refinado de girasol, tomate concentrado, sal, azúcar, almidón de dulce, laurel y pimentón. Soja. Ingredientes con información para ALÉRGENOS: Puede contener trazas de gluten (trigo, cebada, centeno), leche y derivados (incluida lactosa) y mostaza.", categoryTag: "en:prepared-dishes" },
  { barcode: "8410416013204", name: "Macarrones con Chorizo en Salsa de Tomate", ingredients: "Pasta cocida (50%) (gluten y huevo): sémola de trigo duro, huevo (20%)), salsa de tomate (40%) (tomate triturado, aceite de oliva virgen extra, almidón de maíz, azúcar, sal, especias), chorizo (10%) (carne de cerdo, pimentón, sal, ajo). CONSERVACIÓN: Conservar en ambiente fresco y seco. INGREDIENTES PARA ALÉRGICOS: Puede contener trazas de soja, leche y derivados (incluida lactosa).", categoryTag: "en:ready-meals" },
  { barcode: "8402001010187", name: "Tortitas de maíz sabor jamón serrano", ingredients: null, categoryTag: null },
  { barcode: "8434702003458", name: "Canelones de Espinacas y Queso Fresco", ingredients: "INGREDIENTES: Leche pasteurizada en polvo reconstituida, espinacas (23,5%), pasta fresca al huevo (23,5%) (sémola de trigo duro, agua, huevo, sal), queso fresco (17%), aceite de girasol, queso Grana Padano (2%), almidón modificado de maíz, sal, azúcar, especias.", categoryTag: "en:canelloni" },
];

test('los embutidos curados de control siguen avisando con nivel B', () => {
  for (const fixture of curedMeatCases) {
    const findings = pregnancyFoodFindings(food(fixture), 'es');
    assert.deepEqual(findingShape(findings), [{ id: 'cured-meat', level: 'B' }], fixture.barcode);
  }
});

test('los quesos blandos de control siguen avisando con nivel B', () => {
  for (const fixture of softCheeseCases) {
    const findings = pregnancyFoodFindings(food(fixture), 'es');
    assert.deepEqual(findingShape(findings), [{ id: 'soft-cheese', level: 'B' }], fixture.barcode);
  }
});

test('los platos cocinados y los sabores no generan aviso de embarazo', () => {
  for (const fixture of cookedDishCases) {
    const findings = pregnancyFoodFindings(food(fixture), 'es');
    assert.deepEqual(findingShape(findings), [], fixture.barcode);
  }
});

test('el paté solo deja de avisar con una señal explícita de conserva estable', () => {
  const liver = 'Hígado de cerdo (30%), tocino, agua, sal, especias';
  const unknown = food({ barcode: 'test-pate-unknown', name: 'Paté de hígado de cerdo', ingredients: liver, categoryTag: 'en:pates' });
  const canned = food({ barcode: 'test-pate-canned', name: 'Paté de hígado de cerdo en lata', ingredients: liver, categoryTag: 'en:pates' });
  const shelf = food({ barcode: 'test-pate-shelf', name: 'Paté de hígado de cerdo', ingredients: `${liver}. Conservar en lugar fresco y seco.`, categoryTag: 'en:pates' });
  const cannedTag = food({ barcode: 'test-pate-tag', name: 'Paté de hígado de cerdo', ingredients: liver, categoryTag: 'en:canned-meats' });
  assert.deepEqual(findingShape(pregnancyFoodFindings(unknown, 'es')), [{ id: 'pate', level: 'B' }]);
  assert.deepEqual(findingShape(pregnancyFoodFindings(canned, 'es')), []);
  assert.deepEqual(findingShape(pregnancyFoodFindings(shelf, 'es')), []);
  assert.deepEqual(findingShape(pregnancyFoodFindings(cannedTag, 'es')), []);
});

test('los ingredientes solo cuentan si el nombre dice que el producto es de esa clase', () => {
  const stew = food({ barcode: 'test-stew', name: 'Fabada asturiana', ingredients: 'Alubias, agua, chorizo, morcilla, sal', categoryTag: null });
  const board = food({ barcode: 'test-board', name: 'Surtido ibérico', ingredients: 'Chorizo ibérico, salchichón ibérico', categoryTag: null });
  assert.deepEqual(findingShape(pregnancyFoodFindings(stew, 'es')), []);
  assert.deepEqual(findingShape(pregnancyFoodFindings(board, 'es')), [{ id: 'cured-meat', level: 'B' }]);
});

// --- Queso loncheado o rallado industrial (AESAN, folleto de listeriosis) ---
// El parmesano y el Grana Padano rallados son de leche cruda: la nota de «riesgo bajo» se oculta
// cuando salta este aviso, porque vale para la cuña entera y no para el rallado industrial.
const slicedGratedCheeseCases: Array<Fixture & { expected: ExpectedFinding[] }> = [
  { barcode: "3560070179886", name: "Emmental Lonchas", ingredients: "_Leche_ pasteurizada de vaca, sal, fermentos _lácticos_, coagulante microbiano. Origen de la leche: la UE.", categoryTag: null, expected: [{ id: 'sliced-grated-cheese', level: 'B' }] },
  { barcode: "3270190207696", name: "Emmental rallado", ingredients: "_Leche_ pasteurizada de vaca, sal, fermentos lácticos (contiene l_eche_), enzima coagulante. Leche origen Francia.", categoryTag: null, expected: [{ id: 'sliced-grated-cheese', level: 'B' }] },
  { barcode: "8480010205404", name: "Queso rallado mozarella", ingredients: null, categoryTag: "en:grated-cheese", expected: [{ id: 'sliced-grated-cheese', level: 'B' }] },
  { barcode: "3560070157198", name: "Queso rallado parmesano", ingredients: "Leche cruda de vaca, sal, cuajo de ternera.", categoryTag: "en:parmigiano-reggiano", expected: [{ id: 'sliced-grated-cheese', level: 'B' }] },
  { barcode: "4056489192923", name: "Grana Padano DOP rallado", ingredients: "_Leche_ cruda, sal, cuajo, conservador: lisozima de _huevo_.", categoryTag: null, expected: [{ id: 'sliced-grated-cheese', level: 'B' }] },
];

test('los quesos loncheados o rallados industriales avisan con nivel B', () => {
  for (const fixture of slicedGratedCheeseCases) {
    const findings = pregnancyFoodFindings(food(fixture), 'es');
    assert.deepEqual(findingShape(findings), fixture.expected, fixture.barcode);
  }
});

test('el aviso de queso loncheado o rallado no salta donde no toca', () => {
  const vegan = food({ barcode: "5202390020490", name: "SABOR SEMICURADO lonchas / fatias", ingredients: "Agua, Aceite de coco (26%), Almidón modificado, Almidón, Sal marina", categoryTag: "en:vegan-cheese-substitutes" });
  const pizza = food({ barcode: 'test-pizza', name: 'Pizza margarita', ingredients: 'Harina de trigo, tomate, queso rallado (mozzarella, emmental), aceite de oliva', categoryTag: 'en:pizzas' });
  const whole = food({ barcode: 'test-whole', name: 'Queso emmental cuña', ingredients: 'Leche pasteurizada de vaca, sal, fermentos lácticos', categoryTag: 'en:emmentaler' });
  const ham = food({ barcode: 'test-ham-cheese-ingredient', name: 'Paleta curada lonchas', ingredients: 'Paleta de cerdo, sal, proteína de leche, queso en polvo', categoryTag: null });
  for (const product of [vegan, pizza, whole, ham]) {
    const ids = pregnancyFoodFindings(product, 'es').map(f => f.id);
    assert.ok(!ids.includes('sliced-grated-cheese'), product.barcode);
  }
});

test('un queso blando loncheado o rallado recibe un solo aviso, no dos', () => {
  const sliced = food({ barcode: 'test-fresh-sliced', name: 'Queso fresco en lonchas', ingredients: 'Leche pasteurizada de vaca, sal, cuajo', categoryTag: null });
  const rawGrated = food({ barcode: 'test-raw-grated', name: 'Queso rallado de leche cruda', ingredients: null, categoryTag: null });
  assert.deepEqual(findingShape(pregnancyFoodFindings(sliced, 'es')), [{ id: 'soft-cheese', level: 'B' }]);
  assert.deepEqual(findingShape(pregnancyFoodFindings(rawGrated, 'es')), [{ id: 'raw-milk', level: 'A' }]);
});

test('el texto del queso loncheado o rallado propone queso entero y cita a AESAN en los tres idiomas', () => {
  const grated = food({ barcode: 'test-grated', name: 'Emmental rallado', ingredients: null, categoryTag: null });
  const fragments = [
    ['es', 'elige queso entero y córtalo o rállalo en el momento', 'más de 70 °C durante al menos 2 minutos', 'Recomendación de AESAN'],
    ['en', 'choose a whole cheese and slice or grate it just before eating', 'above 70 °C for at least 2 minutes', 'AESAN recommendation'],
    ['fr', 'choisis un fromage entier', 'plus de 70 °C pendant au moins 2 minutes', 'Recommandation de l’AESAN'],
  ] as const;
  for (const [language, ...parts] of fragments) {
    const text = pregnancyFoodFindings(grated, language).find(f => f.id === 'sliced-grated-cheese')?.text || '';
    for (const part of parts) assert.ok(text.includes(part), `${language}: ${part}`);
  }
});

// --- Marcas de alérgeno y saltos de línea que partían las frases ---
// Open Food Facts escribe «_Leche_ cruda»: el guion bajo partía «leche cruda» y la regla no la veía.

const hardRawMilkCases: Array<Fixture & { expected: ExpectedFinding[] }> = [
  { barcode: "3560070930036", name: "Comté", ingredients: "_Leche_ cruda de vaca, sal, fermentos _lácticos_, cuajo.", categoryTag: null, expected: [{ id: 'raw-milk-hard-cheese', level: 'C' }] },
  { barcode: "3560071455804", name: "Grana Padano", ingredients: "_Leche_ cruda de vaca, sal, cuajo, conservador: lisozima de _huevo_.", categoryTag: null, expected: [{ id: 'raw-milk-hard-cheese', level: 'C' }] },
];

// Productos reales de Open Food Facts (no están en el catálogo), leídos el 29/12/2026.
const offRawMilkSoftCheeses = [
  { barcode: "2456495059364", name: "Reblochon de Savoie", ingredients: "_Lait_ cru, sel, ferments, présure.", categoriesTags: ["en:dairies", "en:fermented-foods", "en:fermented-milk-products", "en:cheeses", "en:cow-cheeses", "en:uncooked-pressed-cheeses", "en:french-cheeses", "en:reblochon"] },
  { barcode: "3360950000084", name: "Reblochon de Savoie", ingredients: "_Lait_ cru de vache, ferments (dont _lait_), sel, présure", categoriesTags: ["en:dairies", "en:fermented-foods", "en:fermented-milk-products", "en:cheeses", "en:cow-cheeses", "en:uncooked-pressed-cheeses", "en:french-cheeses", "en:reblochon"] },
];

test('los quesos curados de leche cruda con «_Leche_ cruda» muestran su nota informativa', () => {
  for (const fixture of hardRawMilkCases) {
    const findings = pregnancyFoodFindings(food(fixture), 'es');
    assert.deepEqual(findingShape(findings), fixture.expected, fixture.barcode);
  }
});

test('los Reblochon reales de leche cruda salen como «No apto» (nivel A)', () => {
  for (const item of offRawMilkSoftCheeses) {
    const product: ProductData = {
      ...food({ barcode: item.barcode, name: item.name, ingredients: item.ingredients, categoryTag: null }),
      raw: { categories_tags: item.categoriesTags },
    };
    const findings = findingShape(pregnancyFoodFindings(product, 'es'));
    assert.ok(findings.some(f => f.id === 'raw-milk' && f.level === 'A'), item.barcode);
  }
});

test('guiones bajos, asteriscos y saltos de línea no esconden la leche cruda', () => {
  const texts = ['_Lait_ cru de vache, sel, ferments', 'Lait* cru de vache*, sel', 'Leche\r\ncruda de vaca, sal', '_Leche_  cruda de oveja'];
  for (const ingredients of texts) {
    const brie = food({ barcode: 'test-brie', name: 'Brie de Meaux', ingredients, categoryTag: null });
    assert.deepEqual(
      findingShape(pregnancyFoodFindings(brie, 'es')),
      [{ id: 'raw-milk', level: 'A' }, { id: 'soft-cheese', level: 'B' }],
      ingredients,
    );
  }
});
