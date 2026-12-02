import assert from 'node:assert/strict'
import test from 'node:test'
import { findProductVariant, getAvailableColors, getAvailableSizes, getMatchingProductVariants, getStockByStore } from '../../src/modules/catalog/utils/productVariants.js'

const variants = [
  { id: 1, sku: 'S-36-W', size: '36', color: 'Blanco', stock: 1 },
  { id: 2, sku: 'S-36-B', size: '36', color: 'Azul', stock: 2 },
  { id: 3, sku: 'S-37-W', size: '37', color: 'Blanco', stock: 3 },
  { id: 4, sku: 'S-37', size: '37', color: '', stock: 4 }
]

test('color choices and variant selection are scoped to the selected size', () => {
  assert.deepEqual(getAvailableSizes(variants), ['36', '37'])
  assert.deepEqual(getAvailableColors(variants, '36'), ['Blanco', 'Azul'])
  assert.equal(findProductVariant(variants, '36', 'Azul')?.sku, 'S-36-B')
  assert.equal(findProductVariant(variants, '36', null), null)
})

test('size-only products keep their existing variant selection behavior', () => {
  const sizeOnlyVariants = [
    { id: 5, sku: 'S-38', size: '38', color: '', stock: 2 },
    { id: 6, sku: 'S-39', size: '39', color: null, stock: 1 }
  ]

  assert.deepEqual(getAvailableColors(sizeOnlyVariants, '38'), [])
  assert.equal(findProductVariant(sizeOnlyVariants, '39', null)?.sku, 'S-39')
})


test('stock by store includes empty retail stores and filters by size and color', () => {
  const stores = [{ id: 1, name: 'Centro' }, { id: 2, name: 'Norte' }, { id: 3, name: 'Sur' }]
  const withInventories = [
    { ...variants[0], inventories: [{ store_id: '1', stock: '5' }, { store_id: 9, stock: 50 }] },
    { ...variants[1], inventories: [{ store_id: 1, stock: 2 }, { store_id: 2, stock: 3 }] },
    { ...variants[2], inventories: [{ store_id: 2, stock: 1 }] }
  ]
  const quantities = (size, color) => getStockByStore(stores, withInventories, size, color).map(store => store.stock)

  assert.deepEqual(quantities(), [7, 4, 0])
  assert.deepEqual(quantities('36'), [7, 3, 0])
  assert.deepEqual(quantities(null, 'Blanco'), [5, 1, 0])
  assert.deepEqual(quantities('36', 'Blanco'), [5, 0, 0])
  assert.deepEqual(quantities('37', 'Azul'), [0, 0, 0])
  assert.deepEqual(getStockByStore(stores, []), stores.map(store => ({ ...store, stock: 0 })))
})

test('the picker keeps both SKUs when a size and color are shared', () => {
  const sameChoice = [...variants, { ...variants[0], id: 50, sku: 'S-36-W-2' }]
  assert.deepEqual(getMatchingProductVariants(sameChoice, '36', 'Blanco').map(variant => variant.sku),
    ['S-36-W', 'S-36-W-2'])
  assert.deepEqual(getMatchingProductVariants(sameChoice, '36'), [])
})
