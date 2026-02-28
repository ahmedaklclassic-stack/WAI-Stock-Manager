import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Package, Plus, Search, Edit2, Trash2, AlertTriangle, Filter, ChevronDown, FileText, Download, Upload, X as XIcon, ShoppingBag, Trash } from 'lucide-react';
import { Product, Category, Settings, Shift, Supplier } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import Papa from 'papaparse';

interface InventoryProps {
  settings: Settings | null;
  currentShift: Shift | null;
}

export default function Inventory({ settings, currentShift }: InventoryProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<Product | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [purchaseData, setPurchaseData] = useState({
    supplier_id: '',
    paid_amount: '',
    items: [] as { product_id: number, name: string, quantity: number, unit_price: number }[]
  });

  const [formData, setFormData] = useState({
    name: '',
    barcode: '',
    category_id: '',
    purchase_price: '',
    selling_price: '',
    stock_quantity: '',
    min_stock_level: ''
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes, supRes] = await Promise.all([
        fetch('/api/products'),
        fetch('/api/categories'),
        fetch('/api/suppliers')
      ]);
      setProducts(await prodRes.json());
      setCategories(await catRes.json());
      setSuppliers(await supRes.json());
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingProduct ? `/api/products/${editingProduct.id}` : '/api/products';
    const method = editingProduct ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          category_id: formData.category_id ? parseInt(formData.category_id) : null,
          purchase_price: parseFloat(formData.purchase_price),
          selling_price: parseFloat(formData.selling_price),
          stock_quantity: parseInt(formData.stock_quantity),
          min_stock_level: parseInt(formData.min_stock_level)
        })
      });

      if (res.ok) {
        setShowAddModal(false);
        setEditingProduct(null);
        setFormData({
          name: '',
          barcode: '',
          category_id: '',
          purchase_price: '',
          selling_price: '',
          stock_quantity: '',
          min_stock_level: ''
        });
        fetchData();
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      barcode: product.barcode,
      category_id: product.category_id?.toString() || '',
      purchase_price: product.purchase_price.toString(),
      selling_price: product.selling_price.toString(),
      stock_quantity: product.stock_quantity.toString(),
      min_stock_level: product.min_stock_level.toString()
    });
    setShowAddModal(true);
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setShowDeleteConfirm(null);
        fetchData();
      }
    } catch (error) {
      console.error(error);
      alert("فشل في حذف المنتج");
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    p.barcode.includes(searchQuery)
  );

  const downloadTemplate = () => {
    const csvContent = "name,barcode,purchase_price,selling_price,stock_quantity,min_stock_level\nمنتج مثال,123456789,10.5,15.0,100,10";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "products_template.csv");
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const productsToImport = results.data.map((row: any) => ({
          name: row.name,
          barcode: row.barcode,
          purchase_price: parseFloat(row.purchase_price) || 0,
          selling_price: parseFloat(row.selling_price) || 0,
          stock_quantity: parseInt(row.stock_quantity) || 0,
          min_stock_level: parseInt(row.min_stock_level) || 0
        })).filter(p => p.name && p.barcode);

        if (productsToImport.length === 0) {
          alert("لم يتم العثور على بيانات صالحة في الملف");
          setImporting(false);
          return;
        }

        try {
          const res = await fetch('/api/products/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ products: productsToImport })
          });

          if (res.ok) {
            alert(`تم استيراد ${productsToImport.length} منتج بنجاح`);
            setShowImportModal(false);
            fetchData();
          } else {
            const err = await res.json();
            alert(`خطأ في الاستيراد: ${err.error}`);
          }
        } catch (error) {
          console.error(error);
          alert("حدث خطأ أثناء الاتصال بالخادم");
        } finally {
          setImporting(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }
      },
      error: (error) => {
        console.error(error);
        alert("خطأ في قراءة ملف CSV");
        setImporting(false);
      }
    });
  };

  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseData.supplier_id) return alert("يرجى اختيار مورد");
    if (purchaseData.items.length === 0) return alert("يرجى إضافة منتجات للفاتورة");
    if (!currentShift) return alert("يجب فتح وردية أولاً لخصم المبلغ من الدرج");

    const total_amount = purchaseData.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);

    try {
      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shift_id: currentShift.id,
          supplier_id: parseInt(purchaseData.supplier_id),
          total_amount,
          paid_amount: parseFloat(purchaseData.paid_amount) || 0,
          items: purchaseData.items
        })
      });

      if (res.ok) {
        setShowPurchaseModal(false);
        setPurchaseData({ supplier_id: '', paid_amount: '', items: [] });
        fetchData();
        alert("تم تسجيل فاتورة الشراء بنجاح وتحديث المخزون");
      }
    } catch (error) {
      console.error(error);
      alert("فشل في تسجيل فاتورة الشراء");
    }
  };

  const addProductToPurchase = (product: Product) => {
    const existing = purchaseData.items.find(i => i.product_id === product.id);
    if (existing) {
      setPurchaseData({
        ...purchaseData,
        items: purchaseData.items.map(i => i.product_id === product.id ? { ...i, quantity: i.quantity + 1 } : i)
      });
    } else {
      setPurchaseData({
        ...purchaseData,
        items: [...purchaseData.items, { product_id: product.id, name: product.name, quantity: 1, unit_price: product.purchase_price }]
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 flex-1 max-w-xl">
          <div className="relative flex-1">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="ابحث عن منتج..."
              className="w-full h-12 pr-12 pl-4 bg-white border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald shadow-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button className="h-12 px-4 bg-white border border-gray-200 rounded-xl text-gray-600 flex items-center gap-2 hover:bg-gray-50 transition-all shadow-sm">
            <Filter size={20} />
            تصفية
          </button>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setShowPurchaseModal(true)}
            className="h-12 px-6 bg-navy text-white font-bold rounded-xl flex items-center gap-2 hover:bg-navy/90 transition-all shadow-lg shadow-navy/20"
          >
            <ShoppingBag size={20} />
            فاتورة شراء
          </button>
          <button 
            onClick={() => setShowImportModal(true)}
            className="h-12 px-6 bg-white border border-gray-200 text-navy font-bold rounded-xl flex items-center gap-2 hover:bg-gray-50 transition-all shadow-sm"
          >
            <Upload size={20} />
            استيراد CSV
          </button>
          <button 
            onClick={() => {
              setEditingProduct(null);
              setFormData({
                name: '',
                barcode: '',
                category_id: '',
                purchase_price: '',
                selling_price: '',
                stock_quantity: '',
                min_stock_level: ''
              });
              setShowAddModal(true);
            }}
            className="h-12 px-6 bg-emerald text-white font-bold rounded-xl flex items-center gap-2 hover:bg-emerald-600 transition-all shadow-lg shadow-emerald/20"
          >
            <Plus size={20} />
            إضافة منتج جديد
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-right">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="px-6 py-4 font-bold text-navy">المنتج</th>
              <th className="px-6 py-4 font-bold text-navy">الباركود</th>
              <th className="px-6 py-4 font-bold text-navy">التصنيف</th>
              <th className="px-6 py-4 font-bold text-navy">سعر الشراء</th>
              <th className="px-6 py-4 font-bold text-navy">سعر البيع</th>
              <th className="px-6 py-4 font-bold text-navy">المخزون</th>
              <th className="px-6 py-4 font-bold text-navy">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-gray-400">جاري التحميل...</td>
              </tr>
            ) : filteredProducts.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-gray-400">لا توجد منتجات</td>
              </tr>
            ) : (
              filteredProducts.map(product => (
                <tr key={product.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center text-navy">
                        <Package size={20} />
                      </div>
                      <span className="font-bold text-navy">{product.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-500 font-mono text-sm">{product.barcode}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded-md text-xs font-bold">
                      {product.category_name || 'عام'}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold text-navy">{product.purchase_price} {settings?.currency}</td>
                  <td className="px-6 py-4 font-bold text-emerald">{product.selling_price} {settings?.currency}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className={`font-bold ${product.stock_quantity <= product.min_stock_level ? 'text-red-500' : 'text-navy'}`}>
                        {product.stock_quantity}
                      </span>
                      {product.stock_quantity <= product.min_stock_level && (
                        <AlertTriangle size={16} className="text-red-500" />
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => handleEdit(product)}
                        className="p-2 text-navy hover:bg-navy/5 rounded-lg transition-colors"
                      >
                        <Edit2 size={18} />
                      </button>
                      <button 
                        onClick={() => setShowDeleteConfirm(product)}
                        className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AnimatePresence>
        {showPurchaseModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-navy text-white">
                <h2 className="text-xl font-bold font-tajawal">فاتورة شراء جديدة</h2>
                <button onClick={() => setShowPurchaseModal(false)} className="p-2 hover:bg-white/10 rounded-full">
                  <XIcon size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-hidden flex">
                {/* Product Selection */}
                <div className="w-1/3 border-l border-gray-100 p-6 overflow-auto bg-gray-50">
                  <h3 className="font-bold text-navy mb-4">اختر المنتجات</h3>
                  <div className="space-y-2">
                    {products.map(p => (
                      <button 
                        key={p.id}
                        onClick={() => addProductToPurchase(p)}
                        className="w-full p-3 bg-white border border-gray-100 rounded-xl text-right hover:border-emerald transition-all shadow-sm"
                      >
                        <p className="font-bold text-navy text-sm">{p.name}</p>
                        <p className="text-xs text-gray-400">{p.barcode}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Invoice Details */}
                <div className="flex-1 p-8 overflow-auto">
                  <form onSubmit={handlePurchaseSubmit} className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-2">المورد</label>
                        <select 
                          required
                          className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                          value={purchaseData.supplier_id}
                          onChange={(e) => setPurchaseData({ ...purchaseData, supplier_id: e.target.value })}
                        >
                          <option value="">اختر مورد</option>
                          {suppliers.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-2">المبلغ المدفوع (من الدرج)</label>
                        <input 
                          type="number"
                          step="0.01"
                          className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                          value={purchaseData.paid_amount}
                          onChange={(e) => setPurchaseData({ ...purchaseData, paid_amount: e.target.value })}
                          placeholder="0.00"
                        />
                      </div>
                    </div>

                    <div className="border border-gray-100 rounded-2xl overflow-hidden">
                      <table className="w-full text-right">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500">المنتج</th>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500">الكمية</th>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500">سعر الشراء</th>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500">الإجمالي</th>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {purchaseData.items.map((item, idx) => (
                            <tr key={idx}>
                              <td className="px-4 py-3 text-sm font-bold text-navy">{item.name}</td>
                              <td className="px-4 py-3">
                                <input 
                                  type="number"
                                  className="w-20 h-8 px-2 bg-gray-50 border border-gray-200 rounded-lg text-center"
                                  value={item.quantity}
                                  onChange={(e) => {
                                    const newItems = [...purchaseData.items];
                                    newItems[idx].quantity = parseInt(e.target.value) || 0;
                                    setPurchaseData({ ...purchaseData, items: newItems });
                                  }}
                                />
                              </td>
                              <td className="px-4 py-3">
                                <input 
                                  type="number"
                                  step="0.01"
                                  className="w-24 h-8 px-2 bg-gray-50 border border-gray-200 rounded-lg text-center"
                                  value={item.unit_price}
                                  onChange={(e) => {
                                    const newItems = [...purchaseData.items];
                                    newItems[idx].unit_price = parseFloat(e.target.value) || 0;
                                    setPurchaseData({ ...purchaseData, items: newItems });
                                  }}
                                />
                              </td>
                              <td className="px-4 py-3 text-sm font-bold text-navy">
                                {(item.quantity * item.unit_price).toFixed(2)}
                              </td>
                              <td className="px-4 py-3">
                                <button 
                                  type="button"
                                  onClick={() => {
                                    setPurchaseData({
                                      ...purchaseData,
                                      items: purchaseData.items.filter((_, i) => i !== idx)
                                    });
                                  }}
                                  className="p-1 text-red-400 hover:bg-red-50 rounded"
                                >
                                  <Trash size={16} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex items-center justify-between p-6 bg-gray-50 rounded-2xl">
                      <div>
                        <p className="text-gray-500 text-sm">إجمالي الفاتورة</p>
                        <p className="text-3xl font-black text-navy">
                          {purchaseData.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0).toFixed(2)} {settings?.currency}
                        </p>
                      </div>
                      <button 
                        type="submit"
                        className="px-12 py-4 bg-emerald text-white font-bold rounded-2xl shadow-xl shadow-emerald/20 hover:bg-emerald-600 transition-all"
                      >
                        حفظ الفاتورة
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {showDeleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-8 text-center"
            >
              <div className="w-20 h-20 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 size={40} />
              </div>
              <h2 className="text-2xl font-bold text-navy mb-2">تأكيد الحذف</h2>
              <p className="text-gray-500 mb-8">
                هل أنت متأكد من رغبتك في حذف المنتج <span className="font-bold text-navy">"{showDeleteConfirm.name}"</span>؟ لا يمكن التراجع عن هذا الإجراء.
              </p>
              <div className="flex gap-4">
                <button 
                  onClick={() => handleDelete(showDeleteConfirm.id)}
                  className="flex-1 py-4 bg-red-500 text-white font-bold rounded-2xl shadow-xl shadow-red-500/20 hover:bg-red-600 transition-all"
                >
                  نعم، احذف المنتج
                </button>
                <button 
                  onClick={() => setShowDeleteConfirm(null)}
                  className="flex-1 py-4 bg-gray-100 text-gray-600 font-bold rounded-2xl hover:bg-gray-200 transition-all"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showImportModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-navy text-white">
                <h2 className="text-xl font-bold font-tajawal">استيراد منتجات من CSV</h2>
                <button onClick={() => setShowImportModal(false)} className="p-2 hover:bg-white/10 rounded-full">
                  <XIcon size={24} />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <div className="text-center space-y-4">
                  <div className="w-16 h-16 bg-emerald/10 text-emerald rounded-full flex items-center justify-center mx-auto">
                    <FileText size={32} />
                  </div>
                  <p className="text-gray-500 text-sm">
                    يمكنك استيراد كميات كبيرة من المنتجات بسرعة باستخدام ملف CSV. يرجى التأكد من اتباع التنسيق الصحيح.
                  </p>
                  <button 
                    onClick={downloadTemplate}
                    className="text-emerald font-bold text-sm flex items-center justify-center gap-2 mx-auto hover:underline"
                  >
                    <Download size={16} />
                    تحميل نموذج CSV
                  </button>
                </div>

                <div className="pt-4">
                  <input 
                    type="file" 
                    accept=".csv" 
                    className="hidden" 
                    ref={fileInputRef}
                    onChange={handleImport}
                  />
                  <button 
                    disabled={importing}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-4 bg-navy text-white font-bold rounded-2xl shadow-xl shadow-navy/20 hover:bg-navy/90 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                    {importing ? (
                      <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <Upload size={24} />
                        اختيار ملف CSV
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-navy text-white">
                <h2 className="text-2xl font-bold font-tajawal">
                  {editingProduct ? 'تعديل منتج' : 'إضافة منتج جديد'}
                </h2>
                <button onClick={() => setShowAddModal(false)} className="p-2 hover:bg-white/10 rounded-full">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-gray-700 mb-2">اسم المنتج</label>
                    <input 
                      required
                      type="text"
                      className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">الباركود</label>
                    <input 
                      required
                      type="text"
                      className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                      value={formData.barcode}
                      onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">التصنيف</label>
                    <select 
                      className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                      value={formData.category_id}
                      onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                    >
                      <option value="">اختر تصنيف</option>
                      {categories.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">سعر الشراء</label>
                    <input 
                      required
                      type="number"
                      step="0.01"
                      className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                      value={formData.purchase_price}
                      onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">سعر البيع</label>
                    <input 
                      required
                      type="number"
                      step="0.01"
                      className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                      value={formData.selling_price}
                      onChange={(e) => setFormData({ ...formData, selling_price: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">الكمية الحالية</label>
                    <input 
                      required
                      type="number"
                      className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                      value={formData.stock_quantity}
                      onChange={(e) => setFormData({ ...formData, stock_quantity: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">الحد الأدنى للمخزون</label>
                    <input 
                      required
                      type="number"
                      className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                      value={formData.min_stock_level}
                      onChange={(e) => setFormData({ ...formData, min_stock_level: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex gap-4 pt-4">
                  <button 
                    type="submit"
                    className="flex-1 py-4 bg-emerald text-white font-bold rounded-2xl shadow-xl shadow-emerald/20 hover:bg-emerald-600 transition-all"
                  >
                    حفظ المنتج
                  </button>
                  <button 
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 py-4 bg-gray-100 text-gray-600 font-bold rounded-2xl hover:bg-gray-200 transition-all"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function X({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}
