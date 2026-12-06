import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X
} from 'lucide-react'
import Pagination from '../Pagination'
import ProductImage from '../ProductImage'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { formatCurrency, getApiErrorMessage } from '../../lib/format'
import http from '../../lib/http'
import type {
  AdminUser,
  Brand,
  Category,
  GetCategoriesRes,
  PaginatedRes,
  Product,
  ProductDetail,
  UpsertProductPayload,
  UpsertSKUPayload,
  Variant
} from '../../types/api'

function generateSkuValues(variants: Variant[]): string[] {
  if (variants.length === 0) return ['']
  return variants
    .map((v) => v.options)
    .reduce<string[]>(
      (acc, curr) => acc.flatMap((x) => curr.map((y) => `${x}${x ? '-' : ''}${y}`)),
      ['']
    )
}

function syncSkusWithVariants(
  variants: Variant[],
  currentSkus: UpsertSKUPayload[],
  fallbackPrice: number,
  fallbackImage: string
): UpsertSKUPayload[] {
  const values = generateSkuValues(variants)
  const existingMap = new Map(currentSkus.map((s) => [s.value, s]))
  return values.map((value) => {
    const prev = existingMap.get(value)
    if (prev) return prev
    return {
      value,
      price: fallbackPrice,
      stock: 100,
      image: fallbackImage
    }
  })
}

interface VariantDraft {
  value: string
  optionsText: string
}

function parseVariantDrafts(drafts: VariantDraft[]): Variant[] {
  return drafts
    .map((d) => ({
      value: d.value.trim(),
      options: d.optionsText
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean)
    }))
    .filter((v) => v.value.length > 0 && v.options.length > 0)
}

