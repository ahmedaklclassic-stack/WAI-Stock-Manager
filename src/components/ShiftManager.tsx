import { useState, useEffect } from 'react';
import { History, Play, Square, Banknote, Calendar, Clock, TrendingUp, ShoppingBag, AlertCircle } from 'lucide-react';
import { Product, Shift, User } from '../types';
import { motion } from 'motion/react';

interface ShiftManagerProps {
  user: User;
  currentShift: Shift | null;
  onUpdate: () => void;
}

interface ShiftSummary {
  sales_cash: number;
  sales_visa: number;
  purchases_cash: number;
  customer_payments: number;
  supplier_payments: number;
}

export default function ShiftManager({ user, currentShift, onUpdate }: ShiftManagerProps) {
  const [initialCash, setInitialCash] = useState('');
  const [actualCash, setActualCash] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [summary, setSummary] = useState<ShiftSummary | null>(null);
  const [previousShifts, setPreviousShifts] = useState<Shift[]>([]);

  const fetchPreviousShifts = async () => {
    const res = await fetch('/api/shifts/history');
    const data = await res.json();
    setPreviousShifts(data);
  };

  useEffect(() => {
    fetchPreviousShifts();
  }, []);

  useEffect(() => {
    if (currentShift) {
      fetch(`/api/shifts/${currentShift.id}/summary`)
        .then(res => res.json())
        .then(data => setSummary(data));
    }
  }, [currentShift]);

  const handleOpenShift = async () => {
    if (!initialCash) return;
    setIsProcessing(true);
    try {
      const res = await fetch('/api/shifts/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          initial_cash: parseFloat(initialCash),
          user_id: user.id
        })
      });
      if (res.ok) {
        onUpdate();
        setInitialCash('');
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCloseShift = async () => {
    if (!actualCash || !currentShift) return;
    setIsProcessing(true);
    try {
      const res = await fetch('/api/shifts/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: currentShift.id, actual_cash: parseFloat(actualCash) })
      });
      if (res.ok) {
        onUpdate();
        fetchPreviousShifts();
        setActualCash('');
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {!currentShift ? (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-12 rounded-3xl border border-gray-200 shadow-sm text-center"
        >
          <div className="w-20 h-20 bg-emerald/10 text-emerald rounded-full flex items-center justify-center mx-auto mb-6">
            <Play size={40} />
          </div>
          <h2 className="text-2xl font-bold text-navy mb-2">بدء وردية جديدة</h2>
          <p className="text-gray-500 mb-8">أدخل المبلغ النقدي الموجود في الدرج لبدء العمل</p>
          
          <div className="max-w-xs mx-auto space-y-4">
            <div className="relative">
              <Banknote className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
              <input 
                type="number"
                placeholder="المبلغ الافتتاحي"
                className="w-full h-14 pr-12 pl-4 bg-gray-50 border border-gray-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald text-center text-xl font-bold"
                value={initialCash}
                onChange={e => setInitialCash(e.target.value)}
              />
            </div>
            <button 
              disabled={!initialCash || isProcessing}
              onClick={handleOpenShift}
              className="w-full py-4 bg-emerald text-white font-bold rounded-2xl shadow-xl shadow-emerald/20 hover:bg-emerald-600 transition-all disabled:opacity-50"
            >
              فتح الوردية الآن
            </button>
          </div>
        </motion.div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden"
        >
          <div className="p-8 bg-navy text-white flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold font-tajawal">الوردية الحالية # {currentShift.id}</h2>
              <div className="flex items-center gap-4 mt-2 text-gray-400">
                <div className="flex items-center gap-2">
                  <Calendar size={16} />
                  <span>{new Date(currentShift.start_time).toLocaleDateString('ar-EG')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock size={16} />
                  <span>{new Date(currentShift.start_time).toLocaleTimeString('ar-EG')}</span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-gray-400 text-sm">المبلغ الافتتاحي</p>
              <p className="text-3xl font-black text-emerald">{currentShift.initial_cash.toFixed(2)}</p>
            </div>
          </div>

          <div className="p-8 grid grid-cols-3 gap-6 border-b border-gray-100 bg-gray-50">
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 text-emerald mb-2">
                <TrendingUp size={20} />
                <span className="text-sm font-bold">مبيعات كاش</span>
              </div>
              <p className="text-2xl font-black text-navy">{summary?.sales_cash.toFixed(2) || '0.00'}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 text-blue-500 mb-2">
                <ShoppingBag size={20} />
                <span className="text-sm font-bold">مشتريات كاش</span>
              </div>
              <p className="text-2xl font-black text-navy">{summary?.purchases_cash.toFixed(2) || '0.00'}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 text-orange-500 mb-2">
                <AlertCircle size={20} />
                <span className="text-sm font-bold">المتوقع في الدرج</span>
              </div>
              <p className="text-2xl font-black text-navy">
                {(
                  currentShift.initial_cash + 
                  (summary?.sales_cash || 0) + 
                  (summary?.customer_payments || 0) - 
                  (summary?.purchases_cash || 0) - 
                  (summary?.supplier_payments || 0)
                ).toFixed(2)}
              </p>
            </div>
          </div>

          <div className="p-12 text-center max-w-md mx-auto space-y-8">
            <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <Square size={40} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-navy mb-2">إغلاق الوردية</h3>
              <p className="text-gray-500">قم بجرد النقدية في الدرج وأدخل المبلغ النهائي لإغلاق الوردية</p>
            </div>

            <div className="space-y-4">
              <div className="relative">
                <Banknote className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input 
                  type="number"
                  placeholder="المبلغ الفعلي في الدرج"
                  className="w-full h-14 pr-12 pl-4 bg-gray-50 border border-gray-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald text-center text-xl font-bold"
                  value={actualCash}
                  onChange={e => setActualCash(e.target.value)}
                />
              </div>
              <button 
                disabled={!actualCash || isProcessing}
                onClick={handleCloseShift}
                className="w-full py-4 bg-red-500 text-white font-bold rounded-2xl shadow-xl shadow-red-500/20 hover:bg-red-600 transition-all disabled:opacity-50"
              >
                إغلاق الوردية وتسوية الحسابات
              </button>
            </div>
          </div>
        </motion.div>
      )}

      <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex items-center gap-3">
          <History size={24} className="text-navy" />
          <h3 className="text-xl font-bold text-navy">سجل الورديات السابقة</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead className="bg-gray-50 text-gray-500 text-xs font-bold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">رقم الوردية</th>
                <th className="px-6 py-4">المستخدم</th>
                <th className="px-6 py-4">البداية</th>
                <th className="px-6 py-4">النهاية</th>
                <th className="px-6 py-4">الافتتاحي</th>
                <th className="px-6 py-4">المتوقع</th>
                <th className="px-6 py-4">الفعلي</th>
                <th className="px-6 py-4">العجز/الزيادة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {previousShifts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-400">
                    لا توجد ورديات سابقة
                  </td>
                </tr>
              ) : (
                previousShifts.map(shift => (
                  <tr key={shift.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-bold text-navy">#{shift.id}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{(shift as any).username || 'غير معروف'}</td>
                    <td className="px-6 py-4 text-xs text-gray-500">
                      {new Date(shift.start_time).toLocaleString('ar-EG')}
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-500">
                      {shift.end_time ? new Date(shift.end_time).toLocaleString('ar-EG') : '-'}
                    </td>
                    <td className="px-6 py-4 font-bold text-navy">{shift.initial_cash.toFixed(2)}</td>
                    <td className="px-6 py-4 font-bold text-navy">{shift.expected_cash.toFixed(2)}</td>
                    <td className="px-6 py-4 font-bold text-navy">{shift.actual_cash?.toFixed(2) || '-'}</td>
                    <td className={`px-6 py-4 font-bold ${shift.difference < 0 ? 'text-red-500' : (shift.difference > 0 ? 'text-emerald' : 'text-gray-400')}`}>
                      {shift.difference.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
