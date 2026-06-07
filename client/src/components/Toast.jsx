import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';

/**
 * Toast notification component.
 * Props:
 *   message  – string to display
 *   type     – 'success' | 'error'
 *   onClose  – callback to remove the toast
 */
export default function Toast({ message, type = 'success', onClose }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Trigger enter animation
    const enterTimer = setTimeout(() => setVisible(true), 10);
    // Auto-dismiss after 4 s
    const exitTimer = setTimeout(() => {
      setVisible(false);
      setTimeout(onClose, 400); // wait for fade-out
    }, 4000);

    return () => {
      clearTimeout(enterTimer);
      clearTimeout(exitTimer);
    };
  }, [onClose]);

  const isSuccess = type === 'success';

  return (
    <div
      className={`fixed bottom-24 md:bottom-6 right-4 z-[100] flex items-start gap-3 max-w-sm w-[calc(100vw-2rem)] md:w-auto
        p-4 rounded-2xl border shadow-2xl transition-all duration-400 ease-out
        ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}
        ${isSuccess
          ? 'bg-emerald-950/90 border-emerald-500/30 backdrop-blur-xl'
          : 'bg-red-950/90 border-red-500/30 backdrop-blur-xl'
        }`}
    >
      {isSuccess
        ? <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
        : <XCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
      }
      <p className={`text-sm font-medium flex-1 ${isSuccess ? 'text-emerald-200' : 'text-red-200'}`}>
        {message}
      </p>
      <button
        onClick={() => { setVisible(false); setTimeout(onClose, 400); }}
        className="text-slate-400 hover:text-white transition-colors min-w-[24px] min-h-[24px] flex items-center justify-center"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
