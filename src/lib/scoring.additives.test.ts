import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { calculateScoreBreakdown, classifyIngredient, flagIngredients } from './scoring';
import { ADDITIVES_RISK } from './additivesRisk';
import type { ProductData } from './productLookup';

// Pruebas de la clasificación propia de aditivos (additivesRisk.ts) y de las
// listas de colores de alimentación. Productos reales del catálogo, tal como
// estaban guardados el 29/12/2026, con la nota medida antes y después.
// Para ampliar: añade el producto a `changed` o a `controls` con sus dos notas.

type Fixture = {
  barcode: string; brand: string; source: string | null; name: string; ingredients: string | null;
  categoryTag: string | null; nutriments: Record<string, unknown> | null; before: number; after: number;
};

// Igual que la app al cargar un producto del catálogo (fetchFromMaseya).
function product(f: Omit<Fixture, 'before' | 'after'>): ProductData {
  const raw: Record<string, unknown> = {
    barcode: f.barcode, product_name: f.name, brand: f.brand, category: 'food', category_tag: f.categoryTag,
    ingredients_text: f.ingredients, source: f.source, nutriments: f.nutriments, nutriscore_version_used: 'computed',
  };
  if (f.categoryTag) raw.categories_tags = [f.categoryTag];
  return {
    barcode: f.barcode, source: 'maseya', name: f.name, brand: f.brand, image: null, category: 'food',
    nutriscore_grade: null, ingredients_text: f.ingredients, ingredients_tags: [], labels_tags: [],
    ingredients_analysis_tags: [], allergens_tags: [], traces_tags: [], raw,
  };
}
const breakdown = (p: ProductData) => calculateScoreBreakdown(p, flagIngredients(p), 'es');
const synthetic = (ingredients: string) =>
  product({ barcode: '0', brand: '', source: 'maseya', name: 'Producto de prueba', ingredients, categoryTag: null, nutriments: null });

