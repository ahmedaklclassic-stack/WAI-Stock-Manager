import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, Plus, Minus, Trash2, CreditCard, Banknote, UserPlus, Calculator, X, AlertCircle, ShoppingCart, CheckCircle2, Printer } from 'lucide-react';
import { Product, Settings, Shift, CartItem, PaymentMethod, Customer } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface POSProps {
  settings: Settings | null;
  currentShift: Shift | null;
  onOpenShift: () => void;
}

export default function POS({ settings, currentShift, onOpenShift }: POSProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashReceived, setCashReceived] = useState<string>('');
  const [showCheckout, setShowCheckout] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const fetchProducts = useCallback(async () => {
    const res = await fetch('/api/products');
    const data = await res.json();
    setProducts(data);
    setFilteredProducts(data);
  }, []);

  const fetchCustomers = useCallback(async () => {
    const res = await fetch('/api/customers');
    const data = await res.json();
    setCustomers(data);
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchCustomers();
  }, [fetchProducts, fetchCustomers]);

  useEffect(() => {
    const filtered = products.filter(p => 
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      p.barcode.includes(searchQuery)
    );
    setFilteredProducts(filtered);
  }, [searchQuery, products]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'F3') {
        e.preventDefault();
        setCart([]);
        setSelectedCustomer(null);
      }
      if (e.key === 'F12') {
        e.preventDefault();
        if (cart.length > 0) setShowCheckout(true);
      }
      if (e.key === 'Escape') {
        setShowCheckout(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart]);

  const addToCart = (product: Product) => {
    if (product.stock_quantity <= 0) {
      alert("المنتج غير متوفر في المخزن");
      return;
    }
    
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item => 
          item.product.id === product.id 
            ? { ...item, quantity: item.quantity + 1 } 
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setSearchQuery('');
  };

  const updateQuantity = (productId: number, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        const newQty = Math.max(1, item.quantity + delta);
        if (newQty > item.product.stock_quantity) {
          alert("الكمية المطلوبة أكبر من المتوفر");
          return item;
        }
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const removeFromCart = (productId: number) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.product.selling_price * item.quantity), 0);
  const taxRate = settings?.tax_enabled === 'true' ? parseFloat(settings.tax_rate) : 0;
  const taxAmount = subtotal * (taxRate / 100);
  const total = subtotal + taxAmount;
  const change = parseFloat(cashReceived) ? parseFloat(cashReceived) - total : 0;

  const handleCheckout = async () => {
    if (!currentShift) {
      alert("يرجى فتح وردية أولاً");
      return;
    }

    setIsProcessing(true);
    try {
      const cashPaid = paymentMethod === 'cash' ? parseFloat(cashReceived) || total : (paymentMethod === 'mixed' ? parseFloat(cashReceived) : 0);
      const visaPaid = paymentMethod === 'visa' ? total : (paymentMethod === 'mixed' ? total - parseFloat(cashReceived) : 0);
      const totalPaid = cashPaid + visaPaid;
      const debtAmount = total - totalPaid;

      if (!selectedCustomer && debtAmount > 0) {
        alert("لا يسمح بالبيع الآجل للعملاء غير المسجلين. يرجى دفع المبلغ كاملاً.");
        setIsProcessing(false);
        return;
      }

      const saleData = {
        shift_id: currentShift.id,
        customer_id: selectedCustomer?.id || null,
        total_amount: total,
        tax_amount: taxAmount,
        discount_amount: 0,
        payment_method: paymentMethod,
        cash_paid: cashPaid,
        visa_paid: visaPaid,
        items: cart.map(item => ({
          product_id: item.product.id,
          quantity: item.quantity,
          unit_price: item.product.selling_price
        }))
      };

      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(saleData)
      });

      if (res.ok) {
        setCart([]);
        setSelectedCustomer(null);
        setShowCheckout(false);
        setCashReceived('');
        fetchProducts();
        alert("تمت عملية البيع بنجاح");
      }
    } catch (error) {
      console.error(error);
      alert("حدث خطأ أثناء إتمام العملية");
    } finally {
      setIsProcessing(false);
    }
  };

  if (!currentShift) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-white rounded-2xl shadow-sm border border-gray-200 p-12">
        <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6">
          <AlertCircle size={40} />
        </div>
        <h2 className="text-2xl font-bold text-navy mb-2">الوردية مغلقة</h2>
        <p className="text-gray-500 mb-8 text-center max-w-md">يجب فتح وردية جديدة لبدء عمليات البيع. يمكنك إدارة الورديات من القائمة الجانبية.</p>
        <button 
          onClick={onOpenShift}
          className="px-8 py-3 bg-emerald text-white font-bold rounded-xl hover:bg-emerald-600 transition-all shadow-lg shadow-emerald/20"
        >
          فتح وردية جديدة
        </button>
      </div>
    );
  }

  return (
    <div className="h-full flex gap-6">
      {/* Products Area */}
      <div className="flex-1 flex flex-col gap-4">
        <div className="relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="ابحث عن منتج بالاسم أو الباركود... (F1)"
            className="w-full h-14 pr-12 pl-4 bg-white border border-gray-200 rounded-2xl focus:ring-2 focus:ring-emerald focus:border-transparent outline-none text-lg shadow-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex-1 overflow-auto grid grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4 content-start">
          {filteredProducts.map(product => (
            <motion.button
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.98 }}
              key={product.id}
              onClick={() => addToCart(product)}
              className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-all text-right flex flex-col h-40"
            >
              <div className="flex-1">
                <span className="text-xs font-bold text-emerald bg-emerald/10 px-2 py-1 rounded-md mb-2 inline-block">
                  {product.category_name || 'عام'}
                </span>
                <h3 className="font-bold text-navy text-lg line-clamp-2">{product.name}</h3>
                <p className="text-xs text-gray-400 mt-1">{product.barcode}</p>
              </div>
              <div className="flex items-center justify-between mt-auto pt-4 border-t border-gray-50">
                <span className="text-xl font-bold text-navy">
                  {product.selling_price} <span className="text-xs font-normal text-gray-500">{settings?.currency}</span>
                </span>
                <span className={`text-xs px-2 py-1 rounded-full ${product.stock_quantity < 10 ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-600'}`}>
                  المخزون: {product.stock_quantity}
                </span>
              </div>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Cart Area */}
      <div className="w-[450px] bg-white rounded-3xl border border-gray-200 shadow-xl flex flex-col overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-navy text-white">
          <div className="flex items-center gap-3">
            <ShoppingCart size={24} className="text-emerald" />
            <h2 className="text-xl font-bold font-tajawal">سلة المشتريات</h2>
          </div>
          <span className="bg-emerald text-white text-xs font-bold px-2 py-1 rounded-full">
            {cart.length} أصناف
          </span>
        </div>

        <div className="flex-1 overflow-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-50">
              <ShoppingCart size={64} className="mb-4" />
              <p className="text-lg font-medium">السلة فارغة</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.product.id} className="bg-gray-50 p-4 rounded-2xl flex items-center gap-4 border border-gray-100">
                <div className="flex-1">
                  <h4 className="font-bold text-navy text-sm">{item.product.name}</h4>
                  <p className="text-xs text-emerald font-bold mt-1">
                    {item.product.selling_price} {settings?.currency}
                  </p>
                </div>
                <div className="flex items-center gap-2 bg-white rounded-xl border border-gray-200 p-1">
                  <button 
                    onClick={() => updateQuantity(item.product.id, -1)}
                    className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded-lg text-gray-500"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="w-8 text-center font-bold text-navy">{item.quantity}</span>
                  <button 
                    onClick={() => updateQuantity(item.product.id, 1)}
                    className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded-lg text-gray-500"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <button 
                  onClick={() => removeFromCart(item.product.id)}
                  className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="p-6 bg-gray-50 border-t border-gray-200 space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between text-gray-500">
              <span>المجموع الفرعي</span>
              <span>{subtotal.toFixed(2)} {settings?.currency}</span>
            </div>
            {settings?.tax_enabled === 'true' && (
              <div className="flex justify-between text-gray-500">
                <span>الضريبة ({settings.tax_rate}%)</span>
                <span>{taxAmount.toFixed(2)} {settings?.currency}</span>
              </div>
            )}
            <div className="flex justify-between text-2xl font-bold text-navy pt-2 border-t border-gray-200">
              <span>الإجمالي</span>
              <span className="text-emerald">{total.toFixed(2)} {settings?.currency}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button 
              onClick={() => setCart([])}
              className="py-3 px-4 border border-gray-300 text-gray-600 font-bold rounded-xl hover:bg-gray-100 transition-all flex items-center justify-center gap-2"
            >
              <Trash2 size={18} />
              إلغاء (F3)
            </button>
            <button 
              disabled={cart.length === 0}
              onClick={() => setShowCheckout(true)}
              className="py-3 px-4 bg-emerald text-white font-bold rounded-xl hover:bg-emerald-600 transition-all shadow-lg shadow-emerald/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 size={18} />
              دفع (F12)
            </button>
          </div>
        </div>
      </div>

      {/* Checkout Modal */}
      <AnimatePresence>
        {showCheckout && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-navy text-white">
                <h2 className="text-2xl font-bold font-tajawal">إتمام عملية الدفع</h2>
                <button onClick={() => setShowCheckout(false)} className="p-2 hover:bg-white/10 rounded-full">
                  <X size={24} />
                </button>
              </div>

              <div className="p-8 grid grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-3">طريقة الدفع</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button 
                        onClick={() => setPaymentMethod('cash')}
                        className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all ${paymentMethod === 'cash' ? 'border-emerald bg-emerald/5 text-emerald' : 'border-gray-100 text-gray-400 hover:border-gray-200'}`}
                      >
                        <Banknote size={32} />
                        <span className="font-bold">نقدي</span>
                      </button>
                      <button 
                        onClick={() => setPaymentMethod('visa')}
                        className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all ${paymentMethod === 'visa' ? 'border-emerald bg-emerald/5 text-emerald' : 'border-gray-100 text-gray-400 hover:border-gray-200'}`}
                      >
                        <CreditCard size={32} />
                        <span className="font-bold">فيزا</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">العميل (اختياري)</label>
                    <select 
                      className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                      value={selectedCustomer?.id || ''}
                      onChange={(e) => {
                        const customer = customers.find(c => c.id === parseInt(e.target.value));
                        setSelectedCustomer(customer || null);
                      }}
                    >
                      <option value="">عميل نقدي</option>
                      {customers.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="bg-gray-50 p-6 rounded-3xl space-y-6">
                  <div className="text-center">
                    <p className="text-gray-500 text-sm mb-1">المبلغ المطلوب</p>
                    <p className="text-4xl font-black text-navy">{total.toFixed(2)} <span className="text-xl font-normal">{settings?.currency}</span></p>
                  </div>

                  {paymentMethod === 'cash' && (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-500 mb-1">المبلغ المدفوع</label>
                        <input 
                          autoFocus
                          type="number"
                          className="w-full h-14 px-4 text-2xl font-bold text-center bg-white border border-gray-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald"
                          placeholder="0.00"
                          value={cashReceived}
                          onChange={(e) => setCashReceived(e.target.value)}
                        />
                      </div>
                      <div className="flex justify-between items-center p-4 bg-white rounded-2xl border border-gray-200">
                        <span className="text-gray-500 font-bold">
                          {change >= 0 ? 'المتبقي (الفكة)' : 'المتبقي (دين على العميل)'}
                        </span>
                        <span className={`text-2xl font-bold ${change >= 0 ? 'text-emerald' : 'text-red-500'}`}>
                          {Math.abs(change).toFixed(2)}
                        </span>
                      </div>
                      {change < 0 && !selectedCustomer && (
                        <p className="text-xs text-red-500 text-center font-bold">يجب اختيار عميل لتسجيل الدين</p>
                      )}
                    </div>
                  )}

                  <button 
                    disabled={isProcessing || (paymentMethod === 'cash' && (!cashReceived || (change < 0 && !selectedCustomer)))}
                    onClick={handleCheckout}
                    className="w-full py-4 bg-emerald text-white text-xl font-bold rounded-2xl shadow-xl shadow-emerald/20 hover:bg-emerald-600 transition-all disabled:opacity-50 flex items-center justify-center gap-3"
                  >
                    {isProcessing ? (
                      <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <Printer size={24} />
                        تأكيد وطباعة
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
