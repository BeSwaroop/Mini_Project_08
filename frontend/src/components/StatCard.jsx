import React from 'react';

export default function StatCard({ title, value, subtitle, icon: Icon, color = 'navy' }) {
  const colorStyles = {
    navy: 'bg-navy-900 text-white',
    blue: 'bg-blue-600 text-white',
    red: 'bg-kleRed text-white',
    emerald: 'bg-emerald-600 text-white',
    amber: 'bg-amber-600 text-white',
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm hover:shadow transition-shadow">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{title}</p>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">{value}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 ${colorStyles[color] || colorStyles.navy}`}>
            <Icon className="w-6 h-6" />
          </div>
        )}
      </div>
    </div>
  );
}

