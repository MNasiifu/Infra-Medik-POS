/**
 * useProductTableActions
 *
 * Row-level behaviour for the product list: navigation, and the delete/toggle
 * confirmation flow. Modal state is a discriminated union so "which modal is
 * open" and "which product is targeted" can never drift apart.
 */
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDeleteProduct } from './useProducts'
import { useToggleProductActive } from './useProductMutations'
import type { ProductWithDetails } from '@/services/productService'

export type ProductModalState =
  | { kind: 'none' }
  | { kind: 'delete'; product: ProductWithDetails }
  | { kind: 'toggle'; product: ProductWithDetails }

export interface UseProductTableActionsResult {
  modal: ProductModalState
  isDeleting: boolean
  isToggling: boolean
  viewDetails: (product: ProductWithDetails) => void
  edit: (product: ProductWithDetails) => void
  createNew: () => void
  requestDelete: (product: ProductWithDetails) => void
  requestToggle: (product: ProductWithDetails) => void
  confirmDelete: () => void
  confirmToggle: () => void
  closeModal: () => void
}

export function useProductTableActions(): UseProductTableActionsResult {
  const navigate = useNavigate()
  const [modal, setModal] = useState<ProductModalState>({ kind: 'none' })

  const toggleActive  = useToggleProductActive()
  const deleteProduct = useDeleteProduct()

  const viewDetails = useCallback(
    (product: ProductWithDetails) => navigate(`/products/${product.id}`),
    [navigate],
  )

  const edit = useCallback(
    (product: ProductWithDetails) => navigate(`/products/${product.id}/edit`),
    [navigate],
  )

  const createNew = useCallback(() => navigate('/products/new'), [navigate])

  const requestDelete = useCallback(
    (product: ProductWithDetails) => setModal({ kind: 'delete', product }),
    [],
  )

  const requestToggle = useCallback(
    (product: ProductWithDetails) => setModal({ kind: 'toggle', product }),
    [],
  )

  // Dismissal is blocked while a mutation is in flight. The dialogs also block
  // backdrop-click in that state; this covers the Cancel button path too.
  const closeModal = useCallback(() => {
    if (toggleActive.isPending || deleteProduct.isPending) return
    setModal({ kind: 'none' })
  }, [toggleActive.isPending, deleteProduct.isPending])

  const confirmDelete = useCallback(() => {
    if (modal.kind !== 'delete') return
    deleteProduct.mutate(modal.product.id, {
      onSettled: () => setModal({ kind: 'none' }),
    })
  }, [modal, deleteProduct])

  const confirmToggle = useCallback(() => {
    if (modal.kind !== 'toggle') return
    toggleActive.mutate(
      { id: modal.product.id, isActive: !modal.product.is_active },
      { onSettled: () => setModal({ kind: 'none' }) },
    )
  }, [modal, toggleActive])

  return {
    modal,
    isDeleting: deleteProduct.isPending,
    isToggling: toggleActive.isPending,
    viewDetails,
    edit,
    createNew,
    requestDelete,
    requestToggle,
    confirmDelete,
    confirmToggle,
    closeModal,
  }
}
