// Výběr kapitol a programů, které tvoří ověřený vzorek MVP (viz zadání, oddíly 7 a 8).
export const SAMPLE_CHAPTERS = [
  315, 317, 321, 322, 327, 328, 329, 333, 334, 335, 336, 343, 344, 345, 346, 349, 353, 355, 358, 359, 362, 364,
  374, 375, 377, 378, 381,
] as const

export const SAMPLE_PROGRAMMES = [
  { chapter: 334, code: 'Z3409', name: 'Podpora festivalů profesionálního umění', page: 58 },
  { chapter: 334, code: 'Z3408', name: 'Kulturní aktivity', page: 58 },
  { chapter: 334, code: 'Z3407', name: 'Podpora profesionálních divadel, orchestrů a pěveckých sborů', page: 58 },
  { chapter: 334, code: 'Z3410', name: 'Veřejné informační služby knihoven', page: 59 },
  { chapter: 315, code: 'Z1506', name: 'Podpora projektů nestátních neziskových organizací', page: 54 },
  { chapter: 315, code: 'Z1509', name: 'Příspěvek zoologickým zahradám', page: 54 },
] as const

export const SAMPLE_ORG_UNITS = [
  { chapter: 327, id: 'org-desu', match: 'Dopravní a energetický stavební', name: 'Dopravní a energetický stavební úřad', page: 44 },
] as const

export const SZU_PDF_URL = 'https://mf.gov.cz/assets/attachments/2026-04-30_G-Tabulkova-cast.pdf'
export const SZU_DOCUMENT = 'Tabulková část k návrhu státního závěrečného účtu České republiky za rok 2025 (MF ČR, 30. 4. 2026)'
export const SZU_LANDING =
  'https://mf.gov.cz/cs/rozpoctova-politika/statni-rozpocet/plneni-statniho-rozpoctu/2025/vladni-navrh-statniho-zaverecneho-uctu-ceske-repub-63848'
