import { createContext, useCallback, useContext, useRef, useState } from 'react';

const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [pesan, setPesan] = useState('');
  const timer = useRef(null);
  const toast = useCallback((t) => {
    setPesan(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPesan(''), 3500);
  }, []);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 md:bottom-6">
        {pesan && (
          <div className="pointer-events-auto max-w-md rounded-md border-2 border-utama bg-sekunder px-4 py-3 text-sm font-medium text-white shadow-lg">
            {pesan}
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}
