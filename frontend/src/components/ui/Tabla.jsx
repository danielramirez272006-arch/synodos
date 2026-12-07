import React from 'react';

export function Tabla({ headers, children, className = '' }) {
  return (
    <div className={`overflow-x-auto gotox-scrollbar rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#080B12] ${className}`}>
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-[#111621]">
            {headers.map((h, i) => (
              <th
                key={i}
                className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-200 whitespace-nowrap"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-white/10">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function Tr({ children, className = '', onClick }) {
  return (
    <tr
      onClick={onClick}
      className={`transition-colors duration-150 hover:bg-[#FDF2F4]/40 dark:hover:bg-white/[0.04] ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {children}
    </tr>
  );
}

export function Td({ children, className = '' }) {
  return (
    <td className={`px-4 py-3.5 text-slate-700 dark:text-slate-200 align-middle ${className}`}>
      {children}
    </td>
  );
}

