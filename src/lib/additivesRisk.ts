// CLASIFICACIÓN PROPIA DE MASEYA. Este fichero se mantiene A MANO.
// NO regenerar desde la taxonomía de Open Food Facts: se perdería este trabajo.
//
// Hasta el 29/12/2026 esta tabla era una copia del campo
// `efsa_evaluation_overexposure_risk` de Open Food Facts y la app lo mostraba
// como «riesgo según EFSA». Esa etiqueta no la publica la EFSA: es una lectura
// de los colaboradores de Open Food Facts (incidencias #4272, #4273 y #15326
// de su repositorio; la última dice que sus datos son de 2019 aprox.).
//
// Desde el 29/12/2026 (decisión de Asmae) cada aditivo entra por uno de tres
// niveles de justificación, y lleva escrita su base y su fuente:
//   Nivel 1 — base legal (alérgeno de declaración obligatoria).
//   Nivel 2 — advertencia obligatoria en la etiqueta, o clasificación IARC.
//   Nivel 3 — superación de la IDA documentada por la EFSA.
// `risk` decide el color y los puntos (high = rojo, moderate = naranja); el
// nivel dice de dónde viene. Un aditivo que no está aquí no penaliza.
//
// Pendiente: E321 (BHT) no está en la tabla; sigue en las listas de
// scoring.ts sin fuente verificada. E104 (amarillo de quinoleína) figura en el
// mismo anexo V que los cinco colorantes y no está incluido.

export type AdditiveRiskLevel = 'high' | 'moderate';
export type AdditiveTier = 1 | 2 | 3;

export interface AdditiveRiskEntry {
  risk: AdditiveRiskLevel;
  name?: string;
  /** Nivel de justificación (ver cabecera). */
  tier: AdditiveTier;
  /** Base, en pocas palabras, tal como se muestra al usuario. */
  basis: string;
  /** Qué dice la fuente. No dice más que la fuente. */
  source: string;
  /** Enlace a la fuente. */
  url: string;
  /** Solo cuando la fuente es un dictamen de la EFSA (nivel 3). */
  efsa_url?: string;
}

type Basis = Omit<AdditiveRiskEntry, 'name'>;

const IARC_NOTE =
  'La IARC identifica peligros, no riesgos: dice si la literatura relaciona algo con el cáncer, no cuánta exposición hace falta. Estar en el mismo grupo no implica igual peligrosidad.';

// --- Nivel 1 -----------------------------------------------------------------
const SULPHITES: Basis = {
  risk: 'moderate', tier: 1,
  basis: 'Alérgeno de declaración obligatoria',
  source: 'Reglamento (UE) n.º 1169/2011, anexo II: el dióxido de azufre y los sulfitos en concentraciones superiores a 10 mg/kg o 10 mg/litro, expresadas como SO₂ total, figuran entre las sustancias que causan alergias o intolerancias y deben destacarse en la lista de ingredientes. No es una clasificación de toxicidad para la población general.',
  url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj',
};

// --- Nivel 2 -----------------------------------------------------------------
const WARNING_COLOURS: Basis = {
  risk: 'moderate', tier: 2,
  basis: 'Advertencia obligatoria en la etiqueta',
  source: 'Reglamento (CE) n.º 1333/2008, anexo V: los alimentos que contienen este colorante deben llevar la mención «[nombre o número E del colorante]: puede tener efectos negativos sobre la actividad y la atención de los niños».',
  url: 'https://eur-lex.europa.eu/eli/reg/2008/1333/oj',
};
const NITRITES: Basis = {
  risk: 'high', tier: 2,
  basis: 'IARC, Grupo 2A',
  source: 'IARC, Monografías, volumen 94 (2010): «nitrato o nitrito ingeridos en condiciones que dan lugar a nitrosación endógena», Grupo 2A (probablemente carcinógeno para los humanos). ' + IARC_NOTE,
  url: 'https://publications.iarc.who.int/112',
};
const BHA: Basis = {
  risk: 'moderate', tier: 2,
  basis: 'IARC, Grupo 2B',
  source: 'IARC, Monografías, volumen 40 (1986): Grupo 2B (posiblemente carcinógeno para los humanos), por tumores del preestómago en roedores. Un grupo de trabajo posterior de la IARC (Publicación Técnica n.º 39, 2003) resumió que el BHA solo indujo tumores en el preestómago de tres especies de roedores y que no se vieron lesiones en una especie sin preestómago. La clasificación no se ha retirado. ' + IARC_NOTE,
  url: 'https://publications.iarc.who.int/58',
};
const ASPARTAME: Basis = {
  risk: 'moderate', tier: 2,
  basis: 'IARC, Grupo 2B',
  source: 'IARC, Monografías, volumen 134 (julio de 2023): Grupo 2B (posiblemente carcinógeno para los humanos), por evidencia limitada. El comité JECFA (OMS/FAO) revisó los mismos datos y mantuvo la ingesta diaria admisible en 40 mg por kg de peso. ' + IARC_NOTE,
  url: 'https://www.who.int/news/item/14-07-2023-aspartame-hazard-and-risk-assessment-results-released',
};

