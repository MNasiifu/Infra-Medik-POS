/**
 * dosageForms
 *
 * Single source of truth for how the `DosageForm` union is presented in the UI.
 * Grouping keeps the 29-option filter dropdown scannable, and the colour map is
 * shared by every chip that renders a dosage form.
 */
import type { DosageForm } from '@/types/database.types'

export const DOSAGE_COLORS: Record<DosageForm, string> = {
  // --- Oral / Internal ---
  tablet:                          '#1565C0', // deep blue
  capsule:                         '#6A1B9A', // deep purple
  syrup:                           '#00838F', // teal
  suspension:                      '#0277BD', // light blue
  powder:                          '#4E342E', // brown
  inhaler:                         '#283593', // indigo
  'herbal tea':                    '#558B2F', // olive green

  // --- Injectable / Clinical ---
  injection:                       '#C62828', // red
  patch:                           '#4527A0', // violet
  suppository:                     '#37474F', // blue grey
  drops:                           '#F57F17', // amber

  // --- Topical / Skin ---
  cream:                           '#2E7D32', // green
  ointment:                        '#33691E', // light green
  gel:                             '#00695C', // dark teal
  'lip balm':                      '#AD1457', // pink
  'topical oil':                   '#E65100', // deep orange
  'body butter':                   '#6D4C41', // warm brown
  'topical liquid':                '#0288D1', // light blue
  'topical cream':                 '#00897B', // teal green
  'topical balm':                  '#BF360C', // deep red-orange
  'liquid topical facial toner':   '#7B1FA2', // purple
  'liquid exfoliating mask':       '#C2185B', // deep pink

  // --- Dental / Oral Care ---
  'dental foam':                   '#00796B', // teal

  // --- Cleansing / Hair ---
  'soap bar':                      '#1976D2', // blue
  shampoo:                         '#0097A7', // cyan

  // --- Beauty / Cosmetics ---
  'make-up brush':                 '#880E4F', // dark pink
  'make-up sponge':                '#E91E63', // pink

  // --- Specialty ---
  'pre-lubricated latex condom':   '#455A64', // steel grey

  // --- Fallback ---
  other:                           '#546E7A', // blue grey
}

/** Fallback colour for a dosage form added to the DB before it lands here. */
export const DEFAULT_DOSAGE_COLOR = '#546E7A'

export function dosageColor(form: DosageForm | null | undefined): string {
  return (form && DOSAGE_COLORS[form]) || DEFAULT_DOSAGE_COLOR
}

/** Title-cases a dosage form for display, preserving already-capitalised values. */
export function dosageLabel(form: DosageForm | null | undefined): string {
  if (!form) return '—'
  return form.charAt(0).toUpperCase() + form.slice(1)
}

export interface DosageFormGroup {
  label: string
  forms: readonly DosageForm[]
}

/**
 * Every member of the `DosageForm` union, grouped for the filter dropdown.
 * `as const` preserves the literal types so the exhaustiveness check at the
 * bottom of this file can prove no dosage form was left out.
 */
export const DOSAGE_FORM_GROUPS = [
  {
    label: 'Oral / Internal',
    forms: ['tablet', 'capsule', 'syrup', 'suspension', 'powder', 'inhaler', 'herbal tea'],
  },
  {
    label: 'Injectable / Clinical',
    forms: ['injection', 'patch', 'suppository', 'drops'],
  },
  {
    label: 'Topical / Skin',
    forms: [
      'cream', 'ointment', 'gel', 'lip balm', 'topical oil', 'body butter',
      'topical liquid', 'topical cream', 'topical balm',
      'liquid topical facial toner', 'liquid exfoliating mask',
    ],
  },
  { label: 'Dental / Oral care', forms: ['dental foam'] },
  { label: 'Cleansing / Hair',   forms: ['soap bar', 'shampoo'] },
  { label: 'Beauty / Cosmetics', forms: ['make-up brush', 'make-up sponge'] },
  { label: 'Specialty',          forms: ['pre-lubricated latex condom'] },
  { label: 'Other',              forms: ['other'] },
] as const satisfies readonly DosageFormGroup[]

/**
 * Flattened, grouped, colour-tagged options for the multi-select filter.
 * The id is the raw enum value — exactly what the catalogue RPC compares
 * against — while the name is the display form.
 */
export const DOSAGE_FORM_OPTIONS: {
  id: DosageForm
  name: string
  group: string
  color: string
}[] = DOSAGE_FORM_GROUPS.flatMap((group) =>
  group.forms.map((form) => ({
    id:    form,
    name:  dosageLabel(form),
    group: group.label,
    color: dosageColor(form),
  })),
)

/**
 * Compile-time completeness guard: add a value to the `DosageForm` union
 * without listing it in a group above and `Exclude<…>` stops being `never`,
 * which fails the build here rather than silently dropping it from the filter.
 */
type GroupedDosageForm = (typeof DOSAGE_FORM_GROUPS)[number]['forms'][number]
type AssertNever<T extends never> = T
export type UngroupedDosageForm = AssertNever<Exclude<DosageForm, GroupedDosageForm>>
