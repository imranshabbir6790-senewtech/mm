import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { supabase } from '../services/supabase';
import { TIERS } from '../config/tiers';
import Sidebar from '../components/Sidebar';

function TierColumn({ tier, currentTier, onUpgrade }) {
  const isCurrent = tier === currentTier;
  const data = TIERS[tier];
  return (
    <div className="flex-1 bg-white rounded-xl p-6 shadow-lg flex flex-col items-center">
      <h3 className="text-2xl font-bold text-blue-900 mt-0">{data.name}</h3>
      <div className="text-4xl font-bold text-secondary my-2">${data.pricePerMonth}</div>
      <div className="text-sm text-gray-600 mb-4">{data.monthlyCredits} credits / month</div>
      <div className="text-xs text-gray-500 mb-6">Extra {data.extraCreditsBundle} credits for ${data.extraBundlePrice}</div>
      {isCurrent ? (
        <button className="bg-gray-300 text-gray-600 border-none rounded-lg px-6 py-2.5 font-bold cursor-default">
          Current Plan
        </button>
      ) : (
        <button
          onClick={() => onUpgrade(tier)}
          className={`border-none rounded-lg px-6 py-2.5 font-bold cursor-pointer transition-colors ${
            tier > currentTier 
              ? 'bg-[#1F74F2] text-white hover:bg-[#1F74F2]/60' 
              : 'bg-gray-300 text-gray-600'
          }`}
        >
          {tier > currentTier ? 'Upgrade' : 'Downgrade'}
        </button>
      )}
    </div>
  );
}

export default function Plans() {
  const [currentTier, setCurrentTier] = useState(null);
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      const user = data?.user;
      if (!user) { router.push('/login'); return; }
      const { data: info } = await supabase
        .from('user_information')
        .select('tier, updated_at')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      const tierText = info?.tier || 'Tier 0';
      const num = parseInt(tierText.replace(/[^0-9]/g, ''), 10) || 0;
      setCurrentTier(num);
    });
  }, [router]);

  const handleUpgrade = async (tierNumber) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/login'); return; }

    if (tierNumber === 0) {
      // Downgrade to free tier locally
      await supabase.from('user_information').update({ tier: 'Tier 0' }).eq('user_id', user.id);
      setCurrentTier(0);
      router.push('/dashboard');
      return;
    }

    try {
      const token = (await supabase.auth.getSession()).data.session.access_token;
      const res = await fetch('/api/createCheckoutSession', {
        credentials: 'include',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ tier: tierNumber }),
      });
      const data = await res.json();
      if (res.ok && data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error || 'Could not start checkout');
      }
    } catch (err) {
      console.error(err);
      alert('Network error starting checkout');
    }
  };

  return (
    <div className="flex min-h-screen font-sans">
      <Sidebar active="plans" onSelect={(menu) => { if (menu === 'restaurants') router.push('/dashboard'); if(menu==='plans')router.push('/plans'); }} />
      <main className="flex-1 flex flex-col ml-64 md:ml-64 bg-white rounded-tr-3xl rounded-br-3xl shadow-xl min-h-screen">
        <div className="p-10 flex flex-col items-center">
          <h2 className="text-gray-800 mb-8 text-3xl font-bold">Choose Your Plan</h2>
          <div className="flex gap-6 w-full max-w-6xl">
            {[0,1,2,3].map(t => (
              <TierColumn key={t} tier={t} currentTier={currentTier} onUpgrade={handleUpgrade} />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
