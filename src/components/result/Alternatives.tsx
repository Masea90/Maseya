import { useEffect, useState } from 'react';
import { track } from '@/lib/analytics';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import type { ProductData } from '@/lib/productLookup';
import { supabase } from '@/integrations/supabase/client';
import {
  flagIngredients,
  calculateScore,
  calculatePersonalScore,
  scoreLabel,
  loadOnboarding,
  evaluateDataConfidence,
} from '@/lib/scoring';
import { hasHealthDataConsent } from '@/components/consent/ConsentModal';
import { guessCategoryTagsFromName, isFoodCategoryTag, isBroadCategoryTag } from '@/lib/categoryGuess';
import { computeNutriScore } from '@/lib/nutriscore';


interface Props {
  current: ProductData;
  /** Baseline to beat. Pass the personal score when consent is on, else the general score. */
  currentScore: number;
  /** Normalized profile (buildActiveProfile) so cards show the PERSONAL score. */
  profile?: Record<string, unknown> | null;
  /** Health-data consent — when true the card score is the personal one. */
  consent?: boolean;
}

interface Candidate {
  data: ProductData;
  /** Score shown on the card (personal when consent is on, else general). */
  score: number;
  /** Objective quality, always general — used for the absolute quality floor. */
  general: number;
  label: ReturnType<typeof scoreLabel>;
  flagged: ReturnType<typeof flagIngredients>;
}

// v15: single ordered pipeline. Subgroups now cover the main food staples and
// a candidate must prove its subgroup BY NAME (community tags are unreliable:
// a Sanex shower gel tagged en:shampoos kept surfacing for shampoos).
// v18: catalog checked for every tag, cosmetics may prove subgroup by tag.
const CACHE_PREFIX = 'maseya_alts_v20::';
const FETCH_TIMEOUT_MS = 8000;
/**
 * Meaningful-improvement rule (v16). An alternative is only worth showing when
 * it is clearly better AND good on its own:
 *  - at least +15 points over the scanned product (1-10 is noise),
 *  - at least 60/100 on its own general score,
 *  - and if the scanned product already scores >= 60, the bar rises to 75.
 */
const MIN_IMPROVEMENT = 15;
const MIN_QUALITY = 60;
const GOOD_BASE = 60;
const MIN_QUALITY_WHEN_GOOD = 75;
const MAX_SHOWN = 4;

/** Quality bar a candidate must clear given the scanned product's score. */
export const qualityBarFor = (currentScore: number): number =>
  currentScore >= GOOD_BASE ? MIN_QUALITY_WHEN_GOOD : MIN_QUALITY;

/** Does this candidate deserve to be recommended over the scanned product? */
export const isMeaningfulAlternative = (
  candidateShown: number,
  candidateGeneral: number,
  currentScore: number,
): boolean =>
  candidateGeneral >= qualityBarFor(currentScore) &&
  candidateShown >= currentScore + MIN_IMPROVEMENT;

// TODO: derive country from user locale/settings when we expand beyond Spain.
const COUNTRY_TAG = 'en:spain';


// Categories that are NEVER a valid alternative for food or cosmetics
// (OBF also hosts household cleaning products — real case: dishwasher tablets
// surfacing as an alternative to a cleansing milk).
const HOUSEHOLD_TAG_HINTS = [
  'dishwash', 'detergent', 'cleaning', 'cleaner', 'laundry', 'household',
  'bleach', 'descaler', 'fabric-softener', 'washing-up', 'washing-machine',
  'air-freshener', 'insecticide', 'pet-', 'stain-remover',
];
const HOUSEHOLD_NAME_HINTS = [
  'lavavajillas', 'loica', 'loiça', 'detergente', 'limpiahogar', 'quitagrasas',
  'lejia', 'suavizante', 'friegasuelos', 'limpiacristales', 'antical',
  'dishwasher', 'laundry', 'detergent', 'fabric softener', 'bleach',
];
// Cosmetic-ish tags that must never appear as a FOOD alternative.
const COSMETIC_TAG_HINTS = [
  'shampoo', 'cosmetic', 'deodorant', 'toothpaste', 'sunscreen', 'sun-care',
  'shower-gel', 'soap', 'cream', 'lotion', 'cleanser', 'perfume', 'makeup',
  'hair-care', 'skin-care',
];

const normTxt = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// --- Semantic incompatibility ----------------------------------------------
// Two products can share a parent category (en:sauces) and still be absurd
// substitutes (mayonnaise vs ketchup). Within a known family, a candidate is
// only valid if it belongs to the SAME subgroup as the scanned product.
interface SubGroup {
  id: string;
  family: 'sauces' | 'dairy' | 'drinks' | 'staples' | 'cosmetic';
  tags: string[];      // exact OFF/OBF category tags
  names: string[];     // normalized name hints
}

