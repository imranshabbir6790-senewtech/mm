import { useState, useEffect } from 'react';

export default function CreditBanner({ credits }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const dismissed = sessionStorage.getItem('lowCreditBannerDismissed');
    if (typeof credits === 'number' && credits < 50) {
      // Show banner if not dismissed OR if credits are critically low (below 10)
      if (!dismissed || credits < 10) {
        setVisible(true);
      } else {
        setVisible(false);
      }
    } else {
      // Reset dismissal if credits are above threshold
      if (credits >= 50) {
        sessionStorage.removeItem('lowCreditBannerDismissed');
        setVisible(false);
      }
    }
  }, [credits]);

  if (!visible) return null;

  return (
    <div className="fixed top-0 left-0 w-full bg-yellow-50 text-amber-700 py-2.5 px-4 border-b border-yellow-200 flex items-center justify-between font-semibold text-base z-999 font-sans">
      <div></div>
      <span className="text-center flex-1">
        Warning: You have only {credits} credits remaining. Please top up to avoid interruptions.
      </span>
      <button
        onClick={() => {
          sessionStorage.setItem('lowCreditBannerDismissed', '1');
          setVisible(false);
        }}
        aria-label="Dismiss credit warning"
        className="bg-transparent border-none text-xl font-bold text-amber-700 cursor-pointer leading-none hover:text-amber-800 transition-colors p-1 rounded-full hover:bg-amber-100"
      >
        ×
      </button>
    </div>
  );
}
