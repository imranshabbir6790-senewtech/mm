import { useState, useEffect } from "react";
import { supabase } from "../services/supabase";
import { FiMenu, FiX } from "react-icons/fi";

export default function Sidebar({ 
  active,
  onSelect,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
  activeRestaurantId, // Add this prop to receive the active restaurant ID
  navItems =  [
    { id: "locations", label: "My locations" },
    {
      id: "menu",
      label: "My menu",
      hasDropdown: true,
      // Fixed subItems for Food and Beverages
      subItems: [
        { id: "food", label: "Food", type: "food" },
        { id: "beverages", label: "Beverages", type: "beverage" }
      ],
    },
    { id: "recipes", label: "My Recipes" },
    { id: "admin", label: "Admin Dashboard" },
    { id: "analytics", label: "Analytics" },
    { id: "chat", label: "Chat" },
  ],
}) {
  Sidebar.defaultProps = {
    active: "locations",
    onSelect: () => {},
    activeRestaurantId: null,
  };

  const [user, setUser] = useState(null);
  const [restaurantId, setRestaurantId] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);

  // Use the activeRestaurantId prop if provided, otherwise fall back to local state
  const currentRestaurantId = activeRestaurantId || restaurantId;

  useEffect(() => {
    const checkMobile = () => {
      const isMobileView = window.innerWidth <= 768;
      setIsMobile(isMobileView);
      console.log('Mobile check:', { width: window.innerWidth, isMobile: isMobileView, isMobileMenuOpen });
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, [isMobileMenuOpen]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) {
        setUser(data.user);
        const activeRestaurantId = data.user.user_metadata?.active_restaurant_id;
        if (activeRestaurantId) {
          setRestaurantId(activeRestaurantId);
        }
      }
    });
  }, []);

  // Update local restaurantId when activeRestaurantId prop changes
  useEffect(() => {
    if (activeRestaurantId) {
      setRestaurantId(activeRestaurantId);
    }
  }, [activeRestaurantId]);

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();

      // Clear any local storage or session data
      localStorage.removeItem("supabase.auth.token");
      sessionStorage.clear();

      // Force redirect to main page
      window.location.href = "/";
    } catch (error) {
      console.error("Logout error:", error);
      // Force redirect even if there's an error
      window.location.href = "/";
    }
  };

  // const navItems = [
  //   { id: "locations", label: "My locations" },
  //   {
  //     id: "menu",
  //     label: "My menu",
  //     hasDropdown: true,
  //     // Fixed subItems for Food and Beverages
  //     subItems: [
  //       { id: "food", label: "Food", type: "food" },
  //       { id: "beverages", label: "Beverages", type: "beverage" }
  //     ],
  //   },
  //   { id: "recipes", label: "My Recipes" },
  //   { id: "admin", label: "Admin Dashboard" },
  //   { id: "analytics", label: "Analytics" },
  //   { id: "chat", label: "Chat" },
  // ];

  const handleItemClick = (item) => {
    if (item.hasDropdown) {
      if (openDropdown === item.id) {
        // If dropdown is already open, close it and navigate to the main menu
        setOpenDropdown(null);
        onSelect(item.id);
        if (isMobile) {
          setIsMobileMenuOpen(false);
        }
      } else {
        // Open the dropdown
        setOpenDropdown(item.id);
      }
    } else {
      onSelect(item.id);
      if (isMobile) {
        setIsMobileMenuOpen(false);
      }
    }
  };

  const handleSubItemClick = (subItem) => {
    // Pass menu type as 'food' or 'beverage'
    onSelect("menu", subItem.id, subItem.type); // subItem.type is 'food' or 'beverage'
    if (isMobile) {
      setIsMobileMenuOpen(false);
    }
  };

  // Debug logging
  console.log('Sidebar render:', { isMobile, isMobileMenuOpen, active });

  return (
    <>
      {/* Mobile Overlay - Only visible on mobile */}
      {isMobile && isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[85] md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <nav
        className={`fixed left-0 w-64 h-screen flex flex-col bg-white border-r border-gray-200 transition-all duration-300 ${
          isMobile
            ? `${
                isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
              } w-[85vw] max-w-80 top-0 shadow-2xl z-[90]`
            : "translate-x-0 top-20 z-[50]"
        }`}
      >
        {/* Mobile Header with Close Button - Only visible on mobile */}
        {isMobile && (
          <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-white">
            <h2 className="text-lg font-semibold text-slate-900">
              Menu
            </h2>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-2 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <FiX size={20} />
            </button>
          </div>
        )}

        {/* Navigation Items */}
        <div className="px-4 flex-1 pt-4">
          {navItems.map((item) => (
            <div key={item.id}>
              <button
                className={`w-full px-4 py-2.5 text-left cursor-pointer mb-1 rounded-xl transition-all duration-200 font-sans flex items-center justify-between ${
                  active === item.id ||
                  (item.subItems &&
                    item.subItems.some((subItem) => active === subItem.id))
                    ? "bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white font-semibold shadow"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
                onClick={() => handleItemClick(item)}
              >
                <span>{item.label}</span>
                {item.hasDropdown && (
                  <svg
                    className={`w-4 h-4 transition-transform duration-200 ${
                      openDropdown === item.id ? "rotate-180" : ""
                    }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                )}
              </button>

              {/* Dropdown Submenu */}
              {item.hasDropdown && openDropdown === item.id && (
                <div className="ml-4 border-l-2 border-gray-100 pl-4 max-h-64 overflow-y-auto scrollbar-hide">
                  {item.subItems.map((subItem) => (
                    <button
                      key={subItem.id}
                      className={`w-full px-4 py-2 text-left cursor-pointer mb-1 rounded-lg transition-all duration-200 font-sans flex items-center ${
                        active === subItem.id
                          ? "text-gray-900 font-semibold bg-blue-100 border-l-2 border-blue-400"
                          : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                      }`}
                      onClick={() => handleSubItemClick(subItem)}
                    >
                      {subItem.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* User Section */}
        {/* {user && (
          <div className="mx-5 mb-4 p-4 flex flex-col items-start gap-2 bg-white/10 rounded-xl">
            <div className="flex items-center gap-2">
              <img 
                src="/default-avatar.png" 
                alt="avatar" 
                className="w-8 h-8 rounded-full"
              />
              <span className="text-sm text-white overflow-hidden text-ellipsis whitespace-nowrap max-w-36">
                {user.email}
              </span>
            </div>
            <button 
              onClick={handleLogout} 
              className="bg-none border-none text-red-200 text-sm p-0 cursor-pointer font-medium"
            >
              Logout
            </button>
          </div>
        )} */}
      </nav>

      {/* Hide scrollbar for dropdown */}
      <style jsx>{`
        .scrollbar-hide {
          -ms-overflow-style: none; /* Internet Explorer 10+ */
          scrollbar-width: none; /* Firefox */
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none; /* Safari and Chrome */
        }
      `}</style>
    </>
  );
}