const SUBGROUPS: SubGroup[] = [
  // Sauces & condiments
  { id: 'mayo', family: 'sauces', tags: ['en:mayonnaises', 'en:mayonnaise', 'en:light-mayonnaises'], names: ['mayonesa', 'mayonnaise', 'ligeresa'] },
  { id: 'ketchup', family: 'sauces', tags: ['en:ketchup', 'en:ketchups', 'en:tomato-ketchup'], names: ['ketchup', 'catsup'] },
  { id: 'mustard', family: 'sauces', tags: ['en:mustards', 'en:mustard'], names: ['mostaza', 'mustard', 'moutarde'] },
  { id: 'tomato-sauce', family: 'sauces', tags: ['en:tomato-sauces', 'en:tomato-pastes', 'en:pasta-sauces'], names: ['tomate frito', 'salsa de tomate', 'tomato sauce', 'sofrito'] },
  { id: 'hot-sauce', family: 'sauces', tags: ['en:hot-sauces', 'en:chili-sauces'], names: ['salsa picante', 'hot sauce', 'sriracha', 'tabasco'] },
  // Dairy
  { id: 'yogurt', family: 'dairy', tags: ['en:yogurts', 'en:yoghurts', 'en:plain-yogurts', 'en:fermented-milk-products'], names: ['yogur', 'yoghurt', 'yogurt', 'skyr', 'kefir'] },
  { id: 'cheese', family: 'dairy', tags: ['en:cheeses', 'en:fresh-cheeses', 'en:processed-cheese'], names: ['queso', 'cheese', 'fromage'] },
  { id: 'milk', family: 'dairy', tags: ['en:milks', 'en:semi-skimmed-milks', 'en:whole-milks', 'en:skimmed-milks', 'en:plant-based-milk-alternatives'], names: ['leche', 'milk', 'bebida de avena', 'bebida de soja', 'bebida de almendra', 'bebida vegetal'] },
  // Drinks
  { id: 'water', family: 'drinks', tags: ['en:waters', 'en:mineral-waters', 'en:spring-waters', 'en:natural-mineral-waters'], names: ['agua', 'water'] },
  { id: 'soda', family: 'drinks', tags: ['en:sodas', 'en:carbonated-drinks', 'en:colas', 'en:soft-drinks'], names: ['refresco', 'cola', 'soda', 'gaseosa'] },
  { id: 'juice', family: 'drinks', tags: ['en:fruit-juices', 'en:juices', 'en:nectars', 'en:fruit-nectars'], names: ['zumo', 'jugo', 'juice', 'nectar'] },
  { id: 'energy', family: 'drinks', tags: ['en:energy-drinks'], names: ['energy', 'energetica', 'energetico'] },
  // Food staples — added after real cross-category cases ("tostadas" offered
  // as an alternative to pasta and to a nut cocktail).
  { id: 'biscuits', family: 'staples', tags: ['en:biscuits', 'en:cookies', 'en:biscuits-and-crackers', 'en:sweet-biscuits', 'en:shortbread-cookies'], names: ['galleta', 'galletas', 'biscuit', 'cookie', 'digestive', 'maria'] },
  { id: 'toasts', family: 'staples', tags: ['en:toasts', 'en:rusks', 'en:crispbreads', 'en:breads', 'en:sliced-breads'], names: ['tostada', 'tostadas', 'pan ', 'biscote', 'crispbread', 'rusk', 'toast'] },
  { id: 'pasta', family: 'staples', tags: ['en:pastas', 'en:dry-pasta', 'en:fresh-pasta', 'en:noodles', 'en:spaghetti', 'en:macaroni'], names: ['pasta', 'tallarin', 'tallarines', 'espagueti', 'spaghetti', 'macarron', 'fideos', 'noodle'] },
  { id: 'rice', family: 'staples', tags: ['en:rices', 'en:white-rices', 'en:whole-rices'], names: ['arroz', 'rice', 'riz'] },
  { id: 'breakfast-cereals', family: 'staples', tags: ['en:breakfast-cereals', 'en:mueslis', 'en:granolas', 'en:corn-flakes'], names: ['cereales', 'muesli', 'granola', 'copos de'] },
  { id: 'nuts', family: 'staples', tags: ['en:nuts', 'en:nuts-and-their-products', 'en:mixed-nuts', 'en:roasted-nuts', 'en:salted-nuts', 'en:peanuts', 'en:almonds'], names: ['frutos secos', 'coctel', 'cocteleo', 'cacahuete', 'almendra', 'anacardo', 'pistacho', 'nueces', 'nuts'] },
  { id: 'crisps', family: 'staples', tags: ['en:crisps', 'en:potato-crisps', 'en:chips-and-fries', 'en:appetizers'], names: ['patatas fritas', 'chips', 'crisps', 'aperitivo'] },
  { id: 'chocolate', family: 'staples', tags: ['en:chocolates', 'en:dark-chocolates', 'en:milk-chocolates', 'en:chocolate-bars'], names: ['chocolate', 'cacao'] },
  // Cosmetics
  { id: 'shampoo', family: 'cosmetic', tags: ['en:shampoos', 'en:shampoo'], names: ['champu', 'shampoo', 'shampooing'] },
  { id: 'hair-treatment', family: 'cosmetic', tags: ['en:hair-oils', 'en:hair-serums', 'en:leave-in-conditioners'], names: ['aceite capilar', 'serum capilar', 'sin aclarado', 'leave-in', 'hair oil'] },
  { id: 'conditioner', family: 'cosmetic', tags: ['en:hair-conditioners', 'en:conditioners', 'en:hair-masks'], names: ['acondicionador', 'conditioner', 'mascarilla capilar'] },
  { id: 'shower', family: 'cosmetic', tags: ['en:shower-gels', 'en:body-washes', 'en:soaps'], names: ['gel de ducha', 'gel de bano', 'shower gel', 'jabon', 'body wash', 'dermo protector', 'higiene corporal'] },
  { id: 'sunscreen', family: 'cosmetic', tags: ['en:sunscreens', 'en:sun-care', 'en:sun-protection'], names: ['protector solar', 'proteccion solar', 'sunscreen', 'spf', 'solar'] },
  { id: 'eye-care', family: 'cosmetic', tags: ['en:eye-creams', 'en:eye-contour', 'en:eye-care'], names: ['contorno de ojos', 'contorno ojos', 'eye cream', 'eye contour'] },
  { id: 'serum', family: 'cosmetic', tags: ['en:serums', 'en:face-serums', 'en:facial-serums'], names: ['serum', 'serum facial', 'suero facial', 'ampolla', 'concentrado facial'] },
  { id: 'cleanser', family: 'cosmetic', tags: ['en:facial-cleansers', 'en:cleansers', 'en:face-washes', 'en:micellar-waters', 'en:makeup-removers'], names: ['limpiador', 'limpiadora', 'agua micelar', 'desmaquillante', 'gel limpiador', 'espuma limpiadora', 'cleanser', 'micellar'] },
  { id: 'face-mask', family: 'cosmetic', tags: ['en:face-masks', 'en:facial-masks'], names: ['mascarilla facial', 'face mask'] },
  { id: 'face-cream', family: 'cosmetic', tags: ['en:face-creams', 'en:moisturizers', 'en:face-moisturizers', 'en:day-creams', 'en:night-creams'], names: ['crema facial', 'crema de noche', 'night cream', 'hidratante facial', 'face cream', 'moisturizer'] },
  { id: 'body-lotion', family: 'cosmetic', tags: ['en:body-lotions', 'en:body-milks', 'en:body-creams', 'en:moisturizing-body-lotions'], names: ['leche corporal', 'crema corporal', 'body lotion', 'body milk', 'hidratante corporal'] },
  { id: 'deodorant', family: 'cosmetic', tags: ['en:deodorants', 'en:antiperspirants'], names: ['desodorante', 'deodorant', 'antitranspirante'] },
  { id: 'toothpaste', family: 'cosmetic', tags: ['en:toothpastes', 'en:dentifrices'], names: ['pasta de dientes', 'dentifrico', 'toothpaste'] },
  { id: 'toner', family: 'cosmetic', tags: ['en:toners', 'en:face-toners', 'en:lotions-toniques'], names: ['tonico', 'toner'] },

];

