import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { personalAlerts } from './scoring';
import type { ProductData } from './productLookup';

const noSugarProfile = { skin: [], allergies: [], diet: ['no-sugar'], language: 'es' };

type Fixture = {
  barcode: string;
  name: string;
  ingredients: string;
  nutriments: Record<string, unknown> | null;
  additivesTags?: string[];
};

function food(fixture: Fixture): ProductData {
  return {
    barcode: fixture.barcode,
    source: 'off',
    name: fixture.name,
    brand: '',
    image: null,
    category: 'food',
    nutriscore_grade: null,
    ingredients_text: fixture.ingredients,
    ingredients_tags: [],
    labels_tags: [],
    ingredients_analysis_tags: [],
    allergens_tags: [],
    traces_tags: [],
    raw: {
      nutriments: fixture.nutriments,
      additives_tags: fixture.additivesTags || [],
    },
  };
}

test('Coca-Cola zero sin sugars_100g no afirma compatibilidad y muestra sus edulcorantes', () => {
  const product = food({
    barcode: '5000112611878',
    name: 'coca cola zero',
    ingredients: 'Eau gazéifiée, colorant : E150d, acidifiant : acide phosphorique, édulcorants : aspartame, acésulfame-K, glycosides de stéviol produits par voie enzymatique, arômes naturels, arôme caféine, correcteur d\'acidité : citrates de sodium. Contient une source de phénylalanine.',
    nutriments: null,
    additivesTags: ['en:e150d', 'en:e331', 'en:e338', 'en:e950', 'en:e951', 'en:e960c'],
  });
  const alerts = personalAlerts(product, noSugarProfile);
  assert.ok(!alerts.some(a => a.level === 'good'));
  assert.ok(alerts.some(a => a.level === 'warn' && a.text === 'Falta la tabla nutricional: no podemos confirmar si es compatible con tu dieta sin azúcar.'));
  assert.ok(alerts.some(a => a.level === 'warn' && a.text === 'Dato para tu dieta sin azúcar: contiene edulcorantes (aspartamo, acesulfamo K, glicósidos de esteviol).'));
});

test('un alimento real sin azúcar y con tabla completa conserva el tick verde', () => {
  const product = food({
    barcode: '8436033879061',
    name: 'ATÚN CLARO al natural',
    ingredients: 'Atún claro (pescado) (70%), agua y sal.',
    nutriments: {
      carbohydrates_100g: 0,
      'energy-kcal_100g': 274,
      'energy-kj_100g': 1138,
      fat_100g: 19,
      proteins_100g: 26,
      salt_100g: 1.4,
      'saturated-fat_100g': 3,
      sugars_100g: 0,
    },
  });
  assert.deepEqual(personalAlerts(product, noSugarProfile), [{
    level: 'good',
    text: 'Sin azúcares añadidos detectados: compatible con tu dieta sin azúcar.',
  }]);
});

test('la confitura con azúcares medidos mantiene su tick y añade el dato de edulcorantes', () => {
  const product = food({
    barcode: '8410175068453',
    name: 'Confitura de fresas 0% azúcares añadidos',
    ingredients: 'Fresa, agua, edulcorantes (jarabe de maltitol, sucralosa), concentrado de aronia, gelificante (pectina de frutas), acidulante (ácido cítrico), conservador (sorbato potásico), endurecedor (cloruro cálcico).',
    nutriments: { sugars_100g: 3.2 },
    additivesTags: ['en:e955', 'en:e965', 'en:e965ii'],
  });
  const alerts = personalAlerts(product, noSugarProfile);
  assert.ok(alerts.some(a => a.level === 'good' && a.text === 'Sin azúcares añadidos detectados: compatible con tu dieta sin azúcar.'));
  assert.ok(alerts.some(a => a.level === 'warn' && a.text === 'Dato para tu dieta sin azúcar: contiene edulcorantes (sucralosa, maltitol).'));
});
