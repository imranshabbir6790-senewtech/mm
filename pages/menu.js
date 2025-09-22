import React from 'react';
import Head from "next/head";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import MyMenus from "../components/MyMenus";
import MenuRecipe from "../components/MenuRecipe";
import Chat from "./chat";
import { useRouter } from "next/router";
import { useState, useEffect } from "react";
import { useSearchParams } from 'next/navigation';

const Menu = () => {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [activeMenu, setActiveMenu] = useState("chat");
    const [selectedCategoryId, setSelectedCategoryId] = useState(null);
    const [activeCategoryId, setActiveCategoryId] = useState(null);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [activeRestaurantId, setActiveRestaurantId] = useState(null);
    const [activeRestaurantName, setActiveRestaurantName] = useState("");
    const searchParams = useSearchParams()
    const restaurantId = searchParams.get("restaurant_id");

    useEffect(() => {
        console.log({restaurantId});
        setActiveRestaurantId(restaurantId);
    }, [restaurantId]);

    const handleRestaurantChange = (newRestaurantId, newRestaurantName = "") => {
        setActiveRestaurantId(newRestaurantId);
        setActiveRestaurantName(newRestaurantName);
      };

    const navItems = [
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
        { id: "chat", label: "Chat" },
      ];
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
                navItems={navItems}
              />
    
              <main className="flex-1 min-h-0 flex flex-col ml-64 md:ml-64 bg-[#F9FAFD] overflow-y-auto">
                <div className="p-4 md:p-6">
                  <div className="max-w-6xl mx-auto   z-10">
                    <div className="bg-white rounded-2xl p-6 ">
                    
                     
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
};

export default Menu;