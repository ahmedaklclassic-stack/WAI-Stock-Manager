import { useState, useEffect } from 'react';
import { TrendingUp, ShoppingBag, Users, AlertCircle, ArrowUpRight, ArrowDownRight, Package, AlertTriangle, Banknote } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Product } from '../types';

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalSales: 0,
    salesCount: 0,
    customerCount: 0,
    lowStockCount: 0,
    receivable: 0,
    payable: 0,
    managerBalance: 0
  });
  const [lowStockProducts, setLowStockProducts] = useState<Product[]>([]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [salesRes, customersRes, productsRes, financialRes, settingsRes] = await Promise.all([
          fetch('/api/reports/daily'),
          fetch('/api/customers'),
          fetch('/api/products'),
          fetch('/api/stats/financial'),
          fetch('/api/settings')
        ]);
        
        const salesData = await salesRes.json();
        const customersData = await customersRes.json();
        const productsData = await productsRes.json();
        const financialData = await financialRes.json();
        const settingsData = await settingsRes.json();
        const lowStock = productsData.filter((p: any) => p.stock_quantity <= p.min_stock_level);
        
        const today = new Date().toISOString().split('T')[0];
        const todaySales = salesData.find((s: any) => s.date === today);
        
        setStats({
          totalSales: todaySales?.total || 0,
          salesCount: todaySales?.count || 0,
          customerCount: customersData.length,
          lowStockCount: lowStock.length,
          receivable: financialData.receivable,
          payable: financialData.payable,
          managerBalance: parseFloat(settingsData.manager_balance) || 0
        });
        setLowStockProducts(lowStock);
      } catch (error) {
        console.error(error);
      }
    };
    fetchStats();
  }, []);

  const cards = [
    { label: 'مبيعات اليوم', value: stats.totalSales.toFixed(2), icon: TrendingUp, color: 'emerald', trend: '+12%' },
    { label: 'رصيد درج المدير', value: stats.managerBalance.toFixed(2), icon: Banknote, color: 'purple', trend: 'نقدي' },
    { label: 'ديون لنا (عملاء)', value: stats.receivable.toFixed(2), icon: Users, color: 'blue', trend: 'مستحق' },
    { label: 'ديون علينا (موردين)', value: stats.payable.toFixed(2), icon: AlertCircle, color: 'red', trend: 'واجب السداد' },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, i) => (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            key={card.label}
            className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm hover:shadow-md transition-all"
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-2xl bg-${card.color}-100 text-${card.color}-600`}>
                <card.icon size={24} />
              </div>
              <span className={`text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1 ${card.trend.startsWith('+') ? 'bg-emerald/10 text-emerald' : 'bg-red-100 text-red-600'}`}>
                {card.trend.startsWith('+') ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                {card.trend}
              </span>
            </div>
            <p className="text-gray-500 text-sm font-medium">{card.label}</p>
            <h3 className="text-2xl font-black text-navy mt-1">{card.value}</h3>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {lowStockProducts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-red-50 border border-red-100 rounded-3xl p-6 overflow-hidden"
          >
            <div className="flex items-center gap-3 mb-4 text-red-600">
              <AlertTriangle size={24} />
              <h3 className="text-lg font-bold">تنبيه: منتجات قاربت على النفاد</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {lowStockProducts.map(product => (
                <div key={product.id} className="bg-white p-4 rounded-2xl border border-red-100 flex items-center justify-between shadow-sm">
                  <div>
                    <p className="font-bold text-navy text-sm">{product.name}</p>
                    <p className="text-xs text-gray-400">الباركود: {product.barcode}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-500">المتبقي</p>
                    <p className="text-lg font-black text-red-600">{product.stock_quantity}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-3xl border border-gray-200 shadow-sm">
          <h3 className="text-xl font-bold text-navy mb-6">أداء المبيعات الأسبوعي</h3>
          <div className="h-64 flex items-end justify-between gap-4">
            {[40, 70, 45, 90, 65, 80, 50].map((h, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-2">
                <motion.div 
                  initial={{ height: 0 }}
                  animate={{ height: `${h}%` }}
                  className="w-full bg-emerald/20 rounded-t-xl relative group"
                >
                  <div className="absolute inset-0 bg-emerald rounded-t-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                </motion.div>
                <span className="text-xs text-gray-400 font-bold">يوم {i+1}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-8 rounded-3xl border border-gray-200 shadow-sm">
          <h3 className="text-xl font-bold text-navy mb-6">أكثر المنتجات مبيعاً</h3>
          <div className="space-y-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center font-bold text-navy shadow-sm">
                    {i}
                  </div>
                  <div>
                    <p className="font-bold text-navy">منتج تجريبي رقم {i}</p>
                    <p className="text-xs text-gray-400">تم بيع 120 قطعة</p>
                  </div>
                </div>
                <span className="font-bold text-emerald">+2,400 EGP</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
