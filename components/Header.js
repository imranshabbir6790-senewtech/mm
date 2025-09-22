import { useState, useEffect, useRef } from "react";
import { supabase } from "../services/supabase";
import {
  FiHelpCircle,
  FiSettings,
  FiBell,
  FiChevronRight,
  FiArrowRight,
  FiMenu,
} from "react-icons/fi"; 
import { HiChevronDown } from "react-icons/hi";
import QRCodePopup from "./QRCodePopup";
import { usePathname, useRouter } from "next/navigation";

export default function Header({ isMobileMenuOpen, setIsMobileMenuOpen, selectedRestaurantName }) {
  const [user, setUser] = useState(null);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isQRPopupOpen, setIsQRPopupOpen] = useState(false);
  const [restaurantName, setRestaurantName] = useState("restaurant name");
  const [organizationName, setOrganizationName] = useState("restaurant location");
  const dropdownRef = useRef(null);
  const dropdownButtonRef = useRef(null);
  const pathname = usePathname();
  const router = useRouter();
  console.log({pathname});

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Load organization name from localStorage and user metadata
  useEffect(() => {
    const savedOrgName = localStorage.getItem('organizationName');
    console.log('Loading organization name from localStorage:', savedOrgName);
    if (savedOrgName) {
      setOrganizationName(savedOrgName);
    }
  }, []);

  // Handle clicks outside dropdown to close it
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        showProfileDropdown &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        dropdownButtonRef.current &&
        !dropdownButtonRef.current.contains(event.target)
      ) {
        setShowProfileDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showProfileDropdown]);

  useEffect(() => {
    let unsubscribe = null;

    const updateFromUser = async (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setRestaurantName("restaurant name");
        return;
      }
      setUser(currentUser);
      
      // Check for organization name in user metadata
      const orgNameFromMetadata = currentUser.user_metadata?.organization_name;
      console.log('Organization name from metadata:', orgNameFromMetadata);
      if (orgNameFromMetadata) {
        setOrganizationName(orgNameFromMetadata);
        // Also save to localStorage for consistency
        localStorage.setItem('organizationName', orgNameFromMetadata);
      } else {
        // Fallback to localStorage if not in metadata
        const savedOrgName = localStorage.getItem('organizationName');
        console.log('Fallback to localStorage organization name:', savedOrgName);
        if (savedOrgName) {
          setOrganizationName(savedOrgName);
        }
      }
      
      const activeRestaurantId =
        currentUser.user_metadata?.active_restaurant_id;
      if (activeRestaurantId) {
        try {
          const { data, error } = await supabase
            .from("restaurants")
            .select("name")
            .eq("id", activeRestaurantId)
            .single();
          if (!error && data?.name) {
            setRestaurantName(data.name);
            return;
          }
        } catch {}
      }
      // Fallback to user display name if restaurant not found
      setRestaurantName(
        currentUser.user_metadata?.full_name ||
          currentUser.email?.split("@")[0] ||
          "User"
      );
    };

    const init = async () => {
      const {
        data: { user: initialUser },
      } = await supabase.auth.getUser();
      await updateFromUser(initialUser);

      const { data: listener } = supabase.auth.onAuthStateChange(
        (_event, session) => {
          updateFromUser(session?.user || null);
        }
      );
      unsubscribe = () => listener?.subscription?.unsubscribe();
    };

    init();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    try {
      // Sign out from Supabase
      await supabase.auth.signOut();

      // Clear any local storage or session data
      localStorage.removeItem("supabase.auth.token");
      sessionStorage.clear();

      // Force redirect to welcome screen
      window.location.href = "/";
    } catch (error) {
      console.error("Logout error:", error);
      // Force redirect even if there's an error
      window.location.href = "/";
    }
  };

  const getUserDisplayName = () => {
    if (!user) return "User";
    return user.user_metadata?.full_name || user.email?.split("@")[0] || "User";
  };

  const handleManagePlans = () => {
    router.push('/manage-plans');
  };