// Los 23 alimentos del catálogo cuya nota cambió con la clasificación propia.
const changed: Fixture[] = [
  { barcode: "2313706006862", brand: "", source: "photo", name: "POLLO ASADO", ingredients: "POLLO (97%), agua, aceite refinado de girasol, salmuera (dextrosa, sal, especias y extracto de especias), corrector de acidez (citrato sódico) y aroma, sal, almidón de maíz, estabilizante (carragenanos), ajo deshidratado, especias y aromas naturales (incluye apio y sulfitos)", categoryTag: "en:roasted-chickens", nutriments: {"fat_100g": 10, "salt_100g": 0.8, "fiber_100g": 0, "sugars_100g": 0.5, "proteins_100g": 22, "energy-kj_100g": 765, "energy-kcal_100g": 183, "carbohydrates_100g": 0.8, "saturated-fat_100g": 2.1}, before: 55, after: 68 },
  { barcode: "4056489920045", brand: "Milbona", source: "off_import", name: "High Protein Pudding Chocolate & Caramel Flavour", ingredients: "79% milk protein, skimmed milk, whipping cream (milk), modified starch, cocoa powder, thickener, carrageenan, fat reduced cocoa powder, stabiliser: sodium phosphates, colours: sulphite ammonia caramel, carotenes, salt, sweeteners: sucralose, sulfacetamide k, natural flavouring, lactose free", categoryTag: null, nutriments: null, before: 59, after: 60 },
  { barcode: "5000112611878", brand: "Coca-Cola®", source: "off_import", name: "Coca-Cola zero", ingredients: "Eau gazéifiée, colorant (E150d), acidifiants (acide phosphorique), édulcorants (aspartame, acésulfame-K), arômes naturels (dont caféine), citrate de sodium.", categoryTag: null, nutriments: null, before: 54, after: 60 },
  { barcode: "5060517882068", brand: "MONSTER", source: "photo", name: "MONSTER ENERGY ULTRA", ingredients: "INGREDIENTES: AGUA CARBONATADA, ACIDULANTE (ÁCIDO CÍTRICO), TAURINA (0.4%), REGULADOR DE ACIDEZ (CITRATOS DE SODIO), AROMAS, EXTRACTO DE RAÍZ DE PANAX GINSENG (0.08%), CONSERVANTES (SORBATO POTÁSICO, BENZOATO SÓDICO), CAFEÍNA (0.03%), CONSERVADORES (ÁCIDO SÓRBICO, ÁCIDO BENZOICO), L-CARNITINA L-TARTARATO (0.015%), VITAMINAS (B3, B5, B6, B12), CLORURO SÓDICO, D-GLUCURONOLACTONA, EXTRACTO DE SEMILLA DE GUARANÁ (0.002%), INOSITOL.", categoryTag: "en:energy-drinks", nutriments: {"salt_100g": 0.2, "sugars_100g": 0, "energy-kj_100g": 10, "energy-kcal_100g": 2, "carbohydrates_100g": 0.9}, before: 65, after: 75 },
  { barcode: "5449000133328", brand: "Coke ZERO", source: "off_import", name: "Cocacola zero sugar", ingredients: "Eau gazéifiée, colorant E150d, acidifiants , acide phosphorique, citrate de sodium, édulcorants , aspartame, acésulfame-K, arômes naturels (extraits végétaux), dont caféine, Contient une source de phénylalanine,", categoryTag: null, nutriments: null, before: 54, after: 60 },
  { barcode: "5449000214799", brand: "Coca-Cola", source: "off_import", name: "Coca-Cola Zero", ingredients: "carbonated water, colouring (e150d), acidifier (phosphoric acid), sweeteners (aspartame, acesulfame-k), natural flavors, caffeine aroma, acidity regulator (sodium citrates)", categoryTag: null, nutriments: null, before: 54, after: 60 },
  { barcode: "5449000223555", brand: "Coca-Cola", source: "off_import", name: "Coca-Cola zero cafeína", ingredients: "eau gazéifiée ; colorant : E150d ; acidifiant : acide phosphorique ; édulcorants : aspartame, acésulfame-K ; correcteur d'acidité : citrates de sodium ; arômes naturels.", categoryTag: "en:sugar-free-colas-with-artificial-sweeteners-and-without-caffeine", nutriments: null, before: 54, after: 60 },
  { barcode: "8002670011289", brand: "GRANAROLO", source: "photo", name: "STRACCIATELLA", ingredients: "UHT CREAM 55%, pasteurised MILK, salt, preservative potassium sorbate, acidity regulator: lactic acid, firming agent: calcium chloride", categoryTag: "en:stracciatella", nutriments: {"fat_100g": 22, "salt_100g": 0.5, "sugars_100g": 2.2, "proteins_100g": 10, "energy-kj_100g": 1021, "energy-kcal_100g": 247, "carbohydrates_100g": 2.2, "saturated-fat_100g": 14}, before: 22, after: 34 },
  { barcode: "8402001052866", brand: "HACENDADO", source: "photo", name: "Salsa Light", ingredients: "Agua, aceites vegetales refinados (girasol y soja en proporción variable), yema de huevo pasteurizada, estabilizante (almidón modificado de maíz), vinagre de uva, sal, zumo de limón concentrado, aroma, conservador (sorbato potásico), colorantes (beta-caroteno y extracto de pimentón), antioxidante (E-385) y edulcorante (sucralosa).", categoryTag: "en:sauces", nutriments: {"fat_100g": 30, "salt_100g": 1.7, "sugars_100g": 0, "proteins_100g": 0.8, "energy-kj_100g": 1222, "energy-kcal_100g": 292, "carbohydrates_100g": 4.7, "saturated-fat_100g": 5.3}, before: 19, after: 31 },
  { barcode: "8410313236614", brand: "CIDACOS", source: "photo", name: "CEBOLLA CARAMELIZADA", ingredients: "Cebolla, azúcar, aceite de oliva (3,9%), almidón modificado de maíz, vinagre balsámico de Modena, sal, acidulante: ácido cítrico, colorante: E150d. P Cebola, açúcar, azeite (3,9%), amido modificado de milho, vinagre balsâmico de Modena, sal, acidificante: ácido cítrico, corante: E150d.", categoryTag: "en:caramelized-onions", nutriments: {"fat_100g": 4, "salt_100g": 1.1, "sugars_100g": 17.7, "proteins_100g": 0.8, "energy-kj_100g": 535, "energy-kcal_100g": 127, "carbohydrates_100g": 21.3, "saturated-fat_100g": 0.6}, before: 35, after: 45 },
  { barcode: "8410973077008", brand: "LA SELVA", source: "photo", name: "SALCHICHAS COCIDAS FRANKFURT", ingredients: "Carne de cerdo (68%), agua, proteína de cerdo, sal, dextrosa, especias, estabilizantes (E451, E452), conservadores (E262, E250), espesante (E466), antioxidantes (E300, E301, E316), potenciador del sabor (E621), azúcar, proteína vegetal, extractos de especias, ahumado con madera de haya. Cobertura: agua, sal. Puede contener trazas de soja y leche.", categoryTag: "en:frankfurters", nutriments: {"fat_100g": 12, "salt_100g": 2, "sugars_100g": 0.9, "proteins_100g": 13, "energy-kj_100g": 684, "energy-kcal_100g": 165, "carbohydrates_100g": 0.9, "saturated-fat_100g": 4.6}, before: 19, after: 14 },
  { barcode: "8411066002310", brand: "ZERO", source: "photo", name: "DARK CHOCOLATE PURO ZERO AZÚCARES AÑADIDOS 72% COCOA", ingredients: "Cacao, edulcorantes (eritritol, maltitol, glucósidos de esteviol), manteca de cacao, inulina, emulgente (lecitina de girasol), extracto de vainilla y edulcorante (glucósidos de esteviol) (0,03%). Puede contener trazas de leche y frutos de cáscara. Contiene azúcares naturalmente presentes.", categoryTag: "en:dark-chocolates", nutriments: {"fat_100g": 39.1, "salt_100g": 0.02, "fiber_100g": 16.9, "sugars_100g": 0.7, "proteins_100g": 9.3, "energy-kj_100g": 1956, "energy-kcal_100g": 473, "carbohydrates_100g": 27.4, "saturated-fat_100g": 24.7}, before: 33, after: 45 },
  { barcode: "8423915007094", brand: "MANDUL", source: "photo", name: "Manzana Apple", ingredients: "Bizcocho con manzana. Ingredientes: manzana (24%), harina de trigo (gluten), azúcar, aceite refinado de girasol, agua, conservador (jarabe de glucosa y fructosa, agua, dextrosa, azúcar, gelificante (pectina), acidulante (ácido cítrico), aroma, conservador (sorbato potásico)), huevo, humectante (glicerina), almidón de maíz, sal, emulgentes (monoy diglicéridos de ácidos grasos), conservador (ácido sórbico), acidulante (ácido láctico, ácido cítrico), espesante (goma xantana), cúrcuma. Contiene (gluten, huevo). Puede contener trazas de frutos de cáscara, leche, soja, mostaza. / (EN) Apple cake. Ingredients: apple (24%), wheat flour (gluten), sugar, sunflower oil, water, glaze (glucose and fructose syrup, water, dextrose, sugar, gelling agent (pectin), acid (citric acid), flavour, preservative (potassium sorbate)), egg, humectants (glycerine), corn starch, salt, emulsifiers (mono and diglycerides of fatty acids), preservative (sorbic acid), acidifying (lactic acid, citric acid), thickeners (xanthan gum), turmeric. May contain traces of tree nuts, milk, soya, mustard. / (FR) Gâteau aux pommes. Ingrédients: pomme (24%), farine de blé (gluten), sucre, huile de tournesol, eau, glaçage (sirop de glucose et de fructose, eau, dextrose, sucre, gélifiant (pectine), acide (acide citrique), arôme, conservateur (sorbate de potassium)), œuf, humectants (glycérine), amidon de maïs, sel, émulsifiants (mono- et diglycérides d'acides gras), conservateur (acide sorbique), acidifiant (acide lactique, acide citrique), épaississant (gomme de xanthane), curcuma. Peut contenir des traces de fruits à coque, lait, soja, moutarde. / (PT) Bolo de maçã. Ingredientes: maçã (24%), farinha de trigo (glúten), açúcar, óleo de girassol, água, cobertura (xarope de glicose e frutose, água, dextrose, açúcar, gelificante (pectina), acidificante (ácido cítrico), aroma, conservante (sorbato de potássio)), ovo, humectante (glicerina), amido de milho, sal, emulsionantes (mono e diglicerídeos de ácidos gordos), conservante (ácido sórbico), acidificante (ácido lático, ácido cítrico), espessante (goma xantana), açafrão-da-índia. Pode conter vestígios de frutos de casca rija, leite, soja, mostarda. / (DE) Apfelkuchen. Zutaten: Apfel (24%), Weizenmehl (Gluten), Zucker, Sonnenblumenöl, Wasser, Glasur (Glukose-Fruktose-Sirup, Wasser, Dextrose, Zucker, Geliermittel (Pektin), Säuerungsmittel (Zitronensäure), Aroma, Konservierungsmittel (Kaliumsorbat)), Ei, Feuchthaltemittel (Glycerin), Maisstärke, Salz, Emulgatoren (Mono- und Diglyceride von Speisefettsäuren), Konservierungsmittel (Sorbinsäure), Säuerungsmittel (Milchsäure, Zitronensäure), Verdickungsmittel (Xanthan), Kurkuma. Kann Spuren von Schalenfrüchten, Milch, Soja, Senf enthalten. / (NL) Appelcake. Ingrediënten: appel (24%), tarwebloem (gluten), suiker, zonnebloemolie, water, glazuur (glucosestroop, fructose, water, dextrose, suiker, geleermiddel (pectine), voedingszuur (citroenzuur), aroma, conserveermiddel (kaliumsorbaat)), ei, bevochtigingsmiddelen (glycerine), maïszetmeel, zout, emulgatoren (mono- en diglyceriden van vetzuren), conserveermiddel (sorbinezuur), voedingszuur (melkzuur, citroenzuur), verdikkingsmiddel (xanthaangom), kurkuma. Kan sporen bevatten van noten, melk, soja, mosterd.", categoryTag: "en:apple-cakes", nutriments: {"fat_100g": 15.6, "salt_100g": 1.02, "fiber_100g": 1.2, "sugars_100g": 18.9, "proteins_100g": 3.9, "energy-kj_100g": 1550, "energy-kcal_100g": 370, "carbohydrates_100g": 53, "saturated-fat_100g": 2.07}, before: 16, after: 31 },
  { barcode: "8436026538531", brand: "PANADERÍA", source: "photo", name: "BIZCOCHO MÁRMOL", ingredients: "Harina de TRIGO, aceite de girasol y SOJA en proporción variable, azúcar, HUEVO pasteurizado, azúcar invertido, humectantes (sorbitol y glicerina), cacao en polvo semidesgrasado, almidón de maíz, gasificantes (carbonato ácido de sodio, difosfato disódico), proteína de LECHE, conservadores (ácido sórbico, sorbato potásico), sal, aromas (mantequilla, chocolate, limón), acidulante (ácido cítrico), colorante (caroteno). Puede contener trazas de FRUTOS SECOS DE CÁSCARA.", categoryTag: "en:marble-cakes", nutriments: {"fat_100g": 25, "salt_100g": 0.1, "sugars_100g": 28, "proteins_100g": 6.9, "energy-kj_100g": 1862, "energy-kcal_100g": 446, "carbohydrates_100g": 46, "saturated-fat_100g": 2.7}, before: 19, after: 34 },
  { barcode: "8480010194333", brand: "EROSKI", source: "photo", name: "Base Orea Pizza Sin Gluten", ingredients: "Base de pizza. Ingredientes: Preparado panificable (almidón de maíz, fécula de patata, fécula de tapioca, harina de arroz, dextrosa, espesante (goma xantana), sal, harina de trigo sarraceno, proteína de soja, harina de trigo, espesante (hidroxipropilmetilcelulosa), conservadores (sorbato potásico, propionato cálcico)), agua, harina de arroz, aceite de girasol, levadura, humectante (E 422), sal, azúcar, gelificante (E 415), proteína de soja, conserva-dores (E 282, E 202) y anti-oxidante (E 300). Puede contener trazas de nueces (frutos de cáscara) y leche.", categoryTag: "en:pizzas", nutriments: {"fat_100g": 4.3, "salt_100g": 2.8, "fiber_100g": 0, "sugars_100g": 3.9, "proteins_100g": 3.1, "energy-kj_100g": 1385, "energy-kcal_100g": 327, "carbohydrates_100g": 69, "saturated-fat_100g": 0.5}, before: 13, after: 25 },
  { barcode: "8480010202434", brand: "EROSKI", source: "photo", name: "Dulce de membrillo Irasagar-Gozoa Light", ingredients: "Pulpa de membrillo, jarabe de glucosa y fructosa, azúcar, espesante: carragenano, acidulante: ácido cítrico, conservador: benzoato sódico, edulcorante: sucralosa.", categoryTag: "en:quince-pastes", nutriments: {"fat_100g": 0, "salt_100g": 0.5, "fiber_100g": 1.7, "sugars_100g": 15, "proteins_100g": 0.6, "energy-kj_100g": 687, "energy-kcal_100g": 162, "carbohydrates_100g": 39, "saturated-fat_100g": 0}, before: 26, after: 39 },
  { barcode: "8480010209853", brand: "Eroski", source: "photo", name: "Minicoquetas Minitortiñas Sabor Queso", ingredients: "Ingredientes: Cereales 89% (sémola de maíz y/o arroz), aceite de girasol, aroma (contiene leche), sal, aroma de queso 2% (contiene leche), emulgente: E322 (lecitina de girasol), sal, potenciador del sabor: E621, emulgente: E551, almidón modificado (lecitina de soja), sal. Puede contener trazas de gluten.", categoryTag: "en:cheese-flavor-corn-cakes", nutriments: {"fat_100g": 15.2, "salt_100g": 2.1, "sugars_100g": 1.9, "proteins_100g": 6.6, "energy-kj_100g": 1874, "energy-kcal_100g": 446, "carbohydrates_100g": 70, "saturated-fat_100g": 2}, before: 26, after: 21 },
  { barcode: "8480010254167", brand: "EROSKI", source: "photo", name: "Galletas Choco cereales", ingredients: "Ingredientes: Harina de trigo, chips de chocolate 18% (azúcar, pasta de cacao, dextrosa, manteca de cacao, emulgente (lecitina de soja)), azúcar, arroz inflado cubierto con cacao en polvo 10% (harina de arroz, harina de maíz, azúcar, cacao desgrasado en polvo 5%, aceite vegetal 1% (girasol alto oleico), sal, aroma natural), aceite vegetal 9% (girasol alto oleico), jarabe de glucosa y fructosa, emulgente (lecitina de soja), sal, gasificantes (carbonato ácido de amonio y carbonato ácido de sodio), colorante (caramelo natural), antioxidante (metabisulfito sódico), aroma. Puede contener trazas de leche y mostaza.", categoryTag: "en:chocolate-biscuits", nutriments: {"fat_100g": 14, "salt_100g": 0.55, "fiber_100g": 4.4, "sugars_100g": 28, "proteins_100g": 6.5, "energy-kj_100g": 1871, "energy-kcal_100g": 445, "carbohydrates_100g": 71, "saturated-fat_100g": 4.5}, before: 16, after: 22 },
  { barcode: "8480010298796", brand: "EROSKI", source: "photo", name: "Coco Kokoa Natural", ingredients: "Ingredientes: Agua, crema de coco 25 %, zumo de coco 12 %, almidón de maíz modificado, espesantes: carragenanos, aromas naturales, sal marina, fermentos (Streptococcus thermophilus, Lactobacillus bulgaricus).", categoryTag: "en:plant-based-yogurts", nutriments: {"fat_100g": 6, "salt_100g": 0.07, "fiber_100g": 0.4, "sugars_100g": 0.8, "proteins_100g": 0.6, "energy-kj_100g": 320, "energy-kcal_100g": 77, "carbohydrates_100g": 5, "saturated-fat_100g": 5.7}, before: 34, after: 47 },
  { barcode: "8480010355185", brand: "EROSKI", source: "photo", name: "Pastel de atún Atun-pastela Pastís de tonyina", ingredients: "PASTEL FRÍO DE ATÚN. Plato preparado refrigerado. Ingredientes: pan de molde (27%) (harina de trigo, agua, levadura, aceite vegetal de girasol, sal, vinagre de vino, harina de habas, emulgentes (monoacetil y diacetil tartárico de monoglicéridos y diglicéridos de ácidos grasos), monoglicéridos y diglicéridos de ácidos grasos), conservadores (propionato cálcico y ácido sórbico)), fibra de trigo, gluten de trigo, antioxidante (ácido ascórbico)), mayonesa (aceite vegetal de girasol, agua, yema de huevo, jarabe de glucosa y fructosa, vinagre de vino, sal, almidón modificado de maíz, estabilizante (goma xantana), conservador (sorbato potásico), acidulante (ácido láctico), antioxidante (EDTA de calcio y disodio) y aromas naturales), atún en conserva (21%) (atún, aceite vegetal de girasol y sal (pescado)), salsa de pimiento (tomate, pimiento concentrado, aceite vegetal de girasol, almidón modificado de maíz, azúcar, hortalizas (cebolla y ajo), sal y acidulante (ácido cítrico)) y huevo cocido. Puede contener trazas de crustáceos, moluscos, soja, leche, frutos de cáscara, apio, mostaza, sésamo y sulfitos. Alérgenos en negrita. Conservación: envasado en atmósfera protectora. Conservar entre 0-4°C. Una vez abierto consumir en su totalidad. Modo de empleo: para consumir frío. Se recomienda retirar de nevera 10 minutos antes de su uso.", categoryTag: "en:fish-pies", nutriments: {"fat_100g": 13, "salt_100g": 1.2, "sugars_100g": 3.4, "proteins_100g": 8.3, "energy-kj_100g": 932, "energy-kcal_100g": 223, "carbohydrates_100g": 18, "saturated-fat_100g": 1.9}, before: 24, after: 54 },
  { barcode: "8480010363951", brand: "EROSKI basic", source: "photo", name: "Hummus Clásico", ingredients: "Hummus. Crema de garbanzos. Ingredientes: Garbanzo (65%) (Garbanzos cocidos (60%) (garbanzo, agua, sal) y harina de garbanzo (5%)), agua, aceite refinado de girasol, zumo de limón (sulfatos), harina de sésamo tostado, sal, antioxidantes (gluconolactona, EDTA cálcico disódico y ácido cítrico), aceite de oliva, azúcar, espesante (goma xantana), conservadores (sorbato potásico y benzoato sódico), pasta de ajo y aromas. Puede contener leche y sus derivados (incluida la lactosa), mostaza, gluten, crustáceos, huevos, pescado, moluscos, apio y soja. Conservación: Mantener refrigerado entre 0 y 4 °C. Una vez abierto, consumir antes de 3 días.", categoryTag: "en:hummus", nutriments: {"fat_100g": 11, "salt_100g": 1.5, "fiber_100g": 6.2, "sugars_100g": 0.9, "proteins_100g": 7.6, "energy-kj_100g": 824, "energy-kcal_100g": 198, "carbohydrates_100g": 14, "saturated-fat_100g": 1.1}, before: 32, after: 50 },
  { barcode: "8480010367980", brand: "EROSKI", source: "photo", name: "Tallarines al wok", ingredients: "Pasta alimenticia de sémola de trigo duro cocida (40%), repollo, cebolla, zanahoria, aceite refinado de girasol, setas shiitake cultivadas (5%) [Lentinula edodes], salsa de soja [agua, judías de soja, harina de trigo, sal, sorbato de potasio, colorante (caramelo E150d)], acidulantes (lactato potásico y acetato sódico), extracto de levadura, azúcar de colorante natural (caramelo, E150a) y ajo. Puede contener trazas de huevo, crustáceos, pescado, cacahuetes, leche, frutos de cáscara, apio, mostaza, sésamo, sulfitos y moluscos.", categoryTag: "en:noodles", nutriments: {"fat_100g": 3.2, "salt_100g": 0.8, "fiber_100g": 3.5, "sugars_100g": 1.5, "proteins_100g": 4.6, "energy-kj_100g": 633, "energy-kcal_100g": 150, "carbohydrates_100g": 24, "saturated-fat_100g": 0.3}, before: 30, after: 60 },
  { barcode: "9426790520992", brand: "AMETLLER ORIGEN", source: "photo", name: "JOGURT CREMÓS MANGO", ingredients: "YOGUR AZUCARADO CON MANGO, 125g. INGREDIENTES: Yogur azucarado (82%) (leche pasteurizada de vaca, azúcar (2,5%) leche en polvo, proteínas de la leche y fermentos lácticos) y preparación de fruta (18%) (mango (17%), azúcar, almidón modificado de maíz, zumo de mango, conservador (sorbato potásico), estabilizante (carragenano) y antioxidante (ácido ascórbico)). Origen de la leche: España.", categoryTag: "en:mango-yogurts", nutriments: {"fat_100g": 2.3, "salt_100g": 0.1, "sugars_100g": 15, "proteins_100g": 3.6, "energy-kj_100g": 429, "energy-kcal_100g": 102, "carbohydrates_100g": 15, "saturated-fat_100g": 1.5}, before: 34, after: 59 },
];