// --- Nivel 3 -----------------------------------------------------------------
const efsa = (risk: AdditiveRiskLevel, source: string, url: string): Basis => ({
  risk, tier: 3, basis: 'Superación de la IDA documentada por la EFSA', source, url, efsa_url: url,
});
const GLUTAMATES = efsa('high',
  'EFSA (2017), reevaluación del ácido glutámico y los glutamatos (E 620–625): IDA de grupo de 30 mg por kg de peso al día. La exposición estimada puede superarla en quienes más consumen, a cualquier edad, y en niños pequeños y niños con consumo medio; en algunos grupos supera también dosis asociadas a efectos adversos en humanos.',
  'https://efsa.onlinelibrary.wiley.com/doi/10.2903/j.efsa.2017.4910');
const PHOSPHATES = efsa('high',
  'EFSA (2019), reevaluación de los fosfatos (E 338–341, E 343, E 450–452): IDA de grupo de 40 mg de fósforo por kg de peso al día, contando todas las fuentes de la dieta. La exposición estimada puede superarla en lactantes, niños pequeños y niños con consumo medio, y en adolescentes con consumo alto.',
  'https://efsa.onlinelibrary.wiley.com/doi/10.2903/j.efsa.2019.5674');
const BENZOATES = efsa('moderate',
  'EFSA (2016), reevaluación del ácido benzoico y los benzoatos (E 210–213): IDA de grupo de 5 mg por kg de peso al día. La exposición estimada la supera sobre todo en niños pequeños y niños.',
  'https://efsa.onlinelibrary.wiley.com/doi/10.2903/j.efsa.2016.4433');
const CARRAGEENAN = efsa('moderate',
  'EFSA (2018), reevaluación del carragenano (E 407) y del alga Eucheuma transformada (E 407a): IDA de 75 mg por kg de peso al día, mantenida solo de forma temporal a la espera de datos. La exposición estimada la supera en varios grupos de población.',
  'https://efsa.onlinelibrary.wiley.com/doi/10.2903/j.efsa.2018.5238');

export const ADDITIVES_RISK: Record<string, AdditiveRiskEntry> = {
  // Nivel 1 — sulfitos
  "en:e220": { ...SULPHITES, name: "E220 - Dióxido de azufre" },
  "en:e221": { ...SULPHITES, name: "E221 - Sulfito sódico" },
  "en:e222": { ...SULPHITES, name: "E222 - Sulfito ácido de sodio" },
  "en:e223": { ...SULPHITES, name: "E223 - Metabisulfito sódico" },
  "en:e224": { ...SULPHITES, name: "E224 - Metabisulfito potásico" },
  "en:e226": { ...SULPHITES, name: "E226 - Sulfito cálcico" },
  "en:e227": { ...SULPHITES, name: "E227 - Sulfito ácido de calcio" },
  "en:e228": { ...SULPHITES, name: "E228 - Sulfito ácido de potasio" },
  // Nivel 2 — colorantes con advertencia obligatoria (los cinco al mismo nivel)
  "en:e102": { ...WARNING_COLOURS, name: "E102 - Tartrazina" },
  "en:e110": { ...WARNING_COLOURS, name: "E110 - Amarillo anaranjado S" },
  "en:e122": { ...WARNING_COLOURS, name: "E122 - Azorrubina" },
  "en:e124": { ...WARNING_COLOURS, name: "E124 - Ponceau 4R" },
  "en:e129": { ...WARNING_COLOURS, name: "E129 - Rojo allura AC" },
  // Nivel 2 — nitritos y nitratos
  "en:e249": { ...NITRITES, name: "E249 - Nitrito potásico" },
  "en:e250": { ...NITRITES, name: "E250 - Nitrito sódico" },
  "en:e251": { ...NITRITES, name: "E251 - Nitrato sódico" },
  "en:e252": { ...NITRITES, name: "E252 - Nitrato potásico" },
  // Nivel 2 — IARC 2B (mismo criterio para los dos)
  "en:e320": { ...BHA, name: "E320 - Butilhidroxianisol (BHA)" },
  "en:e951": { ...ASPARTAME, name: "E951 - Aspartamo" },
  // Nivel 3 — glutamatos
  "en:e620": { ...GLUTAMATES, name: "E620 - Ácido glutámico" },
  "en:e621": { ...GLUTAMATES, name: "E621 - Glutamato monosódico" },
  "en:e622": { ...GLUTAMATES, name: "E622 - Glutamato monopotásico" },
  "en:e623": { ...GLUTAMATES, name: "E623 - Diglutamato cálcico" },
  "en:e624": { ...GLUTAMATES, name: "E624 - Glutamato monoamónico" },
  "en:e625": { ...GLUTAMATES, name: "E625 - Diglutamato magnésico" },
  // Nivel 3 — fosfatos
  "en:e338": { ...PHOSPHATES, name: "E338 - Ácido fosfórico" },
  "en:e339": { ...PHOSPHATES, name: "E339 - Fosfatos de sodio" },
  "en:e340": { ...PHOSPHATES, name: "E340 - Fosfatos de potasio" },
  "en:e341": { ...PHOSPHATES, name: "E341 - Fosfatos de calcio" },
  "en:e343": { ...PHOSPHATES, name: "E343 - Fosfatos de magnesio" },
  "en:e450": { ...PHOSPHATES, name: "E450 - Difosfatos" },
  "en:e451": { ...PHOSPHATES, name: "E451 - Tripolifosfatos" },
  "en:e452": { ...PHOSPHATES, name: "E452 - Polifosfatos" },
  // Nivel 3 — benzoatos
  "en:e210": { ...BENZOATES, name: "E210 - Ácido benzoico" },
  "en:e211": { ...BENZOATES, name: "E211 - Benzoato sódico" },
  "en:e212": { ...BENZOATES, name: "E212 - Benzoato potásico" },
  "en:e213": { ...BENZOATES, name: "E213 - Benzoato cálcico" },
  // Nivel 3 — carragenano
  "en:e407": { ...CARRAGEENAN, name: "E407 - Carragenatos" },
  "en:e407a": { ...CARRAGEENAN, name: "E407a - Alga eucheuma transformada" },
};