// Cosmetic hints are checked BEFORE food ones: several cosmetic names contain
// a food word ("Leche limpiadora" → leche, "Agua micelar" → agua) and would
// otherwise be classified as milk/water and accept absurd alternatives.
const NAME_MATCH_ORDER: SubGroup[] = [
  ...SUBGROUPS.filter(g => g.family === 'cosmetic'),
  ...SUBGROUPS.filter(g => g.family !== 'cosmetic'),
];

/** Subgroup deduced from the product NAME only — the reliable signal. */
const subgroupByName = (name: string): SubGroup | null => {
  const n = normTxt(name || '');
  if (!n) return null;
  for (const g of NAME_MATCH_ORDER) {
    if (g.names.some(h => n.includes(h))) return g;
  }
  return null;
};


/** Subgroup deduced from community category tags — unreliable on its own. */
const subgroupByTags = (cats: string[]): SubGroup | null => {
  const tagSet = new Set(cats.map(t => t.toLowerCase()));
  for (const g of SUBGROUPS) {
    if (g.tags.some(t => tagSet.has(t))) return g;
  }
  return null;
};

// The NAME wins over the tags: OFF/OBF community tags are frequently wrong
// (real case: a "Sanex" shower gel tagged en:shampoos surfacing as an
// alternative to a shampoo). The label on the bottle is the reliable signal.
export const subgroupOf = (cats: string[], name: string): SubGroup | null =>
  subgroupByName(name) ?? subgroupByTags(cats);




const hostForCategory = (category: 'food' | 'cosmetic') =>
  category === 'cosmetic' ? 'world.openbeautyfacts.org' : 'world.openfoodfacts.org';

// Best-effort guess for the source of a candidate returned by the search API.
const sourceForCategory = (category: 'food' | 'cosmetic'): ProductData['source'] =>
  category === 'cosmetic' ? 'obf' : 'off';

