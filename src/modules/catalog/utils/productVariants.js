const variantSize = (variant) => variant?.size || null
const variantColor = (variant) =>
  typeof variant?.color === 'string' ? variant.color.trim() || null : null

export const getAvailableSizes = (variants = []) => [
  ...new Set(variants.map(variantSize).filter(Boolean))
]

export const getAvailableColors = (variants = [], size = null) => [
  ...new Set(
    variants
      .filter((variant) => !size || variantSize(variant) === size)
      .map(variantColor)
      .filter(Boolean)
  )
]

export const getMatchingProductVariants = (variants = [], size = null, color = null) => {
  if (!variants.length) return []

  const sizes = getAvailableSizes(variants)
  if (!sizes.length) {
    const colors = getAvailableColors(variants)
    if (colors.length && !color) return []
    return variants.filter((variant) => variantColor(variant) === (color || null))
  }

  if (!size) return []

  const colors = getAvailableColors(variants, size)
  if (colors.length && !color) return []

  return variants.filter((variant) =>
    variantSize(variant) === size && variantColor(variant) === (color || null)
  )
}

export const findProductVariant = (variants = [], size = null, color = null) =>
  getMatchingProductVariants(variants, size, color)[0] ?? null

export const getStockByStore = (stores, variants = [], size = null, color = null) => {
  const stockById = new Map(stores.map(({ id }) => [String(id), 0]))

  for (const variant of variants) {
    if (size && variantSize(variant) !== size) continue
    if (color && variantColor(variant) !== color) continue

    for (const inventory of variant.inventories ?? []) {
      const storeId = String(inventory.store_id)
      const stock = Number(inventory.stock)
      if (stockById.has(storeId) && Number.isFinite(stock) && stock > 0) {
        stockById.set(storeId, stockById.get(storeId) + stock)
      }
    }
  }

  return stores.map(({ id, name }) => ({ id, name, stock: stockById.get(String(id)) }))
}
