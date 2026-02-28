import { useState, useEffect, useCallback } from 'react';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  Users, 
  Settings as SettingsIcon, 
  LogOut, 
  Menu, 
  X, 
  Search, 
  Plus, 
  Minus, 
  Trash2, 
  Printer, 
  Save, 
  History,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Banknote,
  AlertTriangle,
  Bell
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Product, Category, Customer, Settings, Shift, CartItem, PaymentMethod, User as UserType } from './types';

// Components
import Dashboard from './components/Dashboard';
import POS from './components/POS';
import Inventory from './components/Inventory';
import Customers from './components/Customers';
import Suppliers from './components/Suppliers';
import SettingsPage from './components/SettingsPage';
import ShiftManager from './components/ShiftManager';
import Login from './components/Login';

type View = 'dashboard' | 'pos' | 'inventory' | 'customers' | 'suppliers' | 'settings' | 'shifts';

export default function App() {
  const [user, setUser] = useState<UserType | null>(null);
  const [currentView, setCurrentView] = useState<View>('pos');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [currentShift, setCurrentShift] = useState<Shift | null>(null);
  const [loading, setLoading] = useState(true);
  const [showLowStockAlert, setShowLowStockAlert] = useState(false);
  const [lowStockCount, setLowStockCount] = useState(0);

  const fetchData = useCallback(async () => {
    try {
      const [settingsRes, shiftRes, productsRes] = await Promise.all([
        fetch('/api/settings'),
        fetch('/api/shifts/current'),
        fetch('/api/products')
      ]);
      
      const settingsData = await settingsRes.json();
      const shiftData = await shiftRes.json();
      const productsData = await productsRes.json();
      
      setSettings(settingsData);
      setCurrentShift(shiftData);

      const lowStock = productsData.filter((p: Product) => p.stock_quantity <= p.min_stock_level);
      if (lowStock.length > 0) {
        setLowStockCount(lowStock.length);
        setShowLowStockAlert(true);
      }
    } catch (error) {
      console.error("Error fetching initial data:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-navy text-white">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-emerald border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <h1 className="text-2xl font-bold font-tajawal">WAI Stock Manager</h1>
          <p className="text-gray-400 mt-2">جاري تحميل النظام...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  const navItems = [
    { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard, roles: ['admin'] },
    { id: 'pos', label: 'نقطة البيع', icon: ShoppingCart, roles: ['admin', 'cashier'] },
    { id: 'inventory', label: 'المخزن', icon: Package, roles: ['admin'] },
    { id: 'customers', label: 'العملاء', icon: Users, roles: ['admin'] },
    { id: 'suppliers', label: 'الموردين', icon: Users, roles: ['admin'] },
    { id: 'shifts', label: 'الورديات', icon: History, roles: ['admin', 'cashier'] },
    { id: 'settings', label: 'الإعدادات', icon: SettingsIcon, roles: ['admin'] },
  ].filter(item => item.roles.includes(user.role));

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden font-sans">
      {/* Sidebar */}
      <motion.aside 
        initial={false}
        animate={{ width: sidebarOpen ? 260 : 80 }}
        className="bg-navy text-white flex flex-col z-30 relative shadow-2xl"
      >
        <div className="p-6 flex items-center justify-between">
          {sidebarOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2"
            >
              <div className="w-8 h-8 bg-emerald rounded-lg flex items-center justify-center">
                <span className="font-bold text-white">W</span>
              </div>
              <span className="font-bold text-lg tracking-tight font-tajawal">WAI Stock</span>
            </motion.div>
          )}
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1 hover:bg-white/10 rounded-md transition-colors"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1 mt-4">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setCurrentView(item.id as View)}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 ${
                currentView === item.id 
                  ? 'bg-emerald text-white shadow-lg shadow-emerald/20' 
                  : 'text-gray-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <item.icon size={22} className={currentView === item.id ? 'text-white' : ''} />
              {sidebarOpen && <span className="font-medium">{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10">
          <button 
            onClick={() => setUser(null)}
            className="w-full flex items-center gap-3 px-3 py-3 text-gray-400 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-all"
          >
            <LogOut size={22} />
            {sidebarOpen && <span className="font-medium">تسجيل الخروج</span>}
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Global Low Stock Alert Banner */}
        <AnimatePresence>
          {showLowStockAlert && (
            <motion.div
              initial={{ y: -100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -100, opacity: 0 }}
              className="absolute top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-lg"
            >
              <div className="bg-red-600 text-white p-4 rounded-2xl shadow-2xl flex items-center justify-between gap-4 border border-red-500">
                <div className="flex items-center gap-3">
                  <div className="bg-white/20 p-2 rounded-xl">
                    <AlertTriangle size={24} />
                  </div>
                  <div>
                    <h4 className="font-bold font-tajawal">تنبيه المخزون</h4>
                    <p className="text-sm text-red-100">يوجد {lowStockCount} منتجات قاربت على النفاد!</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => {
                      setCurrentView('inventory');
                      setShowLowStockAlert(false);
                    }}
                    className="px-4 py-2 bg-white text-red-600 text-sm font-bold rounded-xl hover:bg-red-50 transition-colors"
                  >
                    عرض المخزن
                  </button>
                  <button 
                    onClick={() => setShowLowStockAlert(false)}
                    className="p-2 hover:bg-white/10 rounded-xl transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-8 shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-bold text-navy font-tajawal">
              {navItems.find(i => i.id === currentView)?.label}
            </h2>
            {currentShift ? (
              <div className="flex items-center gap-2 px-3 py-1 bg-emerald/10 text-emerald rounded-full text-sm font-medium">
                <div className="w-2 h-2 bg-emerald rounded-full animate-pulse"></div>
                وردية مفتوحة #{currentShift.id}
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1 bg-red-100 text-red-600 rounded-full text-sm font-medium">
                <AlertCircle size={14} />
                لا توجد وردية مفتوحة
              </div>
            )}
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-sm font-bold text-navy">{user.username} ({user.role === 'admin' ? 'مدير' : 'كاشير'})</p>
              <p className="text-xs text-gray-500">{new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
            </div>
            <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-navy font-bold border border-gray-200">
              {user.username[0].toUpperCase()}
            </div>
          </div>
        </header>

        {/* View Container */}
        <div className="flex-1 overflow-auto p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              {currentView === 'dashboard' && <Dashboard />}
              {currentView === 'pos' && (
                <POS 
                  settings={settings} 
                  currentShift={currentShift} 
                  onOpenShift={() => setCurrentView('shifts')}
                />
              )}
              {currentView === 'inventory' && <Inventory settings={settings} currentShift={currentShift} />}
              {currentView === 'customers' && <Customers currentShift={currentShift} />}
              {currentView === 'suppliers' && <Suppliers currentShift={currentShift} />}
              {currentView === 'settings' && <SettingsPage settings={settings} onUpdate={fetchData} />}
              {currentView === 'shifts' && <ShiftManager user={user} currentShift={currentShift} onUpdate={fetchData} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
