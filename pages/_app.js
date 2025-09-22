import { Provider } from "react-redux";
import { store } from "../src/store";
import { useState, useEffect } from "react";
import { ToastContainer, toast } from "react-toastify";
import Head from "next/head";
import CreditBanner from "../components/CreditBanner";
import { supabase } from "../services/supabase";
import "../src/app/globals.css";
import "react-toastify/dist/ReactToastify.css";

export default function MyApp({ Component, pageProps }) {
  const [credits, setCredits] = useState(null);

  useEffect(() => {
    // Keep a simple cookie in sync so middleware can detect session on first paint
    const { data: subscription } = supabase.auth.onAuthStateChange(async (_event, session) => {
      try {
        if (session) {
          document.cookie = `mm-has-session=1; Path=/; Max-Age=${60 * 60 * 24 * 30}`; // 30 days
        } else {
          document.cookie = "mm-has-session=; Path=/; Max-Age=0";
        }
      } catch {}
    });

    // Initialize cookie on first load
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data?.session) {
        document.cookie = `mm-has-session=1; Path=/; Max-Age=${60 * 60 * 24 * 30}`;
      } else {
        document.cookie = "mm-has-session=; Path=/; Max-Age=0";
      }
    })();

    // Heartbeat to keep session fresh in throttled/inactive tabs
    const HEARTBEAT_MS = 4 * 60 * 1000; // 4 minutes
    const keepAlive = setInterval(async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data?.session) {
          document.cookie = `mm-has-session=1; Path=/; Max-Age=${60 * 60 * 24 * 30}`;
        }
      } catch {}
    }, HEARTBEAT_MS);

    const onVisibility = async () => {
      if (document.visibilityState === 'visible') {
        try {
          const { data } = await supabase.auth.getSession();
          if (data?.session) {
            document.cookie = `mm-has-session=1; Path=/; Max-Age=${60 * 60 * 24 * 30}`;
          }
        } catch {}
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      subscription.subscription?.unsubscribe?.();
      clearInterval(keepAlive);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    async function fetchCredits() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from("user_information")
          .select("credits_remaining")
          .eq("user_id", user.id)
          .single();
        if (data) setCredits(data.credits_remaining);
      }
    }
    fetchCredits();
  }, []);

  return (
    <>
      <Head>
        <link rel="icon" href="/Menu-Mind-logo.png" />
        <link rel="shortcut icon" href="/Menu-Mind-logo.png" />
        <link rel="apple-touch-icon" href="/Menu-Mind-logo.png" />
      </Head>
      <Provider store={store}>
        <CreditBanner credits={credits} />
        <Component {...pageProps} />
      </Provider>
      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
    </>
  );
}