// Returns the full category hierarchy from OFF/OBF, ordered most-specific → broadest.
// This lets us try the tightest match first (e.g. "cocoa-powders") and progressively
// broaden (e.g. "cocoas" → "sweet-snacks") until we find enough alternatives.
export const pickCategoryTags = (raw: Record<string, unknown>): string[] => {
  const tags = (raw as { categories_tags?: string[] })?.categories_tags;
  if (!Array.isArray(tags) || tags.length === 0) return [];
  // OFF orders from most-general to most-specific; reverse so specific is first.
  return [...tags].reverse().filter((t): t is string => typeof t === 'string' && t.length > 0);
};

interface SearchItem {
  code?: string;
  product_name?: string;
  product_name_es?: string;
  brands?: string;
  image_front_url?: string;
  nutriscore_grade?: string;
  ingredients_text?: string;
  ingredients_tags?: string[];
  labels_tags?: string[];
  ingredients_analysis_tags?: string[];
  allergens_tags?: string[];
  traces_tags?: string[];
  countries_tags?: string[];
  categories_tags?: string[];
  additives_tags?: string[];
  nova_group?: number;
  nutriments?: Record<string, number>;
}

interface CatalogItem {
  barcode: string;
  product_name: string | null;
  brand: string | null;
  category: string | null;
  category_tag: string | null;
  ingredients_text: string | null;
  image_url: string | null;
  source: string | null;
  nutriments: Record<string, unknown> | null;
}

const normalizeSource = (source: string | null): ProductData['source'] => {
  if (source === 'off' || source === 'obf' || source === 'photo' || source === 'maseya') return source;
  return 'maseya';
};

const normalizeCategory = (category: string | null): ProductData['category'] => {
  if (category === 'food' || category === 'cosmetic') return category;
  return 'unknown';
};

// Marks candidates that come from our own catalog (maseya_products), whose
// category_tag is curated. OBF community tags are not trusted on their own.
const CATALOG_MARK = '__maseyaCatalog';
const isFromCatalog = (pd: ProductData): boolean =>
  (pd.raw as Record<string, unknown>)?.[CATALOG_MARK] === true;

const toCatalogProductData = (item: CatalogItem): ProductData | null => {
  if (!item.barcode) return null;
  const raw: Record<string, unknown> = { ...item };
  if (item.category_tag) raw.categories_tags = [item.category_tag];
  raw[CATALOG_MARK] = true;
  return {
    barcode: item.barcode,
    source: normalizeSource(item.source),
    category: normalizeCategory(item.category),
    name: item.product_name || 'Producto',
    brand: item.brand || '',
    image: item.image_url || null,
    nutriscore_grade: null,
    ingredients_text: item.ingredients_text || null,
    ingredients_tags: [],
    labels_tags: [],
    ingredients_analysis_tags: [],
    allergens_tags: [],
    traces_tags: [],
    raw,
  };
};


export const toProductData = (
  item: SearchItem,
  source: ProductData['source'],
  category: 'food' | 'cosmetic',
): ProductData | null => {
  if (!item.code) return null;
  return {
    barcode: item.code,
    source,
    category,
    name: item.product_name_es || item.product_name || 'Producto',
    brand: item.brands || '',
    image: item.image_front_url || null,
    nutriscore_grade: item.nutriscore_grade || null,
    ingredients_text: item.ingredients_text || null,
    ingredients_tags: item.ingredients_tags || [],
    labels_tags: item.labels_tags || [],
    ingredients_analysis_tags: item.ingredients_analysis_tags || [],
    allergens_tags: item.allergens_tags || [],
    traces_tags: item.traces_tags || [],
    raw: item as unknown as Record<string, unknown>,
  };
};

