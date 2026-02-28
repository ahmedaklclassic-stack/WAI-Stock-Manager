import React, { useState } from 'react';
import { Save, Globe, DollarSign, Percent, Store } from 'lucide-react';
import { Settings } from '../types';

interface SettingsPageProps {
  settings: Settings | null;
  onUpdate: () => void;
}

export default function SettingsPage({ settings, onUpdate }: SettingsPageProps) {
  const [formData, setFormData] = useState({
    store_name: settings?.store_name || '',
    currency: settings?.currency || 'EGP',
    tax_enabled: settings?.tax_enabled || 'true',
    tax_rate: settings?.tax_rate || '14'
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings: formData })
    });
    if (res.ok) {
      onUpdate();
      alert("تم حفظ الإعدادات بنجاح");
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-gray-100 bg-navy text-white">
          <h2 className="text-2xl font-bold font-tajawal">إعدادات النظام</h2>
          <p className="text-gray-400 mt-1">قم بتخصيص إعدادات المتجر والضرائب والعملة</p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <div className="flex items-center gap-3 text-navy font-bold mb-4">
                <Store size={20} className="text-emerald" />
                <h3>معلومات المتجر</h3>
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">اسم المتجر</label>
                <input 
                  className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                  value={formData.store_name}
                  onChange={e => setFormData({...formData, store_name: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">العملة الرسمية</label>
                <select 
                  className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald"
                  value={formData.currency}
                  onChange={e => setFormData({...formData, currency: e.target.value})}
                >
                  <option value="EGP">جنيه مصري (EGP)</option>
                  <option value="USD">دولار أمريكي (USD)</option>
                  <option value="SAR">ريال سعودي (SAR)</option>
                  <option value="AED">درهم إماراتي (AED)</option>
                </select>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3 text-navy font-bold mb-4">
                <Percent size={20} className="text-emerald" />
                <h3>الضرائب والرسوم</h3>
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100">
                <span className="font-bold text-gray-700">تفعيل الضريبة</span>
                <button 
                  type="button"
                  onClick={() => setFormData({...formData, tax_enabled: formData.tax_enabled === 'true' ? 'false' : 'true'})}
                  className={`w-14 h-8 rounded-full transition-all relative ${formData.tax_enabled === 'true' ? 'bg-emerald' : 'bg-gray-300'}`}
                >
                  <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-all ${formData.tax_enabled === 'true' ? 'right-7' : 'right-1'}`}></div>
                </button>
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">نسبة الضريبة (%)</label>
                <input 
                  type="number"
                  disabled={formData.tax_enabled === 'false'}
                  className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald disabled:opacity-50"
                  value={formData.tax_rate}
                  onChange={e => setFormData({...formData, tax_rate: e.target.value})}
                />
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-gray-100 flex justify-end">
            <button 
              type="submit"
              className="px-12 py-4 bg-emerald text-white font-bold rounded-2xl shadow-xl shadow-emerald/20 hover:bg-emerald-600 transition-all flex items-center gap-3"
            >
              <Save size={24} />
              حفظ التغييرات
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