export default function ProductsAdminTab() {
  const { user } = useAuth()
  const toast = useToast()
  const isAdmin = user?.role.name === 'ADMIN'

  const [products, setProducts] = useState<Product[]>([])
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)

  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [publicFilter, setPublicFilter] = useState<'all' | 'true' | 'false'>('all')
  const [selectedSellerId, setSelectedSellerId] = useState<number>(() => user?.id ?? 0)

  const [brands, setBrands] = useState<Brand[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [sellers, setSellers] = useState<AdminUser[]>([])

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [saving, setSaving] = useState(false)

  const [name, setName] = useState('')
  const [basePrice, setBasePrice] = useState('0')
  const [virtualPrice, setVirtualPrice] = useState('0')
  const [brandId, setBrandId] = useState<number>(0)
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([])
  const [isPublished, setIsPublished] = useState(true)
  const [editingPublishedAt, setEditingPublishedAt] = useState<string | null>(null)
  const [images, setImages] = useState<string[]>([])
  const [imageInput, setImageInput] = useState('')
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([])
  const [skus, setSkus] = useState<UpsertSKUPayload[]>([
    { value: '', price: 0, stock: 100, image: '' }
  ])

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (user?.id) {
      setSelectedSellerId((prev) => prev || user.id)
    }
  }, [user?.id])

  // Load brands, categories, and (for Admin) users list
  useEffect(() => {
    let active = true
    Promise.all([
      http.get<PaginatedRes<Brand>>('/brands', { params: { page: 1, limit: 100 } }),
      http.get<GetCategoriesRes>('/categories', { params: { all: true } })
    ])
      .then(([bRes, cRes]) => {
        if (!active) return
        setBrands(bRes.data.data)
        setCategories(cRes.data.data)
        if (bRes.data.data.length > 0) {
          setBrandId((prev) => prev || bRes.data.data[0].id)
        }
      })
      .catch(() => {
        // Non-blocking
      })

    if (isAdmin) {
      http
        .get<PaginatedRes<AdminUser>>('/users', { params: { page: 1, limit: 100 } })
        .then((res) => {
          if (active) setSellers(res.data.data)
        })
        .catch(() => {
          // Non-blocking if admin lacks user read
        })
    }
    return () => {
      active = false
    }
  }, [isAdmin])

  const brandNameById = useMemo(
    () => new Map(brands.map((b) => [b.id, b.name])),
    [brands]
  )

  const fetchProducts = useCallback(async () => {
    if (!selectedSellerId) return
    setIsLoading(true)
    try {
      const res = await http.get<PaginatedRes<Product>>('/manage-product/products', {
        params: {
          page,
          limit: 10,
          createdById: selectedSellerId,
          name: searchQuery || undefined,
          isPublic: publicFilter === 'all' ? undefined : publicFilter
        }
      })
      setProducts(res.data.data)
      setTotalItems(res.data.totalItems)
      setTotalPages(Math.max(1, res.data.totalPages))
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải danh sách sản phẩm quản lý.'))
    } finally {
      setIsLoading(false)
    }
  }, [page, selectedSellerId, searchQuery, publicFilter, toast])

  useEffect(() => {
    void fetchProducts()
  }, [fetchProducts])

  const parsedVariants = useMemo(() => parseVariantDrafts(variantDrafts), [variantDrafts])

  // Keep SKUs aligned whenever variants change inside modal
  useEffect(() => {
    if (!modalOpen || loadingDetail) return
    const priceNum = Number(basePrice) || 0
    const firstImg = images[0] ?? ''
    setSkus((prev) => syncSkusWithVariants(parsedVariants, prev, priceNum, firstImg))
  }, [parsedVariants, modalOpen, loadingDetail, basePrice, images])

  const resetForm = () => {
    setEditingId(null)
    setName('')
    setBasePrice('100000')
    setVirtualPrice('120000')
    setBrandId(brands[0]?.id ?? 0)
    setSelectedCategoryIds([])
    setIsPublished(true)
    setEditingPublishedAt(null)
    setImages([])
    setImageInput('')
    setVariantDrafts([])
    setSkus([{ value: '', price: 100000, stock: 100, image: '' }])
  }

  const openCreateModal = () => {
    resetForm()
    setModalOpen(true)
  }

  const openEditModal = async (productId: number) => {
    setEditingId(productId)
    setModalOpen(true)
    setLoadingDetail(true)
    try {
      const res = await http.get<ProductDetail>(`/manage-product/products/${productId}`)
      const p = res.data
      setName(p.name)
      setBasePrice(String(p.basePrice))
      setVirtualPrice(String(p.virtualPrice))
      setBrandId(p.brandId)
      setSelectedCategoryIds(p.categories.map((c) => c.id))
      const currentlyPublic = Boolean(p.publishedAt && new Date(p.publishedAt) <= new Date())
      setIsPublished(currentlyPublic)
      setEditingPublishedAt(p.publishedAt)
      setImages(p.images ?? [])
      setImageInput('')
      const drafts: VariantDraft[] = (p.variants ?? []).map((v) => ({
        value: v.value,
        optionsText: v.options.join(', ')
      }))
      setVariantDrafts(drafts)
      const mappedSkus: UpsertSKUPayload[] = (p.skus ?? []).map((s) => ({
        value: s.value,
        price: s.price,
        stock: s.stock,
        image: s.image ?? ''
      }))
      setSkus(
        syncSkusWithVariants(
          parseVariantDrafts(drafts),
          mappedSkus,
          p.basePrice,
          p.images?.[0] ?? ''
        )
      )
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải chi tiết sản phẩm.'))
      setModalOpen(false)
    } finally {
      setLoadingDetail(false)
    }
  }

  const handleAddImage = () => {
    const trimmed = imageInput.trim()
    if (!trimmed) return
    if (images.includes(trimmed)) {
      toast.warning('URL ảnh này đã được thêm.')
      return
    }
    setImages((prev) => [...prev, trimmed])
    setImageInput('')
  }

  const handleToggleCategory = (id: number) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    )
  }

  const handleAddVariant = () => {
    setVariantDrafts((prev) => [...prev, { value: '', optionsText: '' }])
  }

  const handleRemoveVariant = (idx: number) => {
    setVariantDrafts((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      toast.warning('Vui lòng nhập tên sản phẩm.')
      return
    }
    if (!brandId) {
      toast.warning('Vui lòng chọn thương hiệu.')
      return
    }
    for (const draft of variantDrafts) {
      if (draft.value.trim() && draft.optionsText.split(',').map((o) => o.trim()).filter(Boolean).length === 0) {
        toast.warning(`Biến thể "${draft.value}" cần ít nhất 1 lựa chọn (cách nhau bằng dấu phẩy).`)
        return
      }
    }

    const cleanVariants = parseVariantDrafts(variantDrafts)
    const seenVariants = new Set<string>()
    for (const v of cleanVariants) {
      const key = v.value.toLowerCase()
      if (seenVariants.has(key)) {
        toast.warning(`Tên nhóm biến thể "${v.value}" bị trùng.`)
        return
      }
      seenVariants.add(key)
      const seenOpts = new Set<string>()
      for (const opt of v.options) {
        const optKey = opt.toLowerCase()
        if (seenOpts.has(optKey)) {
          toast.warning(`Biến thể "${v.value}" có lựa chọn "${opt}" bị trùng.`)
          return
        }
        seenOpts.add(optKey)
      }
    }

    const cleanBase = Math.max(0, Number(basePrice) || 0)
    const cleanVirtual = Math.max(0, Number(virtualPrice) || 0)
    const syncedSkus = syncSkusWithVariants(cleanVariants, skus, cleanBase, images[0] ?? '').map(
      (s) => ({
        value: s.value,
        price: Math.max(0, Number(s.price) || 0),
        stock: Math.max(0, Math.floor(Number(s.stock) || 0)),
        image: s.image.trim()
      })
    )

    const resolvedPublishedAt = isPublished
      ? editingPublishedAt && new Date(editingPublishedAt) <= new Date()
        ? editingPublishedAt
        : new Date().toISOString()
      : null

    const payload: UpsertProductPayload = {
      name: cleanName,
      basePrice: cleanBase,
      virtualPrice: cleanVirtual,
      brandId: Number(brandId),
      categories: selectedCategoryIds,
      publishedAt: resolvedPublishedAt,
      images,
      variants: cleanVariants,
      skus: syncedSkus
    }

    setSaving(true)
    try {
      if (editingId) {
        await http.put(`/manage-product/products/${editingId}`, payload)
        toast.success('Đã cập nhật sản phẩm.')
      } else {
        await http.post('/manage-product/products', payload)
        toast.success('Đã tạo sản phẩm mới.')
      }
      setModalOpen(false)
      await fetchProducts()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể lưu sản phẩm.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await http.delete(`/manage-product/products/${deleteTarget.id}`)
      toast.success(`Đã xóa sản phẩm "${deleteTarget.name}".`)
      setDeleteTarget(null)
      if (products.length === 1 && page > 1) {
        setPage((p) => p - 1)
      } else {
        await fetchProducts()
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể xóa sản phẩm.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Filter & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setPage(1)
              setSearchQuery(searchInput.trim())
            }}
            className="flex items-center gap-1.5"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm tên sản phẩm…"
                className="h-9 w-48 rounded-xl border border-stone-200 bg-stone-50 pl-8 pr-3 text-xs focus:border-orange-500 focus:bg-white focus:outline-none sm:w-56"
              />
            </div>
            <button
              type="submit"
              className="h-9 rounded-xl bg-stone-900 px-3 text-xs font-semibold text-white transition hover:bg-orange-600"
            >
              Lọc
            </button>
          </form>

          <select
            value={publicFilter}
            onChange={(e) => {
              setPage(1)
              setPublicFilter(e.target.value as 'all' | 'true' | 'false')
            }}
            className="h-9 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-medium text-stone-700 focus:border-orange-500 focus:bg-white focus:outline-none"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="true">Đang hiển thị</option>
            <option value="false">Bản nháp / Ẩn</option>
          </select>

          {isAdmin && sellers.length > 0 && (
            <select
              value={selectedSellerId}
              onChange={(e) => {
                setPage(1)
                setSelectedSellerId(Number(e.target.value))
              }}
              className="h-9 max-w-52 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-medium text-stone-700 focus:border-orange-500 focus:bg-white focus:outline-none"
              title="Lọc theo người tạo (Shop)"
            >
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  Shop: {s.name} (#{s.id})
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Thêm sản phẩm
        </button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3">
          <p className="text-xs font-semibold text-stone-500">
            Tổng cộng <span className="font-bold text-stone-900">{totalItems}</span> sản phẩm
          </p>
        </div>

        {isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <Package className="h-9 w-9 text-stone-300" />
            <p className="text-sm font-semibold text-stone-700">Chưa có sản phẩm nào</p>
            <p className="text-xs text-stone-400">
              Nhấn &ldquo;Thêm sản phẩm&rdquo; để đăng bán mặt hàng đầu tiên.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-100 bg-stone-50/70 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Sản phẩm</th>
                  <th className="px-4 py-3">Thương hiệu</th>
                  <th className="px-4 py-3">Giá bán</th>
                  <th className="px-4 py-3">Biến thể</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {products.map((product) => {
                  const isPublic = Boolean(
                    product.publishedAt && new Date(product.publishedAt) <= new Date()
                  )
                  return (
                    <tr key={product.id} className="transition hover:bg-stone-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ProductImage
                            src={product.images?.[0]}
                            alt={product.name}
                            compact
                            className="h-11 w-11 shrink-0"
                            roundedClass="rounded-xl"
                          />
                          <div className="min-w-0">
                            <p className="max-w-60 truncate font-semibold text-stone-900">
                              {product.name}
                            </p>
                            <p className="text-[11px] text-stone-400">ID #{product.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-stone-600">
                        {brandNameById.get(product.brandId) ?? `#${product.brandId}`}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-bold text-orange-600">
                          {formatCurrency(product.basePrice)}
                        </span>
                        {product.virtualPrice > product.basePrice && (
                          <span className="ml-1.5 text-xs text-stone-400 line-through">
                            {formatCurrency(product.virtualPrice)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600">
                        {product.variants.length > 0
                          ? product.variants.map((v) => `${v.value} (${v.options.length})`).join(', ')
                          : 'Mặc định'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isPublic
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
                              : 'bg-stone-100 text-stone-600 ring-1 ring-stone-300'
                          }`}
                        >
                          {isPublic ? 'Đang bán' : 'Bản nháp'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {isPublic && (
                            <Link
                              to={`/products/${product.id}`}
                              title="Xem trên cửa hàng"
                              className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => void openEditModal(product.id)}
                            title="Chỉnh sửa"
                            className="rounded-lg p-1.5 text-stone-500 hover:bg-orange-50 hover:text-orange-600"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(product)}
                            title="Xóa"
                            className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-stone-100 pb-3">
              <h2 className="text-lg font-extrabold text-stone-900">
                {editingId ? `Cập nhật sản phẩm #${editingId}` : 'Thêm sản phẩm mới'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="flex min-h-48 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-stone-600">
                      Tên sản phẩm *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={500}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="VD: Giày chạy bộ Nike Pegasus 41"
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">
                      Giá bán (₫) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">
                      Giá niêm yết / gốc (₫) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={virtualPrice}
                      onChange={(e) => setVirtualPrice(e.target.value)}
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">
                      Thương hiệu *
                    </label>
                    <select
                      required
                      value={brandId}
                      onChange={(e) => setBrandId(Number(e.target.value))}
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm focus:border-orange-500 focus:bg-white focus:outline-none"
                    >
                      <option value={0} disabled>
                        Chọn thương hiệu
                      </option>
                      {brands.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} (#{b.id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-end">
                    <label className="flex h-10 w-full items-center gap-2.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm font-medium text-stone-700">
                      <input
                        type="checkbox"
                        checked={isPublished}
                        onChange={(e) => setIsPublished(e.target.checked)}
                        className="h-4 w-4 accent-orange-600"
                      />
                      Công khai sản phẩm ngay
                    </label>
                  </div>
                </div>

                {/* Categories */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                    Danh mục
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => {
                      const active = selectedCategoryIds.includes(cat.id)
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleToggleCategory(cat.id)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                            active
                              ? 'border-orange-500 bg-orange-50 text-orange-700'
                              : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-white'
                          }`}
                        >
                          {cat.name}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Images */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                    Hình ảnh sản phẩm (URL)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={imageInput}
                      onChange={(e) => setImageInput(e.target.value)}
                      placeholder="https://example.com/product.jpg"
                      className="h-9 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs focus:border-orange-500 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddImage}
                      className="h-9 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                    >
                      Thêm ảnh
                    </button>
                  </div>
                  {images.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {images.map((url) => (
                        <div
                          key={url}
                          className="group relative h-16 w-16 overflow-hidden rounded-xl border border-stone-200 bg-stone-50"
                        >
                          <ProductImage src={url} alt="Ảnh sản phẩm" compact className="h-full w-full" />
                          <button
                            type="button"
                            onClick={() => setImages((prev) => prev.filter((u) => u !== url))}
                            className="absolute right-1 top-1 rounded-full bg-black/65 p-0.5 text-white opacity-0 transition group-hover:opacity-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Variants */}
                <div className="space-y-3 rounded-2xl border border-stone-200/80 bg-stone-50/70 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                        Nhóm biến thể (Màu sắc, Kích cỡ…)
                      </h3>
                      <p className="text-[11px] text-stone-500">
                        Hệ thống tự tạo danh sách SKU tương ứng theo tổ hợp biến thể.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddVariant}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-orange-600 ring-1 ring-orange-200 hover:bg-orange-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Thêm nhóm
                    </button>
                  </div>

                  {variantDrafts.map((draft, idx) => (
                    <div key={idx} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={draft.value}
                        onChange={(e) =>
                          setVariantDrafts((prev) =>
                            prev.map((d, i) => (i === idx ? { ...d, value: e.target.value } : d))
                          )
                        }
                        placeholder="Tên nhóm (VD: Màu sắc)"
                        className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs sm:w-40"
                      />
                      <input
                        type="text"
                        value={draft.optionsText}
                        onChange={(e) =>
                          setVariantDrafts((prev) =>
                            prev.map((d, i) =>
                              i === idx ? { ...d, optionsText: e.target.value } : d
                            )
                          )
                        }
                        placeholder="Các lựa chọn cách nhau dấu phẩy (VD: Đen, Trắng, Đỏ)"
                        className="h-9 flex-1 rounded-lg border border-stone-200 bg-white px-3 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveVariant(idx)}
                        className="self-end rounded-lg p-2 text-stone-400 hover:bg-red-50 hover:text-red-600 sm:self-auto"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}

                  {/* SKUs Table */}
                  <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-stone-100 bg-stone-50 text-[11px] font-bold text-stone-500">
                        <tr>
                          <th className="px-3 py-2">Phân loại SKU</th>
                          <th className="px-3 py-2">Giá (₫)</th>
                          <th className="px-3 py-2">Tồn kho</th>
                          <th className="px-3 py-2">URL ảnh SKU</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {skus.map((sku, idx) => (
                          <tr key={sku.value || `default-${idx}`}>
                            <td className="px-3 py-2 font-semibold text-stone-800">
                              {sku.value || 'Mặc định'}
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                value={sku.price}
                                onChange={(e) =>
                                  setSkus((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, price: Number(e.target.value) } : item
                                    )
                                  )
                                }
                                className="h-8 w-28 rounded-lg border border-stone-200 px-2 text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                value={sku.stock}
                                onChange={(e) =>
                                  setSkus((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, stock: Number(e.target.value) } : item
                                    )
                                  )
                                }
                                className="h-8 w-20 rounded-lg border border-stone-200 px-2 text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={sku.image}
                                onChange={(e) =>
                                  setSkus((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, image: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder="https://..."
                                className="h-8 w-full min-w-36 rounded-lg border border-stone-200 px-2 text-xs"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="h-10 rounded-xl border border-stone-200 px-4 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-orange-600 px-5 text-xs font-bold text-white shadow-xs transition hover:bg-orange-700 disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    {editingId ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-extrabold text-stone-900">Xác nhận xóa sản phẩm</h3>
            <p className="mt-2 text-sm text-stone-600">
              Bạn có chắc chắn muốn xóa sản phẩm <strong>{deleteTarget.name}</strong>?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 rounded-xl border border-stone-200 px-4 text-xs font-semibold text-stone-600 hover:bg-stone-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

