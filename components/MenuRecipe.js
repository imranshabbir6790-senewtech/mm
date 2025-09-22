import {
  useUpdateMenuItemMutation,
  useDeleteMenuItemMutation,
  useGetCategoriesWithRecipesQuery,
  useUpdateActiveRestaurantMutation,
  useAddMenuItemMutation,
  useToggleMenuMutation,
  useMenuOverrideMutation,
  useGetRestaurantsPublicQuery
} from "../services/api/Api";
import ConfirmDialog from "./ConfirmDialog";
import { supabase } from "../services/supabase";
import { showSuccessToast, showErrorToast } from "../utils/toastConfig";
import {
  FiSearch,
  FiX,
  FiChevronDown, 
  FiChevronUp,
  FiEdit3,
  FiTrash2,
  FiUpload,
  FiPlus 
} from "react-icons/fi";

import React, { useState, useEffect, useRef } from "react";
const HiChevronDown = require("react-icons/hi").HiChevronDown;
import RecipeSkeleton from "./RecipeSkeleton";
import AddMenuItemModal from "./AddMenuItemModal";
import { usePathname, useSearchParams } from "next/navigation";
import "./styles/MenuRecipe.css";

export default function MenuRecipe({ onRestaurantChange = () => {} }) {
  const searchParams = useSearchParams();
  const restaurantId = searchParams.get("restaurant_id");
  const pathname = usePathname();
  const isMenuPage = pathname === "/menu";
  const [credits, setCredits] = useState(null);
  const [restaurants, setRestaurants] = useState([]);
  const [selected, setSelected] = useState("");
  const [activeRestaurantId, setActiveRestaurantId] = useState(null);
  const [updateActiveRestaurant, { isLoading: isUpdatingRestaurant }] = useUpdateActiveRestaurantMutation();
  const [uploading, setUploading] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [parsed, setParsed] = useState([]);
  const [checked, setChecked] = useState([]);
  const [showOverlay, setShowOverlay] = useState(false);
  const [dbRecipes, setDbRecipes] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [category, setCategory] = useState("All");
  const [showDeleteAll, setShowDeleteAll] = useState(false);
  const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [deleteName, setDeleteName] = useState("");

   // Add missing hooks and state to resolve undeclared variable errors
  const [searchTerm, setSearchTerm] = useState("");
  const {
    data: categoriesWithRecipess = { categories: [] },
    isLoading: categoriesLoading,
    isError: categoriesError,
    refetch: refetchCategoriesWithRecipes,
  } = useGetCategoriesWithRecipesQuery(                                                                                                                                                                                                                                                           
    { restaurantId: activeRestaurantId || '' },
    {
      skip: !activeRestaurantId,
    }
  );
  const { data: apiRestaurantsPublic = { categories: [] }, isLoading: isLoadingRestaurantsPublic } =
  useGetRestaurantsPublicQuery({
    restaurantId: restaurantId,
  }, {
    skip: !restaurantId,
  });

  const categoriesWithRecipes = isMenuPage ? apiRestaurantsPublic : categoriesWithRecipess;

  const [updateMenuItem, { isLoading: isUpdating }] = useUpdateMenuItemMutation();
  const [deleteMenuItem] = useDeleteMenuItemMutation();
  const [toggleMenu, { isLoading: isTogglingMenu }] = useToggleMenuMutation();
  const [menuOverride, { isLoading: isOverriding }] = useMenuOverrideMutation();
  const [error, setError] = useState("");
  
  // Edit modal logic - using AddMenuItemModal
  const [editingMenuItem, setEditingMenuItem] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  // Function to handle editing menu items
  const handleEditMenuItem = (item) => {
    setIsEditing(true);
    setEditingMenuItem(item);
    setShowAddMenuModal(true);
  };

  const handleModalSuccess = () => {
    // Store current expanded state before refetching
    const currentExpandedState = { ...expandedCategories };
    
    refetchCategoriesWithRecipes();
    
    // Restore expanded state after refetch - use longer timeout to ensure data is loaded
    setTimeout(() => {
      setExpandedCategories(currentExpandedState);
    }, 200);
  };

  const handleModalClose = () => {
    setShowAddMenuModal(false);
    setIsEditing(false);
    setEditingMenuItem(null);
  };

  // Expanded categories state - initialize with all categories collapsed
  const [expandedCategories, setExpandedCategories] = useState({});
  
  // Ref to track if this is the initial load
  const isInitialLoad = useRef(true);

  // Availability toggles for menu items
  const [availabilityToggles, setAvailabilityToggles] = useState({});
  
  // Master Mind access control
  const [isMasterMind, setIsMasterMind] = useState(false);

  // Price editing state 
  const [editingPrice, setEditingPrice] = useState(null);
  const [newPrice, setNewPrice] = useState("");
  const [showPriceModal, setShowPriceModal] = useState(false);

  // Add states and handlers for Add Menu Item modal from MyMenus.js
  const [showAddMenuModal, setShowAddMenuModal] = useState(false);

  // Add menu item submit
  const [addMenuItem, { isLoading: isAddingMenuItem }] = useAddMenuItemMutation();

  // New states and handlers for Add Menu Item modal
  const [internalCategoryId, setInternalCategoryId] = useState("");
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [focusStates, setFocusStates] = useState({
    location: false,
    category: false,
    recipe: false, 
    allergens: false,
    pairing: false,
    beverageRecipe: false,
  });
  const handleFocus = (fieldName) => {
    setFocusStates((prev) => ({ ...prev, [fieldName]: true }));
  };
  const handleBlur = (fieldName) => {
    setFocusStates((prev) => ({ ...prev, [fieldName]: false }));
  };
  const handleSelectChange = (fieldName) => {
    setFocusStates((prev) => ({ ...prev, [fieldName]: false }));
  };

  const handleAddCategory = () => {
    if (newCategoryName.trim()) {
      // For now, just close the modal and show success
      // In a real implementation, you'd call an API to create the category
      setShowAddCategoryModal(false);
      setNewCategoryName("");
      showSuccessToast("Category added successfully!");
    }
  };

  // Fetch categories for dropdown
  const { data: apiCategoriesRaw = { categories: [] } } = useGetCategoriesWithRecipesQuery(
    { restaurantId: activeRestaurantId || '' },
    { skip: !activeRestaurantId }
  );
  console.log({apiCategoriesRaw})
  const apiCategories = Array.isArray(apiCategoriesRaw.categories)
    ? apiCategoriesRaw.categories
    : [];

  // Extract all dish names for suggested pairings (both food and beverage)
  const beverageDishNames = (() => {
    const categoriesData = apiCategoriesRaw.categories || [];
    const dishNames = [];
    
    // Get dishes from both food and beverage categories for suggested pairings
    categoriesData.forEach(category => {
      if (category.recipes) {
        category.recipes.forEach(recipe => {
          if (recipe.name) {
            dishNames.push(recipe.name);
          }
        });
      }
    });
    
    console.log('Extracted dish names for suggested pairings:', dishNames);
    return dishNames;
  })();

  useEffect(() => {
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: rest } = await supabase
        .from("restaurants")
        .select("*")
        .eq("owner_id", user.id)
        .order("name");
      setRestaurants(rest || []);

      const id = user.user_metadata?.active_restaurant_id || null;
      if (id && rest?.some((r) => r.id === id)) {
        setActiveRestaurantId(id);
        const restaurant = rest.find(r => r.id === id);
        const restaurantName = restaurant ? restaurant.name : "";
        const isMasterMindRestaurant = restaurant ? (restaurant.is_mastermind === true) : false;
        console.log("Setting isMasterMind on initial load:", isMasterMindRestaurant, "Restaurant:", restaurant);
        setIsMasterMind(isMasterMindRestaurant);
        onRestaurantChange(id, restaurantName); // Notify parent component
      } else if (id) {
        // await supabase.auth.updateUser({ data: { active_restaurant_id: null } });
      }

      const { data: info } = await supabase
        .from("user_information")
        .select("credits_remaining")
        .eq("user_id", user.id)
        .single();
      if (info) setCredits(info.credits_remaining);
    })();
  }, [onRestaurantChange]);

  useEffect(() => {
    if (activeRestaurantId && !selected) {
      setSelected(activeRestaurantId);
      const restaurant = restaurants.find(r => r.id === activeRestaurantId);
      const restaurantName = restaurant ? restaurant.name : "";
      const isMasterMindRestaurant = restaurant ? (restaurant.is_mastermind === true) : false;
      setIsMasterMind(isMasterMindRestaurant);
      onRestaurantChange(activeRestaurantId, restaurantName); // Notify parent component
    }
  }, [activeRestaurantId, selected, onRestaurantChange, restaurants]);

  // Refetch categories when activeRestaurantId changes
  useEffect(() => {
    if (activeRestaurantId) {
      refetchCategoriesWithRecipes();
    }
  }, [activeRestaurantId]);

  useEffect(() => {
    if (!selected) {
      setDbRecipes([]);
      return;
    }
    supabase
      .from("recipes")
      .select("*")
      .eq("restaurant_id", selected)
      .then(({ data }) => setDbRecipes(data || []));
  }, [selected]);

  // Initialize/merge expanded state when categories change, preserving current open state
  useEffect(() => {
    if (categoriesWithRecipes.categories.length > 0) {
      if (isInitialLoad.current) {
        // Only set initial state on first load
        const initialState = {};
        categoriesWithRecipes.categories.forEach((cat) => {
          initialState[cat.name] = false;
        });
        setExpandedCategories(initialState);
        isInitialLoad.current = false;
      } else {
        // On subsequent changes, preserve current expanded state and add new categories
        setExpandedCategories((prev) => {
          const nextState = { ...prev };
          // Add any new categories as collapsed by default
          categoriesWithRecipes.categories.forEach((cat) => {
            if (nextState[cat.name] === undefined) {
              nextState[cat.name] = false;
            }
          });
          // Remove categories that no longer exist
          Object.keys(nextState).forEach((name) => {
            if (!categoriesWithRecipes.categories.some((cat) => cat.name === name)) {
              delete nextState[name];
            }
          });
          return nextState;
        });
      }
    }
  }, [categoriesWithRecipes.categories]);

  // Initialize expanded categories when data first loads
  useEffect(() => {
    if (categoriesWithRecipes.categories && categoriesWithRecipes.categories.length > 0 && isInitialLoad.current) {
      const initialState = {};
      categoriesWithRecipes.categories.forEach((cat) => {
        initialState[cat.name] = false;
      });
      setExpandedCategories(initialState);
      isInitialLoad.current = false;
    }
  }, [categoriesWithRecipes.categories]);

  // Store original expanded state to restore when search is cleared
  const [originalExpandedState, setOriginalExpandedState] = useState({});
  const [isSearching, setIsSearching] = useState(false);

  // Auto-expand categories when searching
  useEffect(() => {
    if (searchTerm.trim() && categoriesWithRecipes.categories) {
      // Store current state as original if this is the first search
      if (!isSearching) {
        setOriginalExpandedState({ ...expandedCategories });
        setIsSearching(true);
      }
      
      const categoriesToExpand = {};
      
      categoriesWithRecipes.categories.forEach((cat) => {
        // Check if this category has any recipes that match the search term
        const hasMatchingRecipes = (cat.recipes || []).some((recipe) => {
          const searchLower = searchTerm.toLowerCase();
          const matchesRecipeName = recipe.name?.toLowerCase().includes(searchLower);
          const matchesCategoryName = cat.name?.toLowerCase().includes(searchLower);
          return matchesRecipeName || matchesCategoryName;
        });
        
        // If category has matching recipes, expand it
        if (hasMatchingRecipes) {
          categoriesToExpand[cat.name] = true;
        }
      });
      
      // Update expanded categories to show only matching ones
      setExpandedCategories(categoriesToExpand);
    } else if (isSearching && !searchTerm.trim()) {
      // Restore original state when search is cleared
      setExpandedCategories(originalExpandedState);
      setIsSearching(false);
      // Clear the original state to prevent interference with other operations
      setOriginalExpandedState({});
    }
  }, [searchTerm, categoriesWithRecipes.categories]);

  // Initialize availability toggles when data loads
  useEffect(() => {
    if (categoriesWithRecipes.categories && categoriesWithRecipes.categories.length > 0) {
      const initialToggles = {};
      categoriesWithRecipes.categories.forEach(category => {
        if (category.recipes) {
          category.recipes.forEach(recipe => {
            // Use actual availability from API, default to true if not specified
            const availability = recipe.availability !== undefined ? recipe.availability : true;
            initialToggles[recipe.id] = availability;
            console.log(`Initializing recipe ${recipe.id} (${recipe.name}) availability:`, availability);
          });
        }
      });
      if (Object.keys(initialToggles).length > 0) {
        console.log('Setting initial availability toggles:', initialToggles);
        setAvailabilityToggles(initialToggles);
      }
    }
  }, [categoriesWithRecipes.categories]);

  const toggleAvailability = async (itemId) => {
    // Get current state for potential rollback
    const currentState = availabilityToggles[itemId];
    const newState = !currentState;
    
    // Optimistic update for better UX
    setAvailabilityToggles((prev) => ({
      ...prev,
      [itemId]: newState,
    }));

    try {
      const response = await menuOverride({
        restaurantId: activeRestaurantId,
        overrides: [
          {
            recipeId: itemId,
            availability: newState
          }
        ]
      }).unwrap();
      console.log('Override API response:', response);
      showSuccessToast("Availability updated successfully!");
    } catch (error) {
      console.error("Error toggling availability:", error);
      
      // Rollback optimistic update on error
      setAvailabilityToggles((prev) => ({
        ...prev,
        [itemId]: currentState,
      }));
      
      // Only show error toast if it's a real error, not a cancelled request
      if (error.status !== "CANCELLED" && error.status !== "TIMEOUT") {
        // Extract error message from the response
        let errorMessage = "Failed to update availability. Please try again.";
        
        if (error.data && error.data.error) {
          errorMessage = error.data.error;
        } else if (error.data && error.data.message) {
          errorMessage = error.data.message;
        } else if (error.error && error.error.data && error.error.data.error) {
          errorMessage = error.error.data.error;
        } else if (error.error && error.error.data && error.error.data.message) {
          errorMessage = error.error.data.message;
        } else if (typeof error.data === 'string') {
          errorMessage = error.data;
        } else if (typeof error.error === 'string') {
          errorMessage = error.error;
        }
        
        showErrorToast(errorMessage);
      }
    }
  };

  const handlePriceEdit = (recipe) => {
    setEditingPrice(recipe);
    setNewPrice(recipe.price?.replace('$', '') || '');
    setShowPriceModal(true);
  };

  const handlePriceUpdate = async () => {
    if (!editingPrice || !newPrice.trim()) return;

    try {
      await menuOverride({
        restaurantId: activeRestaurantId,
        overrides: [
          {
            recipeId: editingPrice.id,
            price: newPrice.trim()
          }
        ]
      }).unwrap();
      
      showSuccessToast("Price updated successfully!");
      setShowPriceModal(false);
      setEditingPrice(null);
      setNewPrice("");
      refetchCategoriesWithRecipes();
    } catch (error) {
      console.error("Error updating price:", error);
      
      // Extract error message from the response
      let errorMessage = "Failed to update price. Please try again.";
      
      if (error.data && error.data.error) {
        errorMessage = error.data.error;
      } else if (error.data && error.data.message) {
        errorMessage = error.data.message;
      } else if (error.error && error.error.data && error.error.data.error) {
        errorMessage = error.error.data.error;
      } else if (error.error && error.error.data && error.error.data.message) {
        errorMessage = error.error.data.message;
      } else if (typeof error.data === 'string') {
        errorMessage = error.data;
      } else if (typeof error.error === 'string') {
        errorMessage = error.error;
      }
      
      showErrorToast(errorMessage);
    }
  };

  const getDisplayableString = (value) => {
    if (Array.isArray(value)) {
      // Handle array of ingredient objects - extract names
      if (value.length > 0 && typeof value[0] === 'object' && value[0] !== null) {
        // Check if these are ingredient objects with 'name' property
        if (value[0].name) {
          return value.map(ingredient => ingredient.name).join(", ");
        }
      }
      // Handle regular array of strings
      return value.join(", ");
    }
    return value || "";
  };

  const toggleCategory = (cat) => {
    setExpandedCategories((prev) => {
      const newState = {};
      // Close all categories first
      Object.keys(prev).forEach((key) => { 
        newState[key] = false;
      });
      // Open only the clicked category
      newState[cat] = !prev[cat];
      return newState;
    });
  };


  // Handle location change: update session and refetch categories
  const handleLocationChange = async (e) => {
    const newRestaurantId = e.target.value;
    setSelected(newRestaurantId);
    setActiveRestaurantId(newRestaurantId);
    
    // Store current expanded state before changing restaurant
    const currentExpandedState = { ...expandedCategories };
    
    // Find the restaurant and check if it's MasterMind
    const selectedRestaurant = restaurants.find(r => r.id === newRestaurantId);
    const restaurantName = selectedRestaurant ? selectedRestaurant.name : "";
    const isMasterMindRestaurant = selectedRestaurant ? (selectedRestaurant.is_mastermind === true) : false;
    console.log("Setting isMasterMind on dropdown change:", isMasterMindRestaurant, "Selected Restaurant:", selectedRestaurant);
    setIsMasterMind(isMasterMindRestaurant);
    
    try {
      await updateActiveRestaurant(newRestaurantId).unwrap();
      refetchCategoriesWithRecipes();
      onRestaurantChange(newRestaurantId, restaurantName);
      
      // Restore expanded state after refetch - use longer timeout to ensure data is loaded
      setTimeout(() => {
        setExpandedCategories(currentExpandedState);
      }, 200);
    } catch (err) {
      showErrorToast("Failed to update active restaurant");
    }
  };

  if (categoriesLoading) return <RecipeSkeleton />;
  if (categoriesError)
    return (
      <div className="w-full text-center p-8 text-red-500">
        Error fetching categories. Please try again later.
      </div>
    ); 
  
  return (
    <div className="w-full px-6 py-8">
      <div className="max-w-6xl mx-auto">
        <div className="mobile-header flex flex-col sm:flex-row justify-between items-start sm:items-center mb-2 gap-4">
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">My menu</h1>
          <div className="mobile-header-controls flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full sm:w-auto">
            <div className="mobile-search relative w-full sm:w-64">
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-10 py-2 border border-gray-300 rounded-lg text-base w-full bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm("")}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 bg-none border-none text-gray-400 cursor-pointer text-lg hover:text-gray-600"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
            {isMasterMind && !isMenuPage && (
              <button
                className="mobile-button px-4 sm:px-5 py-2 rounded-lg bg-gradient-to-r from-[#1F74F2] to-[#7C3AED] text-white font-semibold shadow hover:from-[#1558b0] hover:to-[#5a249e] transition-all text-sm sm:text-base flex items-center gap-2 w-full sm:w-auto justify-center"
                onClick={() => {
                  setIsEditing(false);
                  setEditingMenuItem(null);
                  setShowAddMenuModal(true);
                }}
              >
                <span className="text-xl">+</span> Add menu item
              </button>
            )}
          </div>
        </div>  
        {!isMenuPage && (
          <div className="flex flex-col sm:flex-row gap-2 mb-6">
            <div className="w-full sm:max-w-xs">
              {restaurants.length > 0 ? (
                <select
                  id="restaurant-select"
                  value={selected}
                  onChange={handleLocationChange}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-base bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm w-full"
                  disabled={isUpdatingRestaurant}
                >
                  {[...restaurants]
                    .sort((a, b) => {
                      // MASTER MIND restaurants (is_mastermind: true) should appear first
                      if (a.is_mastermind === true && b.is_mastermind !== true) return -1;
                      if (a.is_mastermind !== true && b.is_mastermind === true) return 1;
                      // If both have same mastermind status, sort alphabetically by name
                      return a.name.localeCompare(b.name);
                    })
                    .map(rest => (
                      <option key={rest.id} value={rest.id}>
                        {rest.name}
                      </option>
                    ))}
                </select>
              ) : (
                <div className="px-3 py-2 border border-gray-300 rounded-lg text-base bg-gray-50 text-gray-500 w-full">
                  No restaurants available
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* Show message when no restaurant is selected */}
        {!selected && restaurants.length > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6 text-center">
            <div className="text-blue-800">
              <p className="text-lg font-medium mb-2">Welcome to Menu Management!</p>
              <p className="text-sm">Please select a restaurant location from the dropdown above to view and manage your menu categories and items.</p>
            </div>
          </div>
        )}
        <div>
          {(() => {
            const filteredCategories = categoriesWithRecipes.categories.length > 0 ? 
              categoriesWithRecipes.categories
                .map((cat) => {
                                const categoryRecipes = (cat.recipes || []).filter((recipe) => {
                // If search term is empty or only whitespace, show all recipes
                if (!searchTerm.trim()) {
                  return true;
                }
                const searchLower = searchTerm.toLowerCase();
                const matchesRecipeName = recipe.name?.toLowerCase().includes(searchLower);
                const matchesCategoryName = cat.name?.toLowerCase().includes(searchLower);
                return matchesRecipeName || matchesCategoryName;
              });
                  return { ...cat, filteredRecipes: categoryRecipes };
                })
                .filter((cat) => cat.filteredRecipes.length > 0) // Only show categories with matching recipes
              : [];

            return filteredCategories.length > 0 ? (
              filteredCategories.map((cat) => (
                <div key={cat.id} className="bg-white rounded-2xl shadow border border-gray-200 p-4 mb-6">
                  <div className="flex flex-row justify-between items-center mb-4">
                    <h2 className="text-2xl font-semibold text-gray-900">{cat.name}</h2>
                    <button
                      onClick={() => toggleCategory(cat.name)}
                      className="flex items-center justify-center w-8 h-8"
                      title={expandedCategories[cat.name] ? "Collapse" : "Expand"}
                    >
                      {expandedCategories[cat.name] ? (
                        <FiChevronUp className="text-gray-400 w-6 h-6" />
                      ) : (
                        <FiChevronDown className="text-gray-400 w-6 h-6" />
                      )}
                    </button>
                  </div>
                  {expandedCategories[cat.name] && (
                  <div className="overflow-x-auto lg:overflow-x-visible">
                    <div className="table-container">
                      <div className="table-container">
                        <table className="mobile-table table" style={{tableLayout: 'fixed'}}>
                        <thead>
                          <tr className="border-b border-gray-200">
                            <th className="px-6 py-2 text-left text-sm font-medium text-gray-500 min-w-[160px]">Dish name</th>
                            <th className="px-6 py-2 text-left text-sm font-medium text-gray-500 min-w-[200px]">Ingredients</th>
                            <th className="px-6 py-2 text-left text-sm font-medium text-gray-500 min-w-[160px]">Allergens</th>
                            <th className="px-4 py-2 text-left text-sm font-medium text-gray-500 min-w-[120px]">
                              Dietary tags
                              {/* <div className="text-xs text-gray-400 font-normal mt-1">
                                V=Vegetarian, VG=Vegan, GF=Gluten-free, DF=Dairy free, NF=Nut-free, H=Halal, K=Kosher, LC=Low-Carb/Keto
                              </div> */}
                            </th>
                            <th className="px-4 py-2 text-left text-sm font-medium text-gray-500">Price</th>
                            <th className="px-4 py-2 text-left text-sm font-medium text-gray-500 w-[160px] whitespace-nowrap">Suggested pairing</th>
                            {!isMasterMind && !isMenuPage && (
                              <th className="px-4 py-2 text-center text-sm font-medium text-gray-500 w-[100px]">Availability</th>
                            )}
                            {isMasterMind && !isMenuPage && (
                              <th className="px-2 py-2 text-center w-20">
                                <button className="flex items-center justify-center w-full" title="More options">
                                  {/* <svg width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="5" cy="12" r="2" fill="#A1A1AA"/><circle cx="12" cy="12" r="2" fill="#A1A1AA"/><circle cx="19" cy="12" r="2" fill="#A1A1AA"/></svg> */}
                                </button>
                              </th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-100">
                          {cat.filteredRecipes.map((recipe) => (
                            <tr key={recipe.id} className="hover:bg-slate-50">
                              <td className="px-6 py-2 align-middle min-w-[160px] font-semibold text-sm text-gray-900">
                                {recipe.name}
                              </td>
                              <td className="px-6 py-2 align-middle min-w-[200px] text-sm text-gray-500">
                                {getDisplayableString(recipe.ingredients)}
                              </td>
                              <td className="px-6 py-2 align-middle min-w-[160px]">
                                <div className="flex flex-wrap gap-1 min-h-[32px] max-w-[180px]">
                                  {Array.isArray(recipe.allergens)
                                    ? recipe.allergens.map((allergen, idx) => (
                                        <span key={idx} className="mobile-allergen-tags bg-[#7C3AED] text-white text-sm font-semibold px-2 py-1.5 rounded-full min-w-[50px] text-center whitespace-nowrap">{allergen}</span>
                                      ))
                                    : recipe.allergens && (
                                        <span className="mobile-allergen-tags bg-[#7C3AED] text-white text-sm font-semibold px-2 py-1.5 rounded-full min-w-[50px] text-center whitespace-nowrap">{recipe.allergens}</span>
                                      )}
                                </div>
                              </td>
                              <td className="px-4 py-2 align-middle min-w-[120px]">
                                <div className="flex flex-wrap gap-1 min-h-[32px] max-w-[120px]">
                                  {recipe.dietary_tags && (
                                    <>
                                      {(Array.isArray(recipe.dietary_tags) ? recipe.dietary_tags.includes('Vegetarian') : recipe.dietary_tags.Vegetarian) && (
                                        <span className="mobile-dietary-tags bg-green-100 text-green-800 text-xs font-medium px-2 py-1 rounded-full">Vegetarian</span>
                                      )}
                                      {(Array.isArray(recipe.dietary_tags) ? recipe.dietary_tags.includes('Vegan') : recipe.dietary_tags.Vegan) && (
                                        <span className="mobile-dietary-tags bg-green-100 text-green-800 text-xs font-medium px-2 py-1 rounded-full">Vegan</span>
                                      )}
                                      {(Array.isArray(recipe.dietary_tags) ? recipe.dietary_tags.includes('GlutenFree') : recipe.dietary_tags.GlutenFree) && (
                                        <span className="mobile-dietary-tags bg-blue-100 text-blue-800 text-xs font-medium px-2 py-1 rounded-full">Gluten-Free</span>
                                      )}
                                      {(Array.isArray(recipe.dietary_tags) ? recipe.dietary_tags.includes('Halal') : recipe.dietary_tags.Halal) && (
                                        <span className="mobile-dietary-tags bg-purple-100 text-purple-800 text-xs font-medium px-2 py-1 rounded-full">Halal</span>
                                      )}
                                      {(Array.isArray(recipe.dietary_tags) ? recipe.dietary_tags.includes('Kosher') : recipe.dietary_tags.Kosher) && (
                                        <span className="mobile-dietary-tags bg-blue-100 text-blue-800 text-xs font-medium px-2 py-1 rounded-full">Kosher</span>
                                      )}
                                      {(Array.isArray(recipe.dietary_tags) ? recipe.dietary_tags.includes('DairyFree') : recipe.dietary_tags.DairyFree) && (
                                        <span className="mobile-dietary-tags bg-purple-100 text-purple-800 text-xs font-medium px-2 py-1 rounded-full">Dairy-Free</span>
                                      )}
                                      {(Array.isArray(recipe.dietary_tags) ? recipe.dietary_tags.includes('NutFree') : recipe.dietary_tags.NutFree) && (
                                        <span className="mobile-dietary-tags bg-orange-100 text-orange-800 text-xs font-medium px-2 py-1 rounded-full">Nut-Free</span>
                                      )}
                                      {(Array.isArray(recipe.dietary_tags) ? recipe.dietary_tags.includes('LowCarb') : recipe.dietary_tags.LowCarb) && (
                                        <span className="mobile-dietary-tags bg-pink-100 text-pink-800 text-xs font-medium px-2 py-1 rounded-full">Low-Carb</span>
                                      )}
                                    </>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-2 align-middle text-left font-medium text-sm text-gray-900">
                                <div className="flex items-center gap-2">
                                  <span>{recipe.price}</span>
                                  {!isMasterMind && !isMenuPage && (
                                    <button
                                      onClick={() => handlePriceEdit(recipe)}
                                      className="text-blue-500 hover:text-blue-700 p-1 rounded"
                                      title="Edit price"
                                    >
                                      <FiEdit3 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-2 align-middle w-[160px] text-sm text-gray-500 whitespace-nowrap overflow-hidden text-ellipsis">
                                {(() => {
                                  // Debug logging to see what fields are available
                                  if (recipe.id === 1) { // Only log for first item to avoid spam
                                    console.log("Recipe data structure:", recipe);
                                  }
                                  
                                  // Try multiple possible field names for wine/beer pairing
                                  const pairingData = recipe.wine_beer_pairing || 
                                                    recipe.suggestedPairing || 
                                                    recipe.suggested_pairing ||
                                                    recipe.wineBeerPairing ||
                                                    recipe.pairing ||
                                                    "";
                                  
                                  return pairingData;
                                })()}
                              </td>
                              {!isMasterMind && !isMenuPage && (
                                <td className="px-4 py-2 align-middle w-[100px] text-center">
                                  <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={availabilityToggles[recipe.id] !== false}
                                      onChange={() => toggleAvailability(recipe.id)}
                                      className="sr-only peer"
                                    />
                                    <div className="relative w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 dark:peer-focus:ring-green-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-green-600"></div>
                                  </label>
                                </td>
                              )}
                              {isMasterMind && !isMenuPage && (
                                <td className="px-6 py-4 whitespace-nowrap align-middle w-20 text-center">
                                  <div className="flex items-center gap-2 justify-center">
                                    <button
                                      onClick={() => handleEditMenuItem(recipe)}
                                      className="text-[#1F74F2] hover:text-[#1558b0] p-2 rounded"
                                      title="Edit menu item"
                                    >
                                      <FiEdit3 className="w-5 h-5" />
                                    </button>
                                    <button
                                      onClick={() => {
                                        setDeleteId(recipe.id);
                                        setDeleteName(recipe.name);
                                      }}
                                      className="text-red-500 hover:text-red-600 p-2 rounded"
                                      title="Delete menu item"
                                    >
                                      <FiTrash2 className="w-5 h-5" />
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                  )}
                </div>
              ))
            ) : (
              <div className="bg-white rounded-2xl shadow border border-gray-200 p-12 mb-6 text-center">
                <div className="text-gray-500 text-lg">
                  <p className="mb-2">No categories found.</p>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {isMasterMind && !isMenuPage && (
        <ConfirmDialog
          open={!!deleteId}
          onCancel={() => setDeleteId(null)}
          onConfirm={async () => {
            const id = deleteId;
            if (id) {
              try {
                // Store current expanded state before deletion
                const currentExpandedState = { ...expandedCategories };
                
                console.log("Deleting menu item with ID:", id);
                await deleteMenuItem({ id }).unwrap();
                setDeleteId(null);
                showSuccessToast("Menu item deleted successfully!");
                console.log(
                  "Menu item deleted successfully, cache should be invalidated"
                );
                
                // Restore expanded state after deletion - use longer timeout to ensure data is loaded
                setTimeout(() => {
                  setExpandedCategories(currentExpandedState);
                }, 200);
              } catch (error) {
                console.error("Error deleting menu item:", error);
                
                // Extract error message from the response
                let errorMessage = "Failed to delete menu item. Please try again.";
                
                if (error.data && error.data.error) {
                  errorMessage = error.data.error;
                } else if (error.data && error.data.message) {
                  errorMessage = error.data.message;
                } else if (error.error && error.error.data && error.error.data.error) {
                  errorMessage = error.error.data.error;
                } else if (error.error && error.error.data && error.error.data.message) {
                  errorMessage = error.error.data.message;
                } else if (typeof error.data === 'string') {
                  errorMessage = error.data;
                } else if (typeof error.error === 'string') {
                  errorMessage = error.error;
                }
                
                showErrorToast(errorMessage);
              }
            }
          }}
        >
          Are you sure you want to delete this menu item? This action cannot be undone.
        </ConfirmDialog>
      )}



      {/* Add Menu Item Modal */}
      {isMasterMind && !isMenuPage && (
        <AddMenuItemModal
          isOpen={showAddMenuModal}
          onClose={handleModalClose}
          onSuccess={handleModalSuccess}
          activeRestaurantId={activeRestaurantId}
          apiCategories={apiCategories}
          isEditing={isEditing}
          menuItem={editingMenuItem}
          beverageDishNames={beverageDishNames}
        />
      )}

      {/* Add Category Modal */}
      {isMasterMind && !isMenuPage && showAddCategoryModal && (
        <>
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 z-[60]"
            onClick={() => setShowAddCategoryModal(false)}
          />

          {/* Modal */}
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-200">
                <h2 className="text-xl font-semibold text-gray-900">
                  Add New Category
                </h2>
                <button
                  onClick={() => setShowAddCategoryModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <FiX className="w-6 h-6" />
                </button>
              </div>

              {/* Form */}
              <div className="p-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Category Name
                  </label>
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter category name"
                    autoFocus
                    onKeyPress={(e) => {
                      if (e.key === "Enter") {
                        handleAddCategory();
                      }
                    }}
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
                <button
                  onClick={() => setShowAddCategoryModal(false)}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddCategory}
                  disabled={!newCategoryName.trim()}
                  className="px-4 py-2 bg-[#1F74F2] text-white rounded-lg hover:bg-[#1F74F2]/60 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Add Category
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Price Edit Modal */}
      {!isMenuPage && showPriceModal && (
        <>
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 z-[60]"
            onClick={() => setShowPriceModal(false)}
          />

          {/* Modal */}
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-200">
                <h2 className="text-xl font-semibold text-gray-900">
                  Edit Price
                </h2>
                <button
                  onClick={() => setShowPriceModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <FiX className="w-6 h-6" />
                </button>
              </div>

              {/* Form */}
              <div className="p-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Price
                  </label>
                  <input
                    type="text"
                    value={newPrice}
                    onChange={(e) => {
                      // Only allow digits, remove any dots
                      const validValue = e.target.value.replace(/[^0-9]/g, '');
                      setNewPrice(validValue);
                    }}
                    onKeyDown={(e) => {
                      // Prevent non-numeric keys except backspace, delete, tab, escape, enter, and arrows
                      if (
                        !['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) &&
                        !(e.key >= '0' && e.key <= '9')
                      ) {
                        e.preventDefault();
                      }
                      // Prevent dot
                      if (e.key === '.') {
                        e.preventDefault();
                      }
                      // Handle Enter key
                      if (e.key === "Enter") {
                        handlePriceUpdate();
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="12"
                    autoFocus
                  />
                </div>
                {editingPrice && (
                  <p className="mt-2 text-sm text-gray-500">
                    Editing price for: {editingPrice.name}
                  </p>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
                <button
                  onClick={() => setShowPriceModal(false)}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handlePriceUpdate}
                  disabled={!newPrice.trim() || isOverriding || Number(newPrice) <= 0}
                  className="px-4 py-2 bg-[#1F74F2] text-white rounded-lg hover:bg-[#1F74F2]/60 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  {isOverriding ? "Updating..." : "Update Price"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

    </div>
  );
}