'use client';

import { useState } from 'react';

type Screen = 'home' | 'frame-select' | 'payment' | 'capture' | 'result' | 'complete';

export default function KioskPage() {
  const [screen, setScreen] = useState<Screen>('home');

  return (
    <main className="min-h-screen bg-gradient-to-b from-purple-900 to-black text-white">
      {screen === 'home' && (
        <div className="flex flex-col items-center justify-center min-h-screen p-8">
          <h1 className="text-6xl font-bold mb-8">📸 Photo Booth</h1>
          <p className="text-2xl mb-12 text-gray-300">
            화면을 터치하여 시작하세요
          </p>
          <button
            onClick={() => setScreen('frame-select')}
            className="px-12 py-6 text-3xl bg-primary-600 hover:bg-primary-500 rounded-2xl transition-all transform hover:scale-105"
          >
            시작하기
          </button>
        </div>
      )}

      {screen === 'frame-select' && (
        <div className="min-h-screen p-8">
          <h2 className="text-4xl font-bold mb-8 text-center">프레임 선택</h2>
          <div className="grid grid-cols-3 gap-6 max-w-4xl mx-auto">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <button
                key={i}
                onClick={() => setScreen('payment')}
                className="aspect-[3/4] bg-gray-800 rounded-xl hover:ring-4 ring-primary-500 transition-all"
              >
                <span className="text-xl">프레임 {i}</span>
              </button>
            ))}
          </div>
          <button
            onClick={() => setScreen('home')}
            className="mt-8 px-8 py-4 bg-gray-700 rounded-xl"
          >
            뒤로가기
          </button>
        </div>
      )}

      {screen === 'payment' && (
        <div className="flex flex-col items-center justify-center min-h-screen p-8">
          <h2 className="text-4xl font-bold mb-8">결제</h2>
          <p className="text-6xl font-bold mb-12">4,000원</p>
          <button
            onClick={() => setScreen('capture')}
            className="px-12 py-6 text-2xl bg-green-600 hover:bg-green-500 rounded-2xl"
          >
            결제 완료 (Mock)
          </button>
        </div>
      )}

      {screen === 'capture' && (
        <div className="flex flex-col items-center justify-center min-h-screen p-8">
          <h2 className="text-4xl font-bold mb-8">촬영</h2>
          <div className="w-[640px] h-[480px] bg-gray-800 rounded-xl mb-8 flex items-center justify-center">
            <span className="text-2xl text-gray-500">카메라 프리뷰</span>
          </div>
          <button
            onClick={() => setScreen('result')}
            className="px-12 py-6 text-2xl bg-primary-600 rounded-2xl"
          >
            촬영 완료 (Demo)
          </button>
        </div>
      )}

      {screen === 'result' && (
        <div className="flex flex-col items-center justify-center min-h-screen p-8">
          <h2 className="text-4xl font-bold mb-8">결과 확인</h2>
          <div className="w-[400px] h-[600px] bg-gray-800 rounded-xl mb-8 flex items-center justify-center">
            <span className="text-xl text-gray-500">4컷 사진 결과</span>
          </div>
          <div className="flex gap-4">
            <button
              onClick={() => setScreen('complete')}
              className="px-12 py-6 text-2xl bg-primary-600 rounded-2xl"
            >
              출력하기
            </button>
          </div>
        </div>
      )}

      {screen === 'complete' && (
        <div className="flex flex-col items-center justify-center min-h-screen p-8">
          <h2 className="text-4xl font-bold mb-8">완료!</h2>
          <div className="w-48 h-48 bg-white rounded-xl mb-8 flex items-center justify-center">
            <span className="text-black">QR Code</span>
          </div>
          <p className="text-xl mb-8 text-gray-300">
            QR 코드를 스캔하여 다운로드하세요
          </p>
          <button
            onClick={() => setScreen('home')}
            className="px-12 py-6 text-2xl bg-gray-700 rounded-2xl"
          >
            처음으로
          </button>
        </div>
      )}
    </main>
  );
}