// Controles: fosfato como único aditivo señalado. NO pueden cambiar de nota.
const controls: Fixture[] = [
  { barcode: "4056489576471", brand: "", source: "photo", name: "BURGERS MERLUZA Y CAMARONES", ingredients: "71% merluza (pescado), agua, harina de arroz, 5% camarón (crustáceos), aceite refinado de girasol, fibras vegetales (guisante, bambú, psyllium, cítrica), fécula de patata, sal, estabilizadores: alga Eucheuma, trifosfatos, metilcelulosa; corrector de acidez: citrato trisódico; especias, extractos de especias y proteína de guisante. Puede contener trazas de moluscos.", categoryTag: "en:fish-burgers", nutriments: {"fat_100g": 4.9, "salt_100g": 1.6, "fiber_100g": 1, "sugars_100g": 0.9, "proteins_100g": 13, "energy-kj_100g": 534, "energy-kcal_100g": 127, "carbohydrates_100g": 7.3, "saturated-fat_100g": 0.6}, before: 40, after: 40 },
  { barcode: "50112784", brand: "Aquarius", source: "off_import", name: "Aquarius Limón", ingredients: "Agua, azúcar, ácido citrico, acido málico,  clorudo sódico, fosfato potásico, fosfato cálcico, citrato sódico, antioxidante ácido ascórbico, E-414, E-445, sucralosa, acesultamo K, aromas naturales de limón, otros aromas naturales", categoryTag: "en:sweetened-beverages", nutriments: {"fat_100g": 0, "salt_100g": 0.05, "sugars_100g": 4.4, "proteins_100g": 0, "energy-kj_100g": 79, "energy-kcal_100g": 19, "carbohydrates_100g": 4.4, "saturated-fat_100g": 0}, before: 10, after: 10 },
  { barcode: "8431876354232", brand: "Carrefour", source: "photo", name: "CAFÉ LATTE Proteína Plus", ingredients: "Leche desnatada pasteurizada (0.5% M.G.) (76%), café (16%) [agua y café Arábica natural soluble (1%)], proteína de la leche en polvo, nata pasteurizada, corrector de acidez: fosfatos de sodio; edulcorante: acesulfamo K, estabilizante: goma guar. Contenido de cafeína: 63 mg/250 ml.", categoryTag: "en:milk-drinks", nutriments: {"fat_100g": 0.9, "salt_100g": 0.19, "sugars_100g": 3.8, "proteins_100g": 7.9, "energy-kj_100g": 232, "energy-kcal_100g": 55, "carbohydrates_100g": 3.8, "saturated-fat_100g": 0.7}, before: 13, after: 13 },
  { barcode: "8435407822016", brand: "BonChef", source: "photo", name: "Cordon bleu de pollo y pavo", ingredients: "Producto cárnico. Ingredientes: Carne de Pechuga de Pollo (55%), agua, fibras vegetales, sal, antioxidantes (citratos de sodio y ascorbato sódico), correctores de acidez (acetato de potasio y diacetato de potasio) y aroma. Cobertura (13%): Harina de maíz, harina de arroz, agua, aceite refinado de girasol, sal, espesante (goma xantana) y colorantes (caramelo natural y extracto de pimentón). FARCITURA DE PAVO (12%): Pechuga de pavo 60%, agua, almidón, dextrosa, sal, vinagre, extractos vegetales y aromas. QUESO FUNDIDO (8%): queso, agua, mantequilla, sólidos lácteos, lactosa, LECHE en polvo, dextrosa, proteínas de LECHE, sal, almidón modificado (patata y tapioca) y sales fundido (polifosfatos, citratos de sodio, ácido cítrico y sal). ALÉRGENOS: contiene LECHE y sus derivados (incluida LACTOSA). Puede contener SOJA.", categoryTag: "en:breaded-preparations", nutriments: {"fat_100g": 10.79, "salt_100g": 1.7, "sugars_100g": 0.96, "proteins_100g": 11.77, "energy-kj_100g": 853, "energy-kcal_100g": 204, "carbohydrates_100g": 14.92, "saturated-fat_100g": 2.06}, before: 30, after: 30 },
];

