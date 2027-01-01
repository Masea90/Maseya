import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { calculatePersonalScoreBreakdown, personalAlerts } from './scoring';
import { buildActiveProfile } from './activeProfile';
import type { ProductData } from './productLookup';

const atopicProfile = buildActiveProfile(null, { skin_type: ['atopic'] }, 'es');
const oldCapText = 'Tu perfil no penaliza este producto: coincide con la nota general';
const compensatedText = 'Tu perfil ha detectado factores desfavorables, pero los factores positivos compensan su efecto: la nota personal queda limitada a la general';

function cosmetic(barcode: string, name: string, ingredients: string): ProductData {
  return {
    barcode,
    source: 'maseya',
    name,
    brand: '',
    image: null,
    category: 'cosmetic',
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

test('Colgate Prevención Activa con alérgeno y compensación no afirma que el perfil no penaliza', () => {
  const product = cosmetic(
    '8718951471542',
    'Colgate Total PREVENCIÓN ACTIVA',
    'Glycerin, Aqua, Hydrated Silica, Sorbitol, Sodium Methyl Cocoyl Taurate, Calcium Pyrophosphate, Aroma, Tetrasodium Pyrophosphate, Cellulose Gum, Potassium Nitrate, Stannous Fluoride, Xanthan Gum, Sodium Saccharin, Cocamidopropyl Betaine, Sodium Fluoride.',
  );
  const breakdown = calculatePersonalScoreBreakdown(product, [], atopicProfile, 91);
  assert.equal(breakdown.score, 91);
  assert.ok(breakdown.factors.some(f => f.tone === 'negative' && f.delta === -8));
  assert.ok(breakdown.factors.some(f => f.label === compensatedText));
  assert.ok(!breakdown.factors.some(f => f.label === oldCapText));
  assert.deepEqual(personalAlerts(product, atopicProfile), []);
});

test('CeraVe sin factores negativos conserva el texto anterior y no genera alertas', () => {
  const product = cosmetic(
    '3337875597470',
    'Cerave Moisturising Cream',
    'AQUA/WATER, GLYCERIN, CETEARYL ALCOHOL, CAPRYLIC/CAPRIC TRIGLYCERIDE, CETYL ALCOHOL, CETEARETH-20, PETROLATUM, DIMETHICONE, PHENOXYETHANOL, BEHENTRIMONIUM METHOSULFATE, POTASSIUM PHOSPHATE, ETHYLHEXYLGLYCERIN, SODIUM LAUROYL LACTYLATE, DISODIUM EDTA, DIPOTASSIUM PHOSPHATE, CERAMIDE NP, CERAMIDE AP, PHYTOSPHINGOSINE, CHOLESTEROL, XANTHAN GUM, CARBOMER, SODIUM HYALURONATE, TOCOPHEROL, CERAMIDE',
  );
  const breakdown = calculatePersonalScoreBreakdown(product, [], atopicProfile, 83);
  assert.equal(breakdown.score, 83);
  assert.ok(!breakdown.factors.some(f => f.tone === 'negative'));
  assert.ok(breakdown.factors.some(f => f.label === oldCapText));
  assert.ok(!breakdown.factors.some(f => f.label === compensatedText));
  assert.deepEqual(personalAlerts(product, atopicProfile), []);
});
