'use client';

import React, { useState, useEffect } from 'react';

interface AdminAnalyticsPageProps {
  timeRange?: 'today' | '7days' | '30days' | 'year';
}

export const AdminAnalyticsPage: React.FC<AdminAnalyticsPageProps> = ({ timeRange = '30days' }) => {
  const [kpis, setKpis] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    // TODO: Fetch analytics data from API
    const mockKpis = {
      grossRevenue: 450000,
      netRevenue: 360000,
      platformFee: 7000,
      affiliateCommission: 3500,
      newUsers: 1250,
      activeUsers: 8900,
    };
    setKpis(mockKpis);
    setLoading(false);
  }, [timeRange]);

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
        <p className="text-slate-400">กำลังโหลดข้อมูลสถิติ...</p>
      </div>
    );
  }

  if (!kpis) return null;

  return (
    <div className="w-full bg-slate-900 text-slate-100 min-h-screen">
      <div className="max-w-7xl mx-auto p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* Gross Revenue Card */}
          <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700/50">
            <span className="text-xs text-amber-400 block">ยอดขายรวม (Gross)</span>
            <div className="text-3xl font-bold text-white mt-1">฿{kpis.grossRevenue.toLocaleString()}</div>
          </div>

          {/* Net Revenue Card */}
          <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700/50">
            <span className="text-xs text-emerald-400 block">ยอดขายสุทธิ (Net)</span>
            <div className="text-3xl font-bold text-emerald-300 mt-1">฿{kpis.netRevenue.toLocaleString()}</div>
          </div>

          {/* Platform Fee Card */}
          <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700/50">
            <span className="text-xs text-rose-400 block">ค่าธรรมเนียมแพลตฟอร์ม</span>
            <div className="text-3xl font-bold text-rose-300 mt-1">฿{kpis.platformFee.toLocaleString()}</div>
          </div>

          {/* Affiliate Commission Card */}
          <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700/50">
            <span className="text-xs text-emerald-300 block">ค่าคอมมิชชัน Affiliate</span>
            <div className="text-3xl font-bold text-emerald-300 mt-1">฿{kpis.affiliateCommission.toLocaleString()}</div>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Revenue Over Time Chart */}
          <div>
            <h2 className="text-lg font-semibold text-slate-300 mb-4">กราฟยอดขายตามเวลา</h2>
            <div className="h-64 bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <p className="text-slate-500">Chart placeholder for {timeRange} revenue trend</p>
            </div>
          </div>

          {/* User Growth Chart */}
          <div>
            <h2 className="text-lg font-semibold text-slate-300 mb-4">กราฟการเจริญเติบโตผู้ใช้</h2>
            <div className="h-64 bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <p className="text-slate-500">Chart placeholder for {timeRange} user growth</p>
            </div>
          </div>
        </div>

        {/* Key Metrics Table */}
        <div className="mt-8">
          <h2 className="text-lg font-semibold text-slate-300 mb-4">เมตริกสำคัญ</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-800/30 text-slate-400">
                  <th className="p-3">ช่วงเวลา</th>
                  <th className="p-3">ผู้ใช้ใหม่</th>
                  <th className="p-3 text-right">ยอดขายรวม</th>
                  <th className="p-3 text-right">อัตราการแปลง</th>
                </tr>
              </thead>
              <tbody>
                <tr className="hover:bg-slate-800/20 transition-colors">
                  <td className="p-3 text-slate-400">{timeRange}</td>
                  <td className="p-3">{kpis.newUsers} คน</td>
                  <td className="p-3 text-right font-mono text-white">฿{kpis.grossRevenue.toLocaleString()}</td>
                  <td className="p-3 text-right">3.2%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};