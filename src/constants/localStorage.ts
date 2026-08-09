/**
 * storageKeys
 *
 * Single source of truth for every localStorage / sessionStorage key used in
 * the application.  Import from here — never hard-code key strings elsewhere.
 */
export const STORAGE_KEYS = {
  BRANCH: 'infra-medik-branch',
  /** Column ids the user last ticked in the product export dialog. */
  PRODUCT_EXPORT_COLUMNS: 'infra-medik-product-export-columns',
} as const