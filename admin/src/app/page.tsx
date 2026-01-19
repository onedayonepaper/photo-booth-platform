'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function AdminDashboard() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  if (!isLoggedIn) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900">
        <div className="bg-white dark:bg-gray-800 p-8 rounded-xl shadow-lg w-full max-w-md">
          <h1 className="text-2xl font-bold mb-6 text-center dark:text-white">
            Photo Booth Admin
          </h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setIsLoggedIn(true);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium mb-1 dark:text-gray-300">
                이메일
              </label>
              <input
                type="email"
                defaultValue="admin@example.com"
                className="w-full px-4 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1 dark:text-gray-300">
                비밀번호
              </label>
              <input
                type="password"
                defaultValue="password"
                className="w-full px-4 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-500"
            >
              로그인
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100 dark:bg-gray-900">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-white dark:bg-gray-800 shadow-lg">
        <div className="p-6">
          <h1 className="text-xl font-bold dark:text-white">Admin</h1>
        </div>
        <nav className="mt-4">
          {[
            { name: '대시보드', href: '/', icon: '📊' },
            { name: '매장 관리', href: '/stores', icon: '🏪' },
            { name: '키오스크 관리', href: '/kiosks', icon: '🖥️' },
            { name: '프레임 관리', href: '/frames', icon: '🖼️' },
            { name: '주문 내역', href: '/orders', icon: '📋' },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center px-6 py-3 hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-white"
            >
              <span className="mr-3">{item.icon}</span>
              {item.name}
            </Link>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="ml-64 p-8">
        <h2 className="text-2xl font-bold mb-8 dark:text-white">대시보드</h2>

        {/* Stats Cards */}
        <div className="grid grid-cols-4 gap-6 mb-8">
          {[
            { label: '오늘 주문', value: '24', change: '+12%' },
            { label: '오늘 매출', value: '96,000원', change: '+8%' },
            { label: '활성 키오스크', value: '3/4', change: '' },
            { label: '다운로드', value: '18', change: '+5%' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow"
            >
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {stat.label}
              </p>
              <p className="text-2xl font-bold mt-2 dark:text-white">
                {stat.value}
              </p>
              {stat.change && (
                <p className="text-sm text-green-500 mt-1">{stat.change}</p>
              )}
            </div>
          ))}
        </div>

        {/* Recent Orders */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-6">
          <h3 className="text-lg font-bold mb-4 dark:text-white">최근 주문</h3>
          <table className="w-full">
            <thead>
              <tr className="text-left text-gray-500 dark:text-gray-400">
                <th className="pb-4">주문 ID</th>
                <th className="pb-4">키오스크</th>
                <th className="pb-4">프레임</th>
                <th className="pb-4">상태</th>
                <th className="pb-4">금액</th>
                <th className="pb-4">시간</th>
              </tr>
            </thead>
            <tbody className="dark:text-white">
              {[
                {
                  id: 'ses_abc123',
                  kiosk: '1번 부스',
                  frame: '봄 벚꽃',
                  status: 'COMPLETED',
                  amount: 4000,
                  time: '10:30',
                },
                {
                  id: 'ses_def456',
                  kiosk: '2번 부스',
                  frame: '클래식',
                  status: 'RENDERED',
                  amount: 4000,
                  time: '10:25',
                },
                {
                  id: 'ses_ghi789',
                  kiosk: '1번 부스',
                  frame: '여름 바다',
                  status: 'COMPLETED',
                  amount: 5000,
                  time: '10:15',
                },
              ].map((order) => (
                <tr key={order.id} className="border-t dark:border-gray-700">
                  <td className="py-4 font-mono text-sm">{order.id}</td>
                  <td className="py-4">{order.kiosk}</td>
                  <td className="py-4">{order.frame}</td>
                  <td className="py-4">
                    <span
                      className={`px-2 py-1 rounded text-xs ${
                        order.status === 'COMPLETED'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-yellow-100 text-yellow-700'
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="py-4">{order.amount.toLocaleString()}원</td>
                  <td className="py-4 text-gray-500">{order.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