// --- Name synonyms (es/en/fr) -> E-code tag ---------------------------------
// Many Spanish labels list additives by name ("conservantes: sorbato potásico")
// instead of E-codes. This map only covers additives present in
// ADDITIVES_RISK above; unknown codes are ignored at lookup time.
// No synonyms were added on 29/12/2026 (that would widen detection).
export const ADDITIVE_NAME_SYNONYMS: Record<string, string> = {
  // E210 / E211 / E212 / E213
  'acido benzoico': 'en:e210', 'benzoic acid': 'en:e210', 'acide benzoique': 'en:e210',
  'benzoato sodico': 'en:e211', 'benzoato de sodio': 'en:e211',
  'sodium benzoate': 'en:e211', 'benzoate de sodium': 'en:e211',
  'benzoato potasico': 'en:e212', 'potassium benzoate': 'en:e212',
  'benzoato calcico': 'en:e213', 'calcium benzoate': 'en:e213',
  // E220-E228 sulfites
  'dioxido de azufre': 'en:e220', 'sulfur dioxide': 'en:e220', 'sulphur dioxide': 'en:e220',
  'dioxyde de soufre': 'en:e220', 'anhidrido sulfuroso': 'en:e220',
  'sulfito sodico': 'en:e221', 'sulfito de sodio': 'en:e221', 'sodium sulphite': 'en:e221', 'sodium sulfite': 'en:e221',
  'metabisulfito sodico': 'en:e223', 'metabisulfito de sodio': 'en:e223',
  'sodium metabisulphite': 'en:e223', 'sodium metabisulfite': 'en:e223', 'metabisulfite de sodium': 'en:e223',
  'metabisulfito potasico': 'en:e224', 'metabisulfito de potasio': 'en:e224',
  'potassium metabisulphite': 'en:e224', 'potassium metabisulfite': 'en:e224',
  'sulfito calcico': 'en:e226', 'calcium sulphite': 'en:e226',
  // E250-E252 nitrites / nitrates
  'nitrito sodico': 'en:e250', 'nitrito de sodio': 'en:e250', 'sodium nitrite': 'en:e250', 'nitrite de sodium': 'en:e250',
  'nitrato sodico': 'en:e251', 'nitrato de sodio': 'en:e251', 'sodium nitrate': 'en:e251', 'nitrate de sodium': 'en:e251',
  'nitrato potasico': 'en:e252', 'nitrato de potasio': 'en:e252', 'potassium nitrate': 'en:e252', 'nitrate de potassium': 'en:e252',
  // E338-E343 phosphates
  'acido fosforico': 'en:e338', 'phosphoric acid': 'en:e338', 'acide phosphorique': 'en:e338',
  'fosfato sodico': 'en:e339', 'fosfatos de sodio': 'en:e339', 'sodium phosphate': 'en:e339', 'sodium phosphates': 'en:e339',
  'fosfato potasico': 'en:e340', 'fosfatos de potasio': 'en:e340', 'potassium phosphate': 'en:e340',
  'fosfato calcico': 'en:e341', 'fosfatos de calcio': 'en:e341', 'calcium phosphate': 'en:e341',
  'difosfatos': 'en:e450', 'diphosphates': 'en:e450',
  'trifosfatos': 'en:e451', 'tripolifosfatos': 'en:e451', 'triphosphates': 'en:e451',
  'polifosfatos': 'en:e452', 'polyphosphates': 'en:e452',
  // E621 glutamates
  'glutamato monosodico': 'en:e621', 'glutamato de sodio': 'en:e621',
  'monosodium glutamate': 'en:e621', 'glutamate monosodique': 'en:e621', 'msg': 'en:e621',
  // E407 carrageenan
  'carragenanos': 'en:e407', 'carragenatos': 'en:e407', 'carrageenan': 'en:e407', 'carraghenanes': 'en:e407',
};