test('los 23 alimentos que cambian dan la nota medida', () => {
  for (const f of changed) {
    assert.notEqual(f.before, f.after, f.barcode);
    assert.equal(breakdown(product(f)).score, f.after, `${f.barcode} ${f.name}`);
  }
});

test('controles de fosfato: la nota no cambia', () => {
  for (const f of controls) {
    assert.equal(f.before, f.after, f.barcode);
    assert.equal(breakdown(product(f)).score, f.before, `${f.barcode} ${f.name}`);
  }
});

test('cada entrada de la tabla lleva nivel, base, fuente y enlace', () => {
  for (const [tag, e] of Object.entries(ADDITIVES_RISK)) {
    assert.ok([1, 2, 3].includes(e.tier), tag);
    assert.ok(e.basis.length > 5 && e.source.length > 40, tag);
    assert.match(e.url, /^https:\/\//, tag);
    if (/IARC/.test(e.basis)) assert.match(e.source, /identifica peligros, no riesgos/, tag);
  }
});

test('niveles: casos iguales, mismo color', () => {
  const risk = (c: string) => ADDITIVES_RISK[`en:${c}`]?.risk;
  for (const c of ['e220', 'e221', 'e222', 'e223', 'e224', 'e226', 'e227', 'e228']) {
    assert.equal(risk(c), 'moderate', c);
    assert.equal(ADDITIVES_RISK[`en:${c}`].tier, 1, c);
    assert.equal(ADDITIVES_RISK[`en:${c}`].basis, 'Alérgeno de declaración obligatoria', c);
  }
  for (const c of ['e102', 'e110', 'e122', 'e124', 'e129', 'e320', 'e951', 'e210', 'e211', 'e212', 'e213', 'e407', 'e407a']) assert.equal(risk(c), 'moderate', c);
  for (const c of ['e249', 'e250', 'e251', 'e252', 'e620', 'e621', 'e622', 'e623', 'e624', 'e625', 'e338', 'e339', 'e340', 'e341', 'e343', 'e450', 'e451', 'e452']) assert.equal(risk(c), 'high', c);
});

test('sin base, sin color: no están en la tabla', () => {
  const removed = ['e491', 'e492', 'e493', 'e494', 'e495', 'e507', 'e508', 'e509', 'e511', 'e200', 'e202', 'e131', 'e133', 'e142', 'e155',
    'e432', 'e433', 'e434', 'e435', 'e436', 'e150c', 'e150d', 'e459', 'e473', 'e481', 'e482', 'e960'];
  for (const c of removed) assert.equal(ADDITIVES_RISK[`en:${c}`], undefined, c);
  // E321 (BHT) está pendiente: ni entra en la tabla ni cambia de color.
  assert.equal(ADDITIVES_RISK['en:e321'], undefined);
  assert.equal(classifyIngredient('E321', 'food'), 'avoid');
  assert.equal(classifyIngredient('BHT', 'food'), 'avoid');
});

test('listas: una sustancia, un color', () => {
  for (const n of ['aspartame', 'E951', 'tartrazine', 'E102', 'E110', 'E122', 'E124', 'E129', 'E211', 'BHA', 'E320', 'sulfitos', 'E223'])
    assert.equal(classifyIngredient(n, 'food'), 'caution', n);
  for (const n of ['E621', 'monosodium glutamate', 'E620', 'E625', 'E250', 'E249'])
    assert.equal(classifyIngredient(n, 'food'), 'avoid', n);
  for (const n of ['E150d', 'sorbato potásico', 'E202', 'E491', 'cloruro de calcio'])
    assert.equal(classifyIngredient(n, 'food'), 'safe', n);
  // Cosmética no cambia: el BHA sigue en rojo.
  assert.equal(classifyIngredient('BHA', 'cosmetic'), 'avoid');
  assert.equal(classifyIngredient('BHT', 'cosmetic'), 'avoid');
});

test('la aritmética no cambia: −25 nivel alto, −12 nivel moderado, −5 por extra', () => {
  const delta = (ingredients: string) =>
    breakdown(synthetic(ingredients)).factors.filter(f => /Maseya/.test(f.label)).map(f => f.delta);
  assert.deepEqual(delta('Carne de cerdo, sal, conservador (nitrito sódico).'), [-25]);
  assert.deepEqual(delta('Membrillo, azúcar, conservador (benzoato sódico).'), [-12]);
  assert.deepEqual(delta('Carne de cerdo, sal, difosfatos, conservador (nitrito sódico).'), [-25, -5]);
});

test('los textos no atribuyen la clasificación a la EFSA', () => {
  const all = [...changed, ...controls].map(product).concat([
    synthetic('Harina de trigo, sal, antioxidante (metabisulfito sódico).'),
    synthetic('Carne de cerdo, sal, difosfatos, conservador (nitrito sódico).'),
  ]);
  for (const p of all) {
    for (const f of breakdown(p).factors) {
      assert.doesNotMatch(f.label, /según EFSA|riesgo EFSA|señalado por la EFSA|sobreexposición/, `${p.barcode}: ${f.label}`);
    }
  }
  const sulphite = breakdown(all[all.length - 2]).factors.find(f => /E223/.test(f.label));
  assert.ok(sulphite, 'falta la línea del sulfito');
  assert.match(sulphite.label, /^Alérgeno de declaración obligatoria: E223/);
  assert.match(sulphite.label, /Clasificación de Maseya, a partir de los dictámenes de la EFSA, las monografías de la IARC y el Reglamento europeo/);
  assert.equal(sulphite.delta, -12);
  const nitrite = breakdown(all[all.length - 1]).factors.find(f => /E250/.test(f.label));
  assert.ok(nitrite && /nivel alto: E250 - Nitrito sódico \(IARC, Grupo 2A\)/.test(nitrite.label));
});
