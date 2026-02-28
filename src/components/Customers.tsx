import React, { useState, useEffect } from 'react';
import { Users, UserPlus, Search, Phone, Mail, MapPin, Banknote, History } from 'lucide-react';
import { Customer, Shift } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface CustomersProps {
  currentShift: Shift | null;
}

export default function Customers({ currentShift }: CustomersProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPayModal, setShowPayModal] = useState<Customer | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState<Customer | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', address: '' });
  const [paymentAmount, setPaymentAmount] = useState('');

  const fetchCustomers = async () => {
    const res = await fetch('/api/customers');
    setCustomers(await res.json());
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    if (res.ok) {
      setShowAddModal(false);
      setFormData({ name: '', phone: '', email: '', address: '' });
      fetchCustomers();
    }
  };

  const fetchHistory = async (customer: Customer) => {
    const res = await fetch(`/api/transactions/customer/${customer.id}`);
    setHistory(await res.json());
    setShowHistoryModal(customer);
  };

  const handlePayment = async () => {
    if (!showPayModal || !paymentAmount) return;
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shift_id: currentShift?.id,
        entity_type: 'customer',
        entity_id: showPayModal.id,
        amount: parseFloat(paymentAmount),
        description: 'سداد ديون نقدي مباشر من العميل'
      })
    });
    if (res.ok) {
      setShowPayModal(null);
      setPaymentAmount('');
      fetchCustomers();
    }
  };

  const filtered = customers.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    c.phone.includes(searchQuery)
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="ابحث عن عميل..."
            className="w-full h-12 pr-12 pl-4 bg-white border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald shadow-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <button 
          onClick={() => setShowAddModal(true)}
          className="h-12 px-6 bg-emerald text-white font-bold rounded-xl flex items-center gap-2 hover:bg-emerald-600 transition-all shadow-lg shadow-emerald/20"
        >
          <UserPlus size={20} />
          إضافة عميل جديد
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map(customer => (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            key={customer.id}
            className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm hover:shadow-md transition-all"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-navy text-white rounded-2xl flex items-center justify-center font-bold text-xl">
                  {customer.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-navy text-lg">{customer.name}</h3>
                  <p className="text-xs text-gray-400">عميل نشط</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-400">الرصيد الحالي</p>
                <p className={`font-black text-lg ${customer.balance > 0 ? 'text-red-500' : 'text-emerald'}`}>
                  {customer.balance.toFixed(2)}
                </p>
              </div>
            </div>
            
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-gray-600">
                <Phone size={16} className="text-emerald" />
                <span className="text-sm">{customer.phone || 'لا يوجد رقم'}</span>
              </div>
              <div className="flex items-center gap-3 text-gray-600">
                <MapPin size={16} className="text-emerald" />
                <span className="text-sm">{customer.address || 'لا يوجد عنوان'}</span>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-gray-50 flex gap-2">
              <button 
                onClick={() => setShowPayModal(customer)}
                className="flex-1 py-2 bg-emerald text-white font-bold rounded-xl hover:bg-emerald-600 transition-all text-sm flex items-center justify-center gap-2"
              >
                <Banknote size={16} />
                سداد مبلغ
              </button>
              <button 
                onClick={() => fetchHistory(customer)}
                className="flex-1 py-2 bg-gray-50 text-navy font-bold rounded-xl hover:bg-gray-100 transition-all text-sm flex items-center justify-center gap-2"
              >
                <History size={16} />
                السجل
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm">
            <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-8">
              <h2 className="text-2xl font-bold text-navy mb-6">إضافة عميل جديد</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">الاسم</label>
                  <input required className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">رقم الهاتف</label>
                  <input className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">البريد الإلكتروني</label>
                  <input className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">العنوان</label>
                  <input className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none" value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} />
                </div>
                <div className="flex gap-3 pt-4">
                  <button type="submit" className="flex-1 py-3 bg-emerald text-white font-bold rounded-xl">حفظ</button>
                  <button type="button" onClick={() => setShowAddModal(false)} className="flex-1 py-3 bg-gray-100 text-gray-600 font-bold rounded-xl">إلغاء</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showPayModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm">
            <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-8">
              <h2 className="text-2xl font-bold text-navy mb-2">سداد من العميل</h2>
              <p className="text-gray-500 mb-6">العميل: {showPayModal.name}</p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">المبلغ المدفوع</label>
                  <input 
                    type="number" 
                    className="w-full h-14 px-4 bg-gray-50 border border-gray-200 rounded-2xl outline-none text-center text-2xl font-bold" 
                    value={paymentAmount} 
                    onChange={e => setPaymentAmount(e.target.value)} 
                    placeholder="0.00"
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <button onClick={handlePayment} className="flex-1 py-4 bg-emerald text-white font-bold rounded-2xl shadow-xl shadow-emerald/20">تأكيد السداد</button>
                  <button onClick={() => setShowPayModal(null)} className="flex-1 py-4 bg-gray-100 text-gray-600 font-bold rounded-2xl">إلغاء</button>
                </div>
              </div>
            </div>
          </div>
        )}
        {showHistoryModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm">
            <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-navy text-white">
                <h2 className="text-xl font-bold font-tajawal">سجل حركات العميل: {showHistoryModal.name}</h2>
                <button onClick={() => setShowHistoryModal(null)} className="p-2 hover:bg-white/10 rounded-full">
                  <XIcon size={24} />
                </button>
              </div>
              <div className="flex-1 overflow-auto p-6">
                <table className="w-full text-right">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-xs font-bold text-gray-500">التاريخ</th>
                      <th className="px-4 py-3 text-xs font-bold text-gray-500">النوع</th>
                      <th className="px-4 py-3 text-xs font-bold text-gray-500">البيان</th>
                      <th className="px-4 py-3 text-xs font-bold text-gray-500">المبلغ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {history.map((h, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-3 text-sm text-gray-500">{new Date(h.created_at).toLocaleString('ar-EG')}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-md text-xs font-bold ${
                            h.type === 'payment' ? 'bg-emerald/10 text-emerald' : 'bg-blue-100 text-blue-600'
                          }`}>
                            {h.type === 'payment' ? 'سداد' : 'فاتورة'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-navy">{h.description}</td>
                        <td className="px-4 py-3 text-sm font-bold text-navy">{h.amount.toFixed(2)}</td>
                      </tr>
                    ))}
                    {history.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-gray-400">لا توجد حركات مسجلة</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function XIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}
