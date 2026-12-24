'use client';

import React, { useState, useEffect } from 'react';

interface AdminReconciliationPageProps {
  timeRange?: 'today' | '7days' | '30days';
}

export const AdminReconciliationPage: React.FC<AdminReconciliationPageProps> = ({ timeRange = '30days' }) => {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    // TODO: Fetch reconciliation data from API
    const mockRecords = [
      {
        id: 'REC-001',
        date: '25/12/2026',
        type: 'รับเงิน',
        amount: 150000,
        status: 'สำเร็จ',
        description: 'รับเงินโอนจากผู้ขายรายที่ 1',
      },
      {
        id: 'REC-002',
        date: '24/12/2026',
        type: 'จ่ายจำนวนเงิน',
        amount: 85000,
        status: 'สำเร็จ',
        description: 'จ่ายค่าคอมมิชชันแพลตฟอร์ม',
      },
      {
        id: 'REC-003',
        date: '23/12/2026',
        type: 'รับเงิน',
        amount: 230000,
        status: 'รอตรวจสอบ',
        description: 'สลิปการโอนเงินรอการตรวจสอบ',
      },
    ];
    setRecords(mockRecords);
    setLoading(false);
  }, [timeRange]);

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
        <p className="text-slate-400">กำลังโหลดข้อมูลการรับรองบัญชี...</p>
      </div>
    );
  }

  return (
    <div className="w-full bg-slate-900 text-slate-100 min-h-screen">
      <div className="max-w-7xl mx-auto p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            การรับรองบัญชี (Reconciliation)
          </h1>
          <div className="flex items-center gap-2">
            <select className="px-4 py-2 rounded border border-slate-700 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500">
              <option value="today">วันนี้</option>
              <option value="7days">7 วัน</option>
              <option value="30days" selected>30 วัน</option>
            </select>
          </div>
        </div>

        {records.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            ไม่พบรายการรับรองบัญชีในช่วงเวลาที่เลือก
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-800/30 text-slate-400">
                  <th className="p-3">เลขที่</th>
                  <th className="p-3">วันที่</th>
                  <th className="p-3">ประเภทรูปแบบ</th>
                  <th className="p-3 text-right">จำนวนเงิน</th>
                  <th className="p-3">สถานะ</th>
                  <th className="p-3">รายละเอียด</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="p-3 font-medium text-slate-300">{record.id}</td>
                    <td className="p-3 text-slate-400">{record.date}</td>
                    <td className="p-3">
                      {record.type === 'รับเงิน' ? (
                        <span className="px-2 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded text-xs">
                          รับเงิน
                        </span>
                      ) : (
                        <span className="px-2 py-1 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded text-xs">
                          จ่ายจำนวนเงิน
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right font-mono text-white">{record.amount > 0 ? '฿' + record.amount.toLocaleString() : '-'}</td>
                    <td className="p-3">
                      {record.status === 'สำเร็จ' ? (
                        <span className="px-2 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded text-xs">
                          สำเร็จ
                        </span>
                      ) : (
                        <span className="px-2 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded text-xs">
                          รอตรวจสอบ
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-slate-400">{record.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};