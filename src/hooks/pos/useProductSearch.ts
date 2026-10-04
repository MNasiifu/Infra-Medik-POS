import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useDebouncedValue } from "@/hooks/shared/useDebouncedValue";
import type { ProductSearchResult } from "@/types/database.types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

// Server-side cap on the autocomplete list. The dropdown scrolls, so a deeper
// list is useful now that a broad word like "cream" legitimately matches many
// products. search_products clamps this to 100.
const POS_SEARCH_LIMIT = 50;

// Substring + barcode + fuzzy search for POS — backed by search_products RPC.
// Matching rules live in the RPC (migration 022): every word typed must appear
// in the product name, generic name, dosage form or a barcode, so "acne"
// reaches "Anti Acne Oil" and not just names starting with "acne".
export function useProductSearch(query: string) {
  const branchId = useAuthStore((s) => s.profile?.branch_id ?? null);

  // Debounced so a fast typist costs one round trip, not one per keystroke.
  const term = useDebouncedValue(query.trim(), 250);

  return useQuery<ProductSearchResult[]>({
    queryKey: ["pos-search", term, branchId],
    enabled: term.length >= 2,
    staleTime: 0, // Always fetch fresh for search
    gcTime: 1000 * 60, // Cache for 1 minute
    refetchOnMount: true, // Refetch when re-enabled after clearing
    refetchOnWindowFocus: false, // Don't refetch on window focus for search
    queryFn: async () => {
      const { data, error } = await db.rpc("search_products", {
        p_query: term,
        p_branch_id: branchId,
        p_limit: POS_SEARCH_LIMIT,
      });
      if (error) throw error;
      return (data ?? []) as ProductSearchResult[];
    },
  });
}

// Exact barcode lookup — used when scanner fires a full barcode
export function useProductByBarcode(barcode: string | null) {
  const branchId = useAuthStore((s) => s.profile?.branch_id ?? null);

  return useQuery<ProductSearchResult | null>({
    queryKey: ["pos-barcode", barcode, branchId],
    enabled: !!barcode,
    staleTime: 0, // Always fetch fresh
    gcTime: 1000 * 60, // Cache for 1 minute
    refetchOnMount: true, // Refetch when barcode changes
    refetchOnWindowFocus: false, // Don't refetch on window focus
    queryFn: async () => {
      const { data, error } = await db.rpc("get_product_by_barcode", {
        p_barcode: barcode!,
        p_branch_id: branchId,
      });
      if (error) throw error;
      return (data as ProductSearchResult | null) ?? null;
    },
  });
}