const loadProfile = (): Record<string, unknown> | null => {
  try {
    const raw = localStorage.getItem('maseya_onboarding');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/**
 * Data floor per candidate. A product we cannot really evaluate must never be
 * recommended (real case: "No Frizz", shown without an ingredient list).
 * Cosmetics need a REAL, parseable INCI list (high confidence); food needs a
 * Nutri-Score and a usable label, or sufficient catalog nutrition to compute it.
 */
export const passesDataFloor = (
  pd: ProductData,
  flaggedList: ReturnType<typeof flagIngredients>,
): boolean => {
  if (!(pd.ingredients_text || '').trim() || flaggedList.length === 0) return false;
  const conf = evaluateDataConfidence(pd);
  if (pd.category === 'cosmetic') {
    if ((pd.ingredients_text || '').trim().length < 30) return false;
    if (conf.level !== 'high') return false;
    return flaggedList.length >= 5;
  }
  if (pd.category === 'food') {
    if (!pd.nutriscore_grade) {
      if (!isFromCatalog(pd) || conf.level !== 'high') return false;
      const raw = pd.raw as Record<string, unknown>;
      const nutriments = raw.nutriments;
      if (!nutriments || typeof nutriments !== 'object' || Array.isArray(nutriments)) return false;
      const tags = pickCategoryTags(raw);
      // Same nutrition engine as the result page: energy, saturated fat,
      // sugars and salt/sodium must allow a real score, not an ingredient fallback.
      return computeNutriScore(nutriments as Record<string, unknown>, tags, raw) !== null;
    }
    return conf.level === 'high' || conf.level === 'medium';
  }
  return false;
};

/**
 * Rejects a candidate that can never be a sensible alternative:
 * household/cleaning products, the wrong family (food vs cosmetic) and
 * anything whose own category doesn't match what we searched for.
 * Applied to EVERY route (OFF search, OBF search, local catalog).
 */
/** Names that mean "we don't actually know this product's name". */
const PLACEHOLDER_NAMES = new Set([
  'producto', 'producto sin nombre', 'producto fotografiado',
  'photographed product', 'product', 'produit', 'produit photographie',
  'sin nombre', 'unknown', 'desconocido',
]);

export const isDisallowedCandidate = (
  pd: ProductData,
  cat: 'food' | 'cosmetic',
  tagSet: Set<string>,
  currentGroup?: SubGroup | null,
  trustTags: boolean = isFromCatalog(pd),
): boolean => {
  const cats = (Array.isArray((pd.raw as { categories_tags?: unknown }).categories_tags)
    ? ((pd.raw as { categories_tags?: string[] }).categories_tags as string[])
    : []
  ).filter((t): t is string => typeof t === 'string').map(t => t.toLowerCase());
  const name = normTxt(pd.name || '');

  // 0. No usable name → out, for FOOD as well as cosmetics. A nameless row
  //    cannot prove its subgroup by name (this is exactly how the nameless
  //    Sanex shower gel tagged en:shampoos surfaced as a shampoo alternative),
  //    and we would show the user a card with no product to buy.
  if (PLACEHOLDER_NAMES.has(name) || name.length < 3) return true;

  // 1. Household / cleaning products are never an alternative.
  if (cats.some(t => HOUSEHOLD_TAG_HINTS.some(h => t.includes(h)))) return true;
  if (HOUSEHOLD_NAME_HINTS.some(h => name.includes(h))) return true;

  // 2. Family mismatch (food vs cosmetic).
  if (cat === 'cosmetic' && cats.some(isFoodCategoryTag)) return true;
  if (cat === 'food' && cats.some(t => COSMETIC_TAG_HINTS.some(h => t.includes(h)))) return true;

  // 3. Strict category: the candidate must declare a category and it must be
  //    one of the tags we searched. No category → out (never guess for candidates).
  if (cats.length === 0) return true;
  if (!cats.some(t => tagSet.has(t))) return true;

  // 4. Name conflict: if the candidate's own name maps to a different specific
  //    category (real case: "Protector solar" offered as shampoo alternative).
  const guessed = guessCategoryTagsFromName(pd.name || '', cat);
  if (guessed.length > 0 && !guessed.some(t => tagSet.has(t))) return true;

  // 5. Semantic incompatibility: sharing a parent category is not enough
  //    (mayonesa vs kétchup, tostadas vs pasta). The candidate must prove its
  //    subgroup BY NAME; community tags alone are not accepted, because that
  //    is exactly how a Sanex shower gel tagged en:shampoos kept surfacing as
  //    an alternative to shampoos.
  if (currentGroup) {
    const byName = subgroupByName(pd.name || '');
    if (byName) {
      // Name points clearly to ANOTHER subgroup → out (food and cosmetics).
      if (byName.id !== currentGroup.id) return true;
    } else {
      // No name evidence. Food may prove its subgroup by tag. Cosmetics only
      // when the tag comes from our own curated catalog: OBF tags Sanex
      // shower gels as en:shampoos (+ en:shampoos-shower-gels, never
      // en:shower-gels, so a "conflicting subgroups" check cannot catch it).
      if (currentGroup.family === 'cosmetic' && !trustTags) return true;
      const byTags = subgroupByTags(cats);
      if (!byTags || byTags.id !== currentGroup.id) return true;
    }
  } else {
    // 6. Reverse guard: the scanned product has no known subgroup, but the
    //    candidate clearly belongs to one that the scanned product does not
    //    share (candidate "tostadas" for an unclassified savoury dish).
    const byName = subgroupByName(pd.name || '');
    const currentByTags = subgroupByTags([...tagSet]);
    if (byName && currentByTags && byName.id !== currentByTags.id) return true;
  }


  return false;
};

export const Alternatives = ({ current, currentScore, profile: profileProp, consent: consentProp }: Props) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<Candidate[] | null>(null);
  const [searchIncomplete, setSearchIncomplete] = useState(false);

  // Eligible when the product has any category (food/cosmetic) AND its raw
  // payload includes a categories_tags array — regardless of the source
  // (off/obf/maseya/photo). The search host is chosen by category, not source.
  const eligible = current.category === 'food' || current.category === 'cosmetic';

  // Cross-validate: if the product is cosmetic but a raw tag is clearly food
  // (community mislabel — real case: OBF facial cleanser tagged en:milks),
  // drop those food tags and rely on the name-based guess for that ambiguity.
  const rawCategoryTags = eligible
    ? pickCategoryTags(current.raw).filter(
        (t) =>
          !isBroadCategoryTag(t) &&
          !(current.category === 'cosmetic' && isFoodCategoryTag(t))
      )
    : [];
  const guessedCategoryTags = eligible
    ? guessCategoryTagsFromName(current.name, current.category as 'food' | 'cosmetic')
    : [];
  const hasAnyTag = rawCategoryTags.length > 0 || guessedCategoryTags.length > 0;
  // No specific tag at all → we cannot even search (distinct from "searched, nothing better").
  const noCategory = ![...rawCategoryTags, ...guessedCategoryTags].some(t => !isBroadCategoryTag(t));
  // Stable dep keys so the effect doesn't re-run on every render.
  const rawTagsKey = rawCategoryTags.join('|');
  const guessedTagsKey = guessedCategoryTags.join('|');

  useEffect(() => {
    setSearchIncomplete(false);
    if (!eligible) {
      setItems(null);
      return;
    }

    const cacheKey = `${CACHE_PREFIX}${current.barcode}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as Candidate[];
        setItems(parsed);
        return;
      }
    } catch {}

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    let cancelled = false;
    setLoading(true);

    (async () => {
      try {
        const cat = current.category as 'food' | 'cosmetic';
        const host = hostForCategory(cat);
        const candidateSource = sourceForCategory(cat);
        const fields = [
          'code', 'product_name', 'product_name_es', 'brands', 'image_front_url',
          'nutriscore_grade', 'ingredients_text', 'ingredients_tags',
          'labels_tags', 'ingredients_analysis_tags', 'allergens_tags', 'traces_tags',
          'countries_tags', 'categories_tags', 'additives_tags', 'nova_group',
          'nutriments',
        ].join(',');

        // Strict Spain filter — we intentionally do NOT fall back to a
        // no-country query, otherwise we surface products not sold in Spain
        // (previous bug: French/Moroccan waters appearing as alternatives).
        const buildUrl = (tag: string, pageSize = 24, sort = 'unique_scans_n') =>
          `https://${host}/api/v2/search` +
          `?categories_tags=${encodeURIComponent(tag)}` +
          `&countries_tags=${encodeURIComponent(COUNTRY_TAG)}` +
          `&sort_by=${sort}&page_size=${pageSize}&fields=${fields}`;


        const tagCandidates: string[] = [];
        const seenTags = new Set<string>();
        const pushTag = (t: string | null | undefined) => {
          if (!t || seenTags.has(t)) return;
          if (isBroadCategoryTag(t)) return;
          seenTags.add(t);
          tagCandidates.push(t);
        };
        for (const t of rawCategoryTags) pushTag(t);
        for (const t of guessedCategoryTags) pushTag(t);

        // Triple guardrail (a): if no specific tag survives the blocklist, we
        // have no way to find similar products. Bail out — better nothing
        // than surfacing a toothpaste as an alternative to intimate wash.
        if (tagCandidates.length === 0) {
          if (!cancelled) setItems([]);
          return;
        }

        let externalSearchFailed = false;
        const fetchTag = async (
          tag: string,
          pageSize = 24,
          sort = 'unique_scans_n',
        ): Promise<SearchItem[]> => {
          // Do not keep requesting a rate-limited or unreachable public service.
          if (externalSearchFailed) return [];
          try {
            const res = await fetch(buildUrl(tag, pageSize, sort), { signal: controller.signal });
            if (!res.ok) throw new Error(`Search HTTP ${res.status}`);
            const json = (await res.json()) as { products?: SearchItem[] };
            if (!Array.isArray(json.products)) throw new Error('Invalid search response');
            // Strict client-side safety net: candidate MUST declare
            // countries_tags AND include en:spain. Previously we accepted
            // products without countries_tags, which let non-Spanish items
            // through (e.g. Argentine "La Serenísima").
            return (json.products || []).filter(
              p => Array.isArray(p.countries_tags) && p.countries_tags.includes(COUNTRY_TAG)
            );
          } catch {
            externalSearchFailed = true;
            return [];
          }
        };

        let products: SearchItem[] = [];
        let usedTag: string | null = null;
        for (const tag of tagCandidates) {
          const found = await fetchTag(tag);
          if (found.length > 0) { products = found; usedTag = tag; break; }
        }



        const consent = consentProp ?? hasHealthDataConsent();
        const profile = consent ? (profileProp ?? loadProfile()) : null;
        const tagSet = new Set(tagCandidates);
        const currentGroup = subgroupOf(
          (Array.isArray((current.raw as { categories_tags?: unknown }).categories_tags)
            ? ((current.raw as { categories_tags?: string[] }).categories_tags as string[])
            : []).map(t => String(t).toLowerCase()),
          current.name,
        );

        const scoreOf = (pd: ProductData, fl: ReturnType<typeof flagIngredients>) => {
          const general = calculateScore(pd, fl);
          const shown = consent && profile
            ? calculatePersonalScore(pd, fl, profile, general)
            : general;
          return { general, shown };
        };

        // Diagnostics: how many candidates each stage removes. Logged once per
        // product so we can tell "no good alternative exists" apart from
        // "a filter is eating legitimate candidates".
        const stats = {
          raw: 0, dupe: 0, incompatible: 0, dataFloor: 0,
          scored: 0, revalidation: 0, notMeaningful: 0, shown: 0, widened: false,
        };

        const scored: Candidate[] = [];
        const seenCodes = new Set<string>([current.barcode]);
        const addCandidate = (pd: ProductData | null) => {
          if (!pd) return;
          stats.raw += 1;
          if (!pd.barcode || seenCodes.has(pd.barcode)) { stats.dupe += 1; return; }
          if (isDisallowedCandidate(pd, cat, tagSet, currentGroup)) { stats.incompatible += 1; return; }
          // Data floor per candidate: food needs a grade or usable catalog nutrition, cosmetic needs
          // a real parseable INCI list. Prevents empty "shell" entries from
          // scoring 100 and drowning real products.
          const candidateFlagged = flagIngredients(pd);
          if (!passesDataFloor(pd, candidateFlagged)) { stats.dataFloor += 1; return; }
          seenCodes.add(pd.barcode);
          const { general, shown } = scoreOf(pd, candidateFlagged);
          stats.scored += 1;
          scored.push({ data: pd, score: shown, general, label: scoreLabel(shown), flagged: candidateFlagged });
        };


        for (const raw of products) {
          addCandidate(toProductData(raw, candidateSource, cat));
        }

        // Own catalog is queried for EVERY candidate tag, not only the one the
        // public source accepted: for cosmetics it is richer than OBF-Spain and
        // for some tags (en:face-serums) it is the only source. A 0 from
        // OFF/OBF must never discard a tag before we look at home.
        const { data: catalogRows, error: catalogError } = await supabase
          .from('maseya_products')
          .select('barcode, product_name, brand, category, category_tag, ingredients_text, image_url, source, nutriments')
          .eq('category', cat)
          .in('category_tag', tagCandidates)
          .neq('barcode', current.barcode)
          .not('barcode', 'like', 'photo\\_%')
          .not('ingredients_text', 'is', null)
          .order('scan_count', { ascending: false })
          .limit(80);

        if (catalogError) {
          console.warn('[alternatives] local catalog fallback failed', catalogError.message);
        } else {
          for (const row of (catalogRows || []) as CatalogItem[]) {
            // Strict category match: the candidate's own category_tag must be
            // one of the tags we're searching for. Never guess by name for
            // candidates — that's how a cleanser ended up as a toner alt.
            if (!row.category_tag || !tagSet.has(row.category_tag)) continue;
            if (!usedTag) usedTag = `catalog:${row.category_tag}`;
            addCandidate(toCatalogProductData(row));
          }
        }

        // Meaningful-improvement rule: clearly better AND good on its own.
        const meaningful = (c: Candidate) =>
          isMeaningfulAlternative(c.score, c.general, currentScore);

        // Second, wider sweep inside the SAME subgroup before giving up: the
        // first pass only reads the 24 most-scanned products of the tightest
        // tag, which often contains no product good enough to recommend.
        if (scored.filter(meaningful).length < 2) {
          stats.widened = true;
          for (const tag of tagCandidates) {
            const wider = await fetchTag(tag, 100, 'popularity_key');
            for (const raw of wider) addCandidate(toProductData(raw, candidateSource, cat));
            if (scored.filter(meaningful).length >= 4) break;
          }
        }

        const eligible = scored.filter(meaningful).sort((a, b) => b.score - a.score);
        stats.notMeaningful = scored.length - eligible.length;

        // Score parity with the product page: the search payload can still be
        // partial, so refetch the FULL record for the finalists and rescore
        // exactly like ResultPage does (real case: a jam shown at 95 on the
        // card and 65 once opened, because additives were missing).
        const finalists = eligible.slice(0, 8);
        await Promise.all(finalists.map(async (c) => {
          if (c.data.source !== 'off' && c.data.source !== 'obf') return;
          try {
            const res = await fetch(
              `https://${host}/api/v2/product/${encodeURIComponent(c.data.barcode)}.json`,
              { signal: controller.signal },
            );
            if (!res.ok) return;
            const json = (await res.json()) as { product?: SearchItem };
            if (!json.product) return;
            const fromCatalog = isFromCatalog(c.data);
            const full = toProductData({ ...json.product, code: c.data.barcode }, c.data.source, cat);
            if (!full) return;
            if (fromCatalog) full.raw[CATALOG_MARK] = true;
            const fl = flagIngredients(full);
            // Re-validate with the FULL record: the search payload can hide the
            // real category/name (this is how a shower gel slipped through as a
            // shampoo alternative) and the real ingredient list.
            if (isDisallowedCandidate(full, cat, tagSet, currentGroup, fromCatalog)) { c.score = -1; c.general = -1; return; }
            if (!passesDataFloor(full, fl)) { c.score = -1; c.general = -1; return; }
            const rescored = scoreOf(full, fl);
            c.data = full;
            c.flagged = fl;
            c.score = rescored.shown;
            c.general = rescored.general;
            c.label = scoreLabel(c.score);
          } catch {
            /* keep the search-based score */
          }
        }));

        stats.revalidation = finalists.filter(c => c.general < 0).length;

        const top = finalists
          .filter(c => c.general >= 0 && meaningful(c))
          .sort((a, b) => b.score - a.score)
          .slice(0, MAX_SHOWN);
        stats.shown = top.length;
        console.debug(
          `[alternatives] ${current.barcode} "${current.name}" base=${currentScore} bar=${qualityBarFor(currentScore)}` +
            ` tags=${tagCandidates.join('+')} used=${usedTag ?? 'none'} firstPass=${products.length}`,
          JSON.stringify(stats),
        );




        if (cancelled) return;
        const incomplete = externalSearchFailed || !!catalogError;
        setSearchIncomplete(incomplete);
        // A partial search must not become a cached assertion of absence.
        if (!incomplete) {
          try { sessionStorage.setItem(cacheKey, JSON.stringify(top)); } catch {}
        }
        // Only report a real, rendered list. An empty result renders nothing,
        // so firing `alternatives_shown` with count 0 was pure noise.
        if (top.length > 0) track('alternatives_shown', { count: top.length });
        setItems(top);
      } catch (e) {
        if (!cancelled) {
          console.warn('[alternatives] fetch failed', e);
          setSearchIncomplete(true);
          setItems([]);
        }
      } finally {
        clearTimeout(timeout);
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.barcode, current.source, current.category, current.name, rawTagsKey, guessedTagsKey, currentScore, eligible, consentProp]);

  if (!eligible) return null;


  if (loading) {
    return (
      <div>
        <h3 className="font-display font-semibold mb-3">Alternativas mejores</h3>
        <div className="rounded-2xl border border-border bg-card p-5 flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Buscando opciones…</span>
        </div>
      </div>
    );
  }

  const consent = consentProp ?? hasHealthDataConsent();
  const title = consent ? '💡 Alternativas mejores para ti' : '💡 Alternativas mejores';

  // items === null → not resolved / fetch failed: say nothing rather than lie.
  if (!items) return null;

  if (items.length === 0) {
    const msg = searchIncomplete
      ? 'No hemos podido completar la búsqueda de alternativas. No significa que no existan opciones mejores.'
      : noCategory
      ? 'No hemos podido identificar el tipo de producto, así que no podemos buscar alternativas.'
      : 'Hemos buscado y no hay ninguna alternativa que mejore claramente a este producto.';
    return (
      <div>
        <h3 className="font-display font-semibold mb-3">{title}</h3>
        <div className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
          {msg}
        </div>
      </div>
    );
  }

  return (
    <div>
      <h3 className="font-display font-semibold mb-3">{title}</h3>
      {searchIncomplete && (
        <p className="mb-3 text-sm text-muted-foreground">
          No hemos podido completar la búsqueda externa; estas son las opciones que hemos podido comprobar.
        </p>
      )}
      <div className="space-y-2">
        {items.map(({ data, score, label, flagged }) => {
          // Top 3 ingredients to show as chips: prioritise problematic ones
          // (avoid/caution) so the user sees at-a-glance what's inside; if
          // everything is safe, show the first three safe INCI names instead.
          const chipIngredients = flagged.slice(0, 3);
          return (
            <button
              key={data.barcode}
              onClick={() => navigate(`/result/${data.barcode}`, { state: { skipHistory: true } })}
              className="w-full flex items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left hover:bg-muted/40 transition-colors"
            >
              {data.image ? (
                <img
                  src={data.image}
                  alt={data.name}
                  className="w-14 h-14 rounded-xl object-cover bg-muted shrink-0"
                  loading="lazy"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/10 flex items-center justify-center shrink-0">
                  <span className="font-display font-bold text-primary text-lg">
                    {(data.name || '?').charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm leading-tight truncate">{data.name}</p>
                {data.brand && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{data.brand}</p>
                )}
                {chipIngredients.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {chipIngredients.map((ing, i) => {
                      const bg =
                        ing.level === 'avoid' ? 'hsl(var(--destructive) / 0.12)' :
                        ing.level === 'caution' ? 'hsl(45 93% 47% / 0.15)' :
                        'hsl(var(--muted))';
                      const color =
                        ing.level === 'avoid' ? 'hsl(var(--destructive))' :
                        ing.level === 'caution' ? 'hsl(35 80% 35%)' :
                        'hsl(var(--muted-foreground))';
                      return (
                        <span
                          key={i}
                          className="text-[10px] px-1.5 py-0.5 rounded-md font-medium truncate max-w-[110px]"
                          style={{ backgroundColor: bg, color }}
                        >
                          {ing.name}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
              <div
                className="w-12 h-12 rounded-full flex flex-col items-center justify-center shrink-0"
                style={{ backgroundColor: label.bg, color: label.color }}
                aria-label={`Puntuación ${score} sobre 100`}
              >
                <span className="text-sm font-bold leading-none">{score}</span>
                <span className="text-[8px] uppercase tracking-wider opacity-90 mt-0.5">/100</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
