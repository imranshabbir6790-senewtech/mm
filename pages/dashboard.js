import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import { supabase } from "../services/supabase";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import Locations from "../components/Locations";
import Recipes from "../components/Recipes";
import AdminPanel from "../components/AdminPanel";
import Analytics from "../components/Analytics";
import MyMenus from "../components/MyMenus";
import MenuRecipe from "../components/MenuRecipe";
import Chat from "./chat";
import LoadingSpinner from "../components/LoadingSpinner";
import { toast } from "react-toastify";
import {
  useVerifyCreditsMutation,
  useVerifySubscriptionMutation
} from "../services/api/Api";

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [activeMenu, setActiveMenu] = useState("chat");
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [activeCategoryId, setActiveCategoryId] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeRestaurantId, setActiveRestaurantId] = useState(null);
  const [activeRestaurantName, setActiveRestaurantName] = useState("");
  const [accessToken, setAccessToken] = useState(null);
  const [verificationAttempted, setVerificationAttempted] = useState(false);

  // API hooks for verification
  const [verifyCredits] = useVerifyCreditsMutation();
  const [verifySubscription] = useVerifySubscriptionMutation();

  useEffect(() => {
    const checkAuth = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        // User is not logged in, redirect to welcome screen
        router.push("/");
      } else {
        setUser(user);
        // Get the active restaurant ID from user metadata
        const activeRestaurantId =
          user.user_metadata?.active_restaurant_id || null;
        setActiveRestaurantId(activeRestaurantId);
        
        // Get access token from localStorage
        const token = localStorage.getItem('accessToken');
        if (token) {
          setAccessToken(token);
        }
        
        setLoading(false);
      }
    };

    checkAuth();
  }, [router]);

  // Ensure a default location exists for newly signed-up users
  useEffect(() => {
    const ensureDefaultRestaurant = async () => {
      if (!user) return;
      try {
        // Fetch existing restaurants for this user directly
        const { data: restaurants, error } = await supabase
          .from("restaurants")
          .select("*")
          .eq("owner_id", user.id);

        if (error) {
          console.error("Error fetching restaurants:", error);
          return;
        }

        // Check if a mastermind restaurant already exists
        const hasMastermind = restaurants.some((rest) => rest.is_mastermind);

        if (!hasMastermind) {
          const defaultId = `mm-${user.id.substring(0, 8)}`;

          // Insert mastermind restaurant explicitly with is_mastermind: true
          const { error: insertError } = await supabase
            .from("restaurants")
            .insert([
              {
                id: defaultId,
                name: "Master Mind",
                street: "N/A",
                city: "N/A",
                country: "N/A",
                email: user.email || "",
                owner_id: user.id,
                is_mastermind: true, // ✅ force true
              },
            ]);

          if (insertError) {
            console.error(
              "Failed to insert mastermind restaurant:",
              insertError
            );
          } else {
            await supabase.auth.updateUser({
              data: { active_restaurant_id: defaultId },
            });
            setActiveRestaurantId(defaultId);
          }
        } else if (!user.user_metadata?.active_restaurant_id) {
          // If mastermind already exists but not set as active
          const mastermindRestaurant = restaurants.find(
            (rest) => rest.is_mastermind
          );
          const firstId = mastermindRestaurant?.id || restaurants[0]?.id;

          if (firstId) {
            await supabase.auth.updateUser({
              data: { active_restaurant_id: firstId },
            });
            setActiveRestaurantId(firstId);
          }
        }
      } catch (err) {
        console.error("Failed to ensure default restaurant:", err);
      }
    };

    ensureDefaultRestaurant();
  }, [user]);

  // Handle Stripe session verification when returning from checkout
  useEffect(() => {
    // Check if we're in the browser environment
    if (typeof window === 'undefined') return;
    
    const urlParams = new URLSearchParams(window.location.search);
    const sessionId = urlParams.get('session_id');
    const type = urlParams.get('type'); // 'credits' or 'subscription'

    console.log('Dashboard Stripe verification check:', {
      sessionId,
      type,
      accessToken: accessToken ? 'Present' : 'Missing',
      verificationAttempted
    });

    if (sessionId && accessToken && !verificationAttempted) {
      setVerificationAttempted(true);
      
      const verifySession = async () => {
        try {
          console.log('Starting verification in dashboard for:', { sessionId, type });
          
          let result;
          if (type === 'credits') {
            console.log('Verifying credits in dashboard...');
            result = await verifyCredits({ session_id: sessionId, accessToken }).unwrap();
            console.log('Credits verification result:', result);
            toast.success('Credits purchased successfully!');
          } else if (type === 'subscription') {
            console.log('Verifying subscription in dashboard...');
            result = await verifySubscription({ session_id: sessionId, accessToken }).unwrap();
            console.log('Subscription verification result:', result);
            toast.success('Subscription updated successfully!');
          }

          // Clean up URL parameters
          console.log('Cleaning up URL parameters in dashboard...');
          window.history.replaceState({}, document.title, window.location.pathname);
          console.log('Verification completed successfully in dashboard');
        } catch (error) {
          console.error('Dashboard verification error:', error);
          console.error('Error details:', {
            message: error?.message,
            data: error?.data,
            status: error?.status
          });
          
          // Reset verification attempted flag to allow retry
          setVerificationAttempted(false);
          
          toast.error(`Failed to verify payment: ${error?.data?.error || error?.message || 'Unknown error'}`);
        }
      };

      verifySession();
    } else if (sessionId && type && !accessToken) {
      console.log('Session ID and type found but accessToken not available yet in dashboard, waiting...');
      // Don't show error immediately, wait for accessToken to be set
    } else if (sessionId && type && verificationAttempted) {
      console.log('Verification already attempted for this session in dashboard');
    } else if (sessionId && type) {
      console.log('Missing required parameters for verification in dashboard:', { sessionId, type, accessToken: !!accessToken });
    }
  }, [verifyCredits, verifySubscription, accessToken, verificationAttempted]);

  // Function to update active restaurant ID and name (will be passed to MenuRecipe)
  const handleRestaurantChange = (newRestaurantId, newRestaurantName = "") => {
    setActiveRestaurantId(newRestaurantId);
    setActiveRestaurantName(newRestaurantName);
  };

  // Show loading while checking authentication
  if (loading) {
    return (
      <div className="h-screen font-sans flex flex-col overflow-hidden">
        <Header
          isMobileMenuOpen={isMobileMenuOpen}
          setIsMobileMenuOpen={setIsMobileMenuOpen}
          selectedRestaurantName={activeRestaurantName}
        />
        <div className="flex flex-1 mt-20 min-h-0 overflow-hidden bg-[#F9FAFD]">
          <Sidebar
            active={activeCategoryId || activeMenu}
            onSelect={(menuId, categoryId, type) => {
              if (categoryId && type) {
                // Handle food/beverage selection
                setActiveMenu(type === "beverage" ? "beverages" : categoryId);
                setSelectedCategoryId(categoryId);
                setActiveCategoryId(categoryId);
              } else if (categoryId) {
                // Handle regular category selection (legacy support)
                setActiveMenu("menu");
                setSelectedCategoryId(categoryId);
                setActiveCategoryId(categoryId);
              } else {
                setActiveMenu(menuId);
                setSelectedCategoryId(null);
                setActiveCategoryId(null);
              }
            }}
            isMobileMenuOpen={isMobileMenuOpen}
            setIsMobileMenuOpen={setIsMobileMenuOpen}
            activeRestaurantId={activeRestaurantId}
          />

          <main className="flex-1 min-h-0 flex flex-col ml-64 md:ml-64 bg-[#F9FAFD] overflow-y-auto">
            <div className="p-6 md:p-10">
              <div className="max-w-6xl mx-auto relative z-10">
                <div className="bg-white rounded-2xl p-6 transition-transform duration-200 hover:shadow-2xl hover:scale-[1.01]">
                  <div className="flex items-center justify-center">
                    <LoadingSpinner size="lg" color="blue" text="Loading..." />
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Menu Mind</title>
        <meta
          name="description"
          content="AI-powered restaurant menu management platform"
        />
      </Head>
      <div className="h-screen font-sans flex flex-col overflow-hidden">
        <Header
          isMobileMenuOpen={isMobileMenuOpen}
          setIsMobileMenuOpen={setIsMobileMenuOpen}
          selectedRestaurantName={activeRestaurantName}
        />
        <div className="flex flex-1 mt-20 min-h-0 overflow-hidden bg-[#F9FAFD]">
          <Sidebar
            active={activeCategoryId || activeMenu}
            onSelect={(menuId, categoryId, type) => {
              if (categoryId && type) {
                // Handle food/beverage selection
                setActiveMenu(type === "beverage" ? "beverages" : categoryId);
                setSelectedCategoryId(categoryId);
                setActiveCategoryId(categoryId);
              } else if (categoryId) {
                // Handle regular category selection (legacy support)
                setActiveMenu("menu");
                setSelectedCategoryId(categoryId);
                setActiveCategoryId(categoryId);
              } else {
                setActiveMenu(menuId);
                setSelectedCategoryId(null);
                setActiveCategoryId(null);
              }
            }}
            isMobileMenuOpen={isMobileMenuOpen}
            setIsMobileMenuOpen={setIsMobileMenuOpen}
            activeRestaurantId={activeRestaurantId}
          />

          <main className="flex-1 min-h-0 flex flex-col ml-64 md:ml-64 bg-[#F9FAFD] overflow-y-auto">
            <div className="p-4 md:p-6">
              <div className="max-w-6xl mx-auto   z-10">
                <div className="bg-white rounded-2xl sm:p-6 p-0">
                  {activeMenu === "locations" && <Locations />}
                  {activeMenu === "recipes" && (
                    <div className="">
                      <Recipes />
                    </div>
                  )}
                  {activeMenu === "admin" && (
                    <div className="">
                      <AdminPanel />
                    </div>
                  )}
                  {(activeMenu === "menu" ||
                    activeMenu === "beverages" ||
                    activeMenu === "food") && (
                    <div className="">
                      {activeMenu === "menu" && !selectedCategoryId ? (
                        <MenuRecipe
                          onRestaurantChange={handleRestaurantChange}
                        />
                      ) : (
                        <MyMenus
                          menuType={activeMenu === "menu" ? "all" : activeMenu}
                          selectedCategoryId={selectedCategoryId}
                        />
                      )}
                    </div>
                  )}
                  {activeMenu === "chat" && (
                    <div className="">
                      <Chat />
                    </div>
                  )}
                  {activeMenu === "analytics" && (
                    <div className="">
                      <Analytics />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </main>
        </div>

        {/* Responsive Styles */}
        <style jsx>{`
          @media (max-width: 768px) {
            main {
              margin-left: 0 !important;
              border-radius: 0 !important;
            }
          }
        `}</style>
      </div>
    </>
  );
}
