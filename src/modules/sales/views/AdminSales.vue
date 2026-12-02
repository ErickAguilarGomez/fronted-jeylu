<script setup>
import { ref, onMounted, computed } from 'vue'
import { saleStore } from '../stores/saleStore.js'
import saleService from '../services/saleService.js'
import userService from '../../users/services/userService.js'
import { authStore } from '@/modules/auth/stores/authStore.js'
import BaseSearch from '@/shared/components/BaseSearch.vue'
import PageHeader from '@/shared/components/PageHeader.vue'
import BaseTable from '@/shared/components/BaseTable.vue'
import BasePagination from '@/shared/components/BasePagination.vue'
import SaleStats from '../components/SaleStats.vue'
import SaleFilters from '../components/SaleFilters.vue'
import EditSaleModal from '../components/EditSaleModal.vue'
import PosReceiptModal from '../components/PosReceiptModal.vue'
import { getSalePaymentSummary, getSaleReceiptPayments, SALES_CURRENCY_SYMBOL } from '../utils/salePaymentSummary.js'
import { useToast } from '@/composables/useToast.js'

const toast = useToast()
const searchQuery = ref('')

const showReceiptModal = ref(false)
const selectedReceiptSale = ref(null)

const openReceiptModal = (sale) => {
  const { name } = getSalePaymentSummary(sale)
  selectedReceiptSale.value = {
    id: sale.id,
    total: Number(sale.total || sale.total_amount || 0),
    items: (sale.items || []).map(i => ({
      name: i.product_name || i.name || 'Producto',
      quantity: i.quantity,
      price: Number(i.price)
    })),
    customerName: sale.customer_name || sale.customer_account_name || 'Cliente General',
    customerPhone: sale.customer_phone || '',
    deliveryType: sale.delivery_type || '',
    deliveryAddress: sale.delivery_address || '',
    sellerName: sale.seller_name || 'Vendedor',
    paymentMethodName: name,
    paymentMethodsList: getSaleReceiptPayments(sale),
    storeName: sale.store_name || 'TIENDA PRINCIPAL',
    date: new Date(sale.created_at).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' })
  }
  showReceiptModal.value = true
}

const filterSellerId = ref('')
const filterStartDate = ref('')
const filterEndDate = ref('')
const sellers = ref([])
const stats = ref({ total_amount: 0.00, total_sales: 0 })

const isSeller = computed(() => authStore.isSeller())
const paymentSummaries = computed(() =>
  new Map(saleStore.sales.map(sale => [sale.id, getSalePaymentSummary(sale)]))
)

const columns = computed(() => {
  const list = [
    { key: 'id', label: 'ID', class: 'fw-black font-monospace' },
    { key: 'store_name', label: 'Sucursal', class: 'fw-bold text-uppercase' }
  ]
  if (!isSeller.value) {
    list.push({ key: 'seller_name', label: 'Cajero / Vendedor', class: 'text-muted' })
  }
  list.push(
    { key: 'customer', label: 'Cliente', class: 'text-muted' },
    { key: 'payment_method_name', label: 'Forma de Pago' },
    { key: 'total_amount', label: 'Total', class: 'fw-black' }
  )
  if (authStore.isAdmin()) {
    list.push(
      { key: 'commission_percentage', label: '% Com.', class: 'text-center text-muted fw-bold' },
      { key: 'commission_amount', label: 'Comisión ($)', class: 'text-end fw-black text-warning' }
    )
  }
  list.push(
    { key: 'status', label: 'Estado', class: 'text-center' },
    { key: 'created_at', label: 'Fecha', class: 'text-muted fs-6' },
    { key: 'actions', label: 'Acciones', class: 'text-center' }
  )
  return list
})

const showEditModal = ref(false)
const editingSale = ref(null)

const getStatusLabel = (status) => {
  const labels = {
    'COMPLETED': 'Completada',
    'EXCHANGED': 'Con Cambios',
    'REFUNDED': 'Reembolsada',
    'CANCELLED': 'Cancelada'
  }
  return labels[status] || status
}

const getStatusClass = (status) => {
  const classes = {
    'COMPLETED': 'bg-success text-white',
    'EXCHANGED': 'bg-warning text-black',
    'REFUNDED': 'bg-secondary text-white',
    'CANCELLED': 'bg-danger text-white'
  }
  return classes[status] || 'bg-light text-black'
}

const openEditModal = (sale) => {
  editingSale.value = sale
  showEditModal.value = true
}

const handleSaved = () => {
  fetchSales(saleStore.page)
  fetchStats()
}

const getFilters = () => {
  const f = {}
  if (filterSellerId.value) f.seller_id = filterSellerId.value
  if (filterStartDate.value) f.start_date = filterStartDate.value
  if (filterEndDate.value) f.end_date = filterEndDate.value
  return f
}

const fetchSales = async (page = 1) => {
  try {
    await saleStore.fetchSales(page, searchQuery.value, getFilters())
  } catch (e) {
    toast.error(e, 'Error al cargar el historial de ventas')
  }
}

const fetchStats = async () => {
  try {
    const data = await saleService.getStats(getFilters())
    if (data && data.success) {
      stats.value = data.stats
    }
  } catch (e) {
    console.error('Error al cargar estadísticas de ventas:', e)
  }
}

const handleSearch = (query) => {
  searchQuery.value = query
  fetchSales(1)
}

