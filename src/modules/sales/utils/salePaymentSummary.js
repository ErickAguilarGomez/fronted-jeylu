export const SALES_CURRENCY_SYMBOL = '$'

const readPaymentAmount = (amount) => {
  if (amount == null || (typeof amount === 'string' && !amount.trim())) return null
  const value = Number(amount)
  return Number.isFinite(value) ? value : null
}

const getPayments = (sale) => Array.isArray(sale.payments) ? sale.payments : []

export const getSaleReceiptPayments = (sale) => getPayments(sale).map(payment => ({
  name: payment.payment_method_name?.trim() || 'Método sin nombre',
  amount: readPaymentAmount(payment.amount)
}))

export const getSalePaymentSummary = (sale) => {
  const payments = getPayments(sale)
  const recordedName = sale.payment_method_name?.trim()

  if (payments.length <= 1) {
    return {
      name: payments[0]?.payment_method_name?.trim() || recordedName || 'Sin método registrado',
      breakdown: []
    }
  }

  const totals = new Map()
  for (const payment of payments) {
    const name = payment.payment_method_name?.trim()
    const key = payment.payment_method_id != null
      ? `id:${payment.payment_method_id}`
      : name ? `name:${name}` : `unidentified:${totals.size}`
    const amount = readPaymentAmount(payment.amount)
    const cents = amount === null ? null : Math.round(amount * 100)
    const previous = totals.get(key)

    totals.set(key, {
      key,
      name: previous?.name || name,
      cents: cents === null || previous?.cents === null ? null : (previous?.cents ?? 0) + cents
    })
  }

  if (totals.size === 1) {
    return { name: totals.values().next().value.name || 'Método sin nombre', breakdown: [] }
  }

  return {
    name: 'Pago mixto',
    breakdown: Array.from(totals.values(), ({ key, name, cents }) => ({
      key,
      name: name || 'Método sin nombre',
      amount: cents === null ? null : (cents / 100).toFixed(2)
    }))
  }
}
