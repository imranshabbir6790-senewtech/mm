import { useRouter } from "next/router";
import Head from "next/head";
import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { supabase } from "../services/supabase";

// Dynamic import to avoid SSR issues
const QRCodePopup = dynamic(() => import("../components/QRCodePopup"), {
  ssr: false,
}); 

export default function Welcome() {
  const router = useRouter();
  const [showQRPopup, setShowQRPopup] = useState(false);

  // If a session exists, redirect to dashboard (client-side safeguard)
  useEffect(() => {
    let isMounted = true;
    const checkSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (isMounted && data?.session) {
        router.replace("/dashboard");
      }
    };
    checkSession();
    return () => {
      isMounted = false;
    };
  }, [router]);

  const handleLogin = () => {
    router.push("/login");
  };

  const handleSignUp = () => {
    router.push("/signup");
  };

  const handleScanQRCode = () => {
    setShowQRPopup(true);
  };

  return (
    <>
      <Head>
        <title>Menu Mind - Welcome</title>
        <meta
          name="description"
          content="AI-powered restaurant menu management platform"
        />
      </Head>
      <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50">
        <div className="w-full max-w-md backdrop-blur-md">
          <div className="px-8 pt-6 pb-4 text-center">
            <div className="flex justify-center mb-3">
              <img
                src="/Menu-Mind-logo.png"
                alt="MenuMind logo"
                className="w-16 h-16"
              />
            </div>
            <h1 className="text-3xl font-bold text-gray-800">
              MenuMind
            </h1>
          </div>

          <div className="px-8 pb-4 space-y-3">
            <button
              onClick={handleLogin}
              className="w-full px-6 py-2.5 bg-white rounded-lg text-gray-800 text-sm font-medium hover:bg-gray-50 transition-colors shadow-sm cursor-pointer border border-gray-200"
            >
              Log In
            </button>
            <button
              onClick={handleSignUp}
              className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white border-none rounded-lg py-2.5 font-semibold text-sm cursor-pointer hover:from-blue-600 hover:to-purple-700 transition-all shadow-lg"
            >
              Sign Up
            </button>
            <button
              onClick={handleScanQRCode}
              className="w-full px-6 py-2.5 rounded-lg text-white text-sm font-medium bg-gradient-to-r from-[#FF2D86] to-[#C715E1] hover:from-[#ff4796] hover:to-[#d13cec] transition-colors shadow-sm cursor-pointer"
            >
              Scan QR code
            </button>
          </div> 
 
        </div>
      </div>

      {/* Footer Links - Always at bottom */}
      <div className="fixed bottom-4 left-0 right-0 flex items-center justify-center space-x-4 text-gray-500 text-xs">
        <a href="/terms" className="hover:text-gray-700 transition-colors duration-200">
          terms & conditions
        </a>
        <span className="text-gray-400">|</span>
        <a href="/privacy" className="hover:text-gray-700 transition-colors duration-200">
          Privacy Policy
        </a>
      </div>

      {/* QR Code Popup */}
      <QRCodePopup isOpen={showQRPopup} onClose={() => setShowQRPopup(false)} />
    </>
  );
}