const isMenuPage = pathname === "/menu";
  return (
    <>
      <header className="fixed top-0 left-0 right-0 bg-white flex items-center px-3 sm:px-4 md:px-6 lg:px-8 z-[60] h-16 sm:h-18 md:h-20 shadow-sm">
        {/* Left Side - Hamburger Menu and Logo */}
        <div className="flex items-center gap-2 sm:gap-3 md:gap-2 min-w-0 flex-1">
          {/* Hamburger Menu Button - Mobile Only */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-1.5 sm:p-2 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors flex-shrink-0"
          >
            <FiMenu size={20} className="sm:w-6 sm:h-6" />
          </button>
       
          <div 
            onClick={() => window.open('https://mmf.workbrink.com/', '_blank')}
            className="flex items-center gap-2 sm:gap-3 md:gap-2 cursor-pointer hover:opacity-80 transition-opacity min-w-0"
          >
            <img
              src="/Menu-Mind-logo.png"
              alt="Menu Mind"
              className="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 rounded flex-shrink-0"
            />
            <span className="text-slate-900 font-bold text-lg sm:text-xl md:text-2xl lg:text-3xl truncate">
              MenuMind
            </span>
          </div>
        </div>

        {/* Right Side - Buttons then Icons (Hidden on Mobile) */}
        {!isMenuPage && (
          <div className="ml-auto flex items-center gap-1 sm:gap-2 md:gap-3 lg:gap-4 flex-shrink-0">
            {/* Primary buttons - Hidden on Mobile */}
            <div className="hidden lg:flex items-center gap-2 xl:gap-3">
              <button
                onClick={() => {
                  setIsQRPopupOpen(true);
                }}
                className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white px-3 py-1.5 xl:px-4 xl:py-2 rounded-lg font-medium shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105 text-sm xl:text-base"
              >
                My QR
              </button>
              <button 
                onClick={handleManagePlans}
                className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white px-3 py-1.5 xl:px-4 xl:py-2 rounded-lg font-medium shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105 text-sm xl:text-base"
              >
                Manage plan/credits
              </button>
            </div>

            {/* Icons - Hidden on Mobile */}
            <div className="hidden md:flex items-center gap-1 lg:gap-2">
              {/* Help Icon */}
              <button className="text-slate-700 cursor-pointer p-1.5 lg:p-2 rounded-xl hover:bg-[#2463EB] hover:text-white transition-colors">
                <FiHelpCircle size={18} className="lg:w-5 lg:h-5" />
              </button>

              {/* Settings Icon */}
              <button className="text-slate-700 cursor-pointer p-1.5 lg:p-2 rounded-xl hover:bg-[#2463EB] hover:text-white transition-colors">
                <FiSettings size={18} className="lg:w-5 lg:h-5" />
              </button>

              {/* Notifications Icon */}
              <button className="text-slate-700 cursor-pointer p-1.5 lg:p-2 rounded-xl hover:bg-[#2463EB] hover:text-white transition-colors">
                <FiBell size={18} className="lg:w-5 lg:h-5" />
              </button>
            </div>
     
            {/* Profile button + dropdown */}
            <div className="relative flex-shrink-0"> 
              <button
                ref={dropdownButtonRef}
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                className="flex items-center gap-1 sm:gap-2 px-1 sm:px-2 py-1 rounded-md hover:bg-slate-100 cursor-pointer min-w-0"
              >
                <div className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 rounded-full bg-gray-300 flex items-center justify-center flex-shrink-0">
                  <span className="text-gray-700 text-xs font-medium">logo</span>
                </div>
                <span className="hidden sm:block text-slate-800 text-xs sm:text-sm truncate max-w-[120px] md:max-w-[160px]">
                  {selectedRestaurantName || restaurantName}
                </span>
                <HiChevronDown
                  size={14}
                  className={`flex-shrink-0 transition-transform duration-200 ${
                    showProfileDropdown ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showProfileDropdown && (
                <div
                  ref={dropdownRef}
                  className="absolute top-full right-0 bg-white border border-gray-200 rounded-lg shadow-lg min-w-48 sm:min-w-56 z-[100] mt-1 max-w-[calc(100vw-2rem)]"
                >
                  <div className="px-4 py-3 border-b border-gray-100 relative">
                    <div className="flex items-center gap-3 mt-1">
                      <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center">
                        <span className="text-white text-xs font-medium">
                          logo
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {getUserDisplayName()}
                        </p>
                        <div className="border-t border-gray-100 my-1"></div>
                        <p className="text-sm text-gray-900 truncate">
                          {organizationName || "restaurant location"}
                        </p>
                      </div>
                    </div>
                    <FiArrowRight
                      size={16}
                      className="text-gray-900 absolute top-3 right-4 cursor-pointer hover:text-gray-700 transition-colors"
                      onClick={() => setShowProfileDropdown(false)}
                    />
                  </div>

                  {/* Mobile-only buttons and icons */}
                  <div className="lg:hidden py-1 border-b border-gray-100">
                    <button
                      onClick={() => {
                        setIsQRPopupOpen(true);
                        setShowProfileDropdown(false);
                      }}
                      className="w-full px-3 sm:px-4 py-2 text-left text-sm text-gray-900 hover:bg-gray-50 transition-colors duration-200 flex items-center gap-2"
                    >
                      <FiHelpCircle size={16} />
                      My QR
                    </button>
                    <button 
                      onClick={() => {
                        handleManagePlans();
                        setShowProfileDropdown(false);
                      }}
                      className="w-full px-3 sm:px-4 py-2 text-left text-sm text-gray-900 hover:bg-gray-50 transition-colors duration-200 flex items-center gap-2"
                    >
                      <FiSettings size={16} />
                      Manage plan/credits
                    </button>
                  </div>

                  <div className="md:hidden py-1 border-b border-gray-100">
                    <button className="w-full px-3 sm:px-4 py-2 text-left text-sm text-gray-900 hover:bg-gray-50 transition-colors duration-200 flex items-center gap-2">
                      <FiHelpCircle size={16} />
                      Help
                    </button>
                    <button className="w-full px-3 sm:px-4 py-2 text-left text-sm text-gray-900 hover:bg-gray-50 transition-colors duration-200 flex items-center gap-2">
                      <FiSettings size={16} />
                      Settings
                    </button>
                    <button className="w-full px-3 sm:px-4 py-2 text-left text-sm text-gray-900 hover:bg-gray-50 transition-colors duration-200 flex items-center gap-2">
                      <FiBell size={16} />
                      Notifications
                    </button>
                  </div>

                  <div className="py-1">
                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                      }}
                      className="w-full px-3 sm:px-4 py-2 text-left text-sm text-gray-900 hover:bg-gray-50 transition-colors duration-200"
                    > 
                      View Analytic Dashboard
                    </button>
                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                      }}
                      className="w-full px-3 sm:px-4 py-2 text-left text-sm text-gray-900 hover:bg-gray-50 transition-colors duration-200"
                    >
                      Settings
                    </button>
                    <button
                      onClick={() => {
                        setShowProfileDropdown(false);
                      }}
                      className="w-full px-3 sm:px-4 py-2 text-left text-sm text-gray-900 hover:bg-gray-50 transition-colors duration-200"
                    >
                      Help & Support
                    </button>
                  </div>
                  <div className="px-3 sm:px-4 py-2 border-t border-gray-100">
                    <div className="flex justify-end">
                      <button
                        onClick={handleLogout}
                        className="text-sm text-[#51A8FE] hover:text-[#000000] transition-colors duration-200 flex items-center gap-1 cursor-pointer"
                      >
                        log out
                        <FiChevronRight size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* QR Code Popup */}
      {!isMenuPage && (
        <QRCodePopup
          isOpen={isQRPopupOpen}
          onClose={() => setIsQRPopupOpen(false)}
        />
      )}
    </>
  );
}                     
