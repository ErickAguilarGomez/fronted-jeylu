import assert from 'node:assert/strict'
import test from 'node:test'
import { getSalePaymentSummary, getSaleReceiptPayments } from '../../src/modules/sales/utils/salePaymentSummary.js'

test('uses the actual payment name for a single payment and keeps the saved label for legacy sales', () => {
  assert.deepEqual(getSalePaymentSummary({
    payment_method_name: 'Nombre anterior',
    payments: [{ payment_method_name: 'Efectivo', amount: '29900.00' }]
  }), { name: 'Efectivo', breakdown: [] })
  assert.deepEqual(getSalePaymentSummary({ payment_method_name: 'Transferencia', payments: [] }),
    { name: 'Transferencia', breakdown: [] })
  assert.deepEqual(getSalePaymentSummary({}), { name: 'Sin método registrado', breakdown: [] })
})

test('breaks down mixed payments by method without splitting or duplicating the sale total', () => {
  assert.deepEqual(getSalePaymentSummary({
    payment_method_name: 'PAGO MIXTO',
    total: '24900.30',
    payments: [
      { payment_method_id: 1, payment_method_name: 'Efectivo', amount: '10000.10' },
      { payment_method_id: 2, payment_method_name: 'Mercado Pago', amount: '14900.00' },
      { payment_method_id: '1', payment_method_name: 'Efectivo', amount: '0.20' }
    ]
  }), { name: 'Pago mixto', breakdown: [
    { key: 'id:1', name: 'Efectivo', amount: '10000.30' },
    { key: 'id:2', name: 'Mercado Pago', amount: '14900.00' }
  ] })
})

test('does not infer a payment amount when it is missing', () => {
  const { breakdown } = getSalePaymentSummary({ payments: [
    { payment_method_id: 1, payment_method_name: 'Efectivo', amount: '50.00' },
    { payment_method_id: 2, payment_method_name: 'Transferencia', amount: null }
  ] })
  assert.equal(breakdown[1].amount, null)
})

test('multiple payments with the same method are not labeled mixed', () => {
  assert.deepEqual(getSalePaymentSummary({
    payment_method_name: 'PAGO MIXTO',
    payments: [
      { payment_method_id: 1, payment_method_name: 'Efectivo', amount: '10.00' },
      { payment_method_id: '1', payment_method_name: 'Efectivo', amount: '20.00' }
    ]
  }), { name: 'Efectivo', breakdown: [] })
})


test('the receipt keeps the original abonos even when they use the same method', () => {
  assert.deepEqual(getSaleReceiptPayments({ payments: [
    { payment_method_id: 1, payment_method_name: 'Efectivo', amount: '10.00' },
    { payment_method_id: '1', payment_method_name: 'Efectivo', amount: '20.00' },
    { payment_method_id: 2, payment_method_name: 'Transferencia', amount: null }
  ] }), [
    { name: 'Efectivo', amount: 10 },
    { name: 'Efectivo', amount: 20 },
    { name: 'Transferencia', amount: null }
  ])
})

test('a recorded payment name takes precedence over a missing name for the same method ID', () => {
  const { breakdown } = getSalePaymentSummary({ payments: [
    { payment_method_id: 1, amount: '10.00' },
    { payment_method_id: 1, payment_method_name: 'Efectivo', amount: '20.00' },
    { payment_method_id: 2, payment_method_name: 'Transferencia', amount: '50.00' }
  ] })
  assert.deepEqual(breakdown[0], { key: 'id:1', name: 'Efectivo', amount: '30.00' })
})