const handleFilterChange = () => {
  fetchSales(1)
  fetchStats()
}

const clearFilters = () => {
  filterSellerId.value = ''
  filterStartDate.value = ''
  filterEndDate.value = ''
  handleFilterChange()
}

onMounted(async () => {
  fetchSales()
  fetchStats()
  
  if (authStore.isAdmin()) {
    try {
      const response = await userService.getAll({ all: 1 })
      if (response && response.success) {
        sellers.value = response.users.filter(u => Number(u.role_id) === 1 || Number(u.role_id) === 2)
      }
    } catch (e) {
      console.error('Error cargando usuarios cajeros:', e)
    }
  }
})
</script>

<template>
  <div class="container py-5">
    <PageHeader :title="isSeller ? 'Mis Ventas' : 'Historial de Ventas'" />

    <!-- Panel de Estadísticas Brutalista -->
    <SaleStats :stats="stats" />

    <!-- Filtros de Búsqueda -->
    <SaleFilters 
      v-model:sellerId="filterSellerId"
      v-model:startDate="filterStartDate"
      v-model:endDate="filterEndDate"
      :sellers="sellers"
      @change="handleFilterChange"
      @clear="clearFilters"
    />

    <div class="d-flex mb-4">
      <BaseSearch v-model="searchQuery" :loading="saleStore.loading" @search="handleSearch" placeholder="Buscar por cliente..." />
    </div>

    <BaseTable
      :columns="columns"
      :items="saleStore.sales"
      :loading="saleStore.loading"
      loadingText="CARGANDO VENTAS..."
      emptyText="NO HAY VENTAS REGISTRADAS"
    >
      <template #cell-id="{ item }">
        #{{ item.id }}
      </template>
      <template #cell-customer="{ item }">
        <div>
          <div class="fw-bold text-dark">{{ item.customer_name || item.customer_account_name || 'Anónimo' }}</div>
          <div v-if="item.customer_phone" class="text-muted fs-8 font-monospace">📞 {{ item.customer_phone }}</div>
          <div v-if="item.delivery_type" class="mt-1">
            <span v-if="item.delivery_type === 'delivery'" class="badge bg-primary text-white fs-8" :title="item.delivery_address">
              🚚 Envío a Domicilio
            </span>
            <span v-else-if="item.delivery_type === 'pickup'" class="badge bg-secondary text-white fs-8">
              🏬 Retiro en Sucursal
            </span>
          </div>
        </div>
      </template>
      <template #cell-payment_method_name="{ item }">
        <span class="fw-semibold">{{ paymentSummaries.get(item.id).name }}</span>
        <ul v-if="paymentSummaries.get(item.id).breakdown.length" class="list-unstyled small mb-0 mt-1">
          <li v-for="payment in paymentSummaries.get(item.id).breakdown" :key="payment.key" class="mb-1">
            {{ payment.name }}:
            <span v-if="payment.amount !== null" class="fw-semibold payment-amount">{{ SALES_CURRENCY_SYMBOL }} {{ payment.amount }}</span>
            <span v-else class="text-muted">Monto no registrado</span>
          </li>
        </ul>
      </template>
      <template #cell-total_amount="{ item }">
        <span class="text-success fw-bold">{{ SALES_CURRENCY_SYMBOL }} {{ Number(item.total_amount).toFixed(2) }}</span>
      </template>
      <template #cell-commission_percentage="{ item }">
        {{ item.commission_percentage ? `${Number(item.commission_percentage)}%` : '0%' }}
      </template>
      <template #cell-commission_amount="{ item }">
        <span class="text-warning fw-bold">$ {{ Number(item.commission_amount || 0).toFixed(2) }}</span>
      </template>
      <template #cell-status="{ item }">
        <span :class="getStatusClass(item.status)" class="badge text-uppercase border border-black fw-bold py-1 px-3">
          {{ getStatusLabel(item.status) }}
        </span>
      </template>
      <template #cell-created_at="{ item }">
        {{ new Date(item.created_at).toLocaleString() }}
      </template>
      <template #cell-actions="{ item }">
        <div class="d-flex gap-2 justify-content-center">
          <button @click="openReceiptModal(item)" class="btn btn-outline-dark btn-sm fw-black border border-black py-1 px-2 shadow-sm text-uppercase fs-7 d-flex align-items-center gap-1" title="Ver / Imprimir Ticket">
            🖨️ Recibo
          </button>
          <button @click="openEditModal(item)" class="btn btn-dark btn-sm fw-black border border-black py-1 px-2 shadow-sm text-uppercase fs-7">
            Editar
          </button>
        </div>
      </template>
    </BaseTable>

    <BasePagination
      :page="saleStore.page"
      :lastPage="saleStore.lastPage"
      :loading="saleStore.loading"
      @change="fetchSales"
    />

    <!-- Modal de Edición de Ventas -->
    <EditSaleModal
      :show="showEditModal"
      :sale="editingSale"
      @close="showEditModal = false"
      @saved="handleSaved"
    />

    <!-- Modal de Ver / Imprimir Recibo Histórico -->
    <PosReceiptModal
      :show="showReceiptModal"
      :saleData="selectedReceiptSale"
      @close="showReceiptModal = false"
    />
  </div>
</template>

<style scoped>
.payment-amount {
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
</style>
