'use client';

import React, { useState } from 'react';

interface AdminKycPageProps {
  userId?: string;
}

export const AdminKycPage: React.FC<AdminKycPageProps> = ({ userId }) => {
  const [kycStatus, setKycStatus] = useState<'NOT_SUBMITTED' | 'PENDING' | 'VERIFIED' | 'REJECTED'>('NOT_SUBMITTED');
  const [loading, setLoading] = useState(false);

  return (
    <div className="w-full bg-slate-900 text-slate-100 min-h-screen">
      <div className="max-w-7xl mx-auto p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            การตรวจสอบตัวตน KYC
          </h1>
          <div className="flex items-center gap-4">
            {userId && (
              <span className="text-sm text-slate-400">User ID: {userId}</span>
            )}
            <span className="px-3 py-1 rounded text-xs font-medium {
              kycStatus === 'VERIFIED'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : kycStatus === 'REJECTED'
                  ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                  : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
            }">
              {kycStatus}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
            <p className="text-slate-400">กำลังโหลดข้อมูล KYC...</p>
          </div>
        ) : (
          <div className="prose max-w-none text-slate-200">
            <p className="text-slate-400 mb-6">
              หน้านี้แสดงรายละเอียดสถานะ KYC สำหรับผู้ใช้งานในระบบ โปรดตรวจสอบข้อมูลให้ครบถ้วน
            </p>
            {/* KYC Status Details would be populated here */}
          </div>
        )}
      </div>
    </div>
  );
};