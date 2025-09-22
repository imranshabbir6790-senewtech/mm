import { useState, useEffect, useRef } from "react";
import ConfirmDialog from "./ConfirmDialog";
import { supabase } from "../services/supabase";
import { CREDIT_COSTS } from "../config/credits";
import { showSuccessToast, showErrorToast } from "../utils/toastConfig";
import {
  useAddMenuItemMutation,
  useGetCategoriesQuery,
  useGetMenuItemsQuery,
  useGetCategoriesWithRecipesQuery,
  useUpdateMenuItemMutation,
  useDeleteMenuItemMutation,
  useGetRestaurantsQuery,
  useUpdateActiveRestaurantMutation,
  useToggleMenuMutation,
  useMenuOverrideMutation,
  useGetRestaurantsPublicQuery, 
} from "../services/api/Api";
import {
  FiX,
  FiChevronDown,
  FiChevronUp,
  FiEdit3,
  FiUpload,
  FiPlus,
  FiTrash2,
  FiSearch,
} from "react-icons/fi";
import { LuPencilLine } from "react-icons/lu";
import { HiChevronDown } from "react-icons/hi";
import AddMenuItemModal from "./AddMenuItemModal";
import { usePathname, useSearchParams } from "next/navigation";
import "./styles/MyMenus.css";

export default function MyMenus({
  menuType = "all",
  selectedCategoryId = null,
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const restaurantId = searchParams.get("restaurant_id");
  const isMenuPage = pathname === "/menu";
  const [addMenuItem, { isLoading: isAddingMenuItem }] =
    useAddMenuItemMutation();
  const [updateMenuItem, { isLoading: isUpdating }] =
    useUpdateMenuItemMutation();
  const [deleteMenuItem, { isLoading: isDeletingMenuItem }] =
    useDeleteMenuItemMutation();
  const [toggleMenu, { isLoading: isTogglingMenu }] =
    useToggleMenuMutation();
  const [menuOverride, { isLoading: isOverriding }] = useMenuOverrideMutation();
  const { data: apiCategories = [] } = useGetCategoriesQuery();
  const { data: apiRestaurants = [], isLoading: isLoadingRestaurants } =
    useGetRestaurantsQuery();
  

  //   const apiRestaurants = isMenuPage ? apiRestaurantsPublic : apiRestaurantss || [];
  //   console.log({apiRestaurantsPublic});
  const [updateActiveRestaurant] = useUpdateActiveRestaurantMutation();
  const [credits, setCredits] = useState(null);
  const [restaurants, setRestaurants] = useState([]);
  const [selected, setSelected] = useState(  "");
  const [activeRestaurantId, setActiveRestaurantId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [parsed, setParsed] = useState([]);
  const [checked, setChecked] = useState([]);
  const [showOverlay, setShowOverlay] = useState(false);
  const [dbRecipes, setDbRecipes] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editingDraft, setEditingDraft] = useState({});
  const [category, setCategory] = useState("All");
  const [deleteId, setDeleteId] = useState(null);
  const [deleteName, setDeleteName] = useState("");

  const [error, setError] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [showUnifiedModal, setShowUnifiedModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingMenuItem, setEditingMenuItem] = useState(null);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingPriceId, setEditingPriceId] = useState(null);
  const [recipeSearchTerm, setRecipeSearchTerm] = useState("");
  const [allergenSearchTerm, setAllergenSearchTerm] = useState("");
  const [showNewRecipeInput, setShowNewRecipeInput] = useState(false);
  const [showNewAllergenInput, setShowNewAllergenInput] = useState(false);
  const [newRecipeName, setNewRecipeName] = useState("");
  const [newAllergenName, setNewAllergenName] = useState("");
  const [newPairingName, setNewPairingName] = useState("");
  const [pairingSearchTerm, setPairingSearchTerm] = useState("");
  const [showNewPairingInput, setShowNewPairingInput] = useState(false);
  const [newBeverageRecipeName, setNewBeverageRecipeName] = useState("");
  const [beverageRecipeSearchTerm, setBeverageRecipeSearchTerm] = useState("");
  const [showNewBeverageRecipeInput, setShowNewBeverageRecipeInput] =
    useState(false);
  const [showAddMenuModal, setShowAddMenuModal] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [menuItemImage, setMenuItemImage] = useState(null);
  const fileInputRef = useRef(null);
  const [isClickingDropdown, setIsClickingDropdown] = useState(false);
  // Expanded categories state - initialize with all categories collapsed
  const [expandedCategories, setExpandedCategories] = useState({
    Beverages: false,
    "New + Notable": false,
    Shareable: false,
    "Sushi + Raw": false,
  });

  // Ref to track if this is the initial load
  const isInitialLoad = useRef(true);

  // Toggle states for menu items
  const [menuItemToggles, setMenuItemToggles] = useState({
    1: true, // Seafood Tower
    2: true, // Wagyu Beef Oshi Press
    3: true, // Oysters on the Half Shell
  });

  // Availability toggles for menu items
  const [availabilityToggles, setAvailabilityToggles] = useState({});

  // Master Mind access control
  const [isMasterMind, setIsMasterMind] = useState(false);

  // Price editing state
  const [editingPrice, setEditingPrice] = useState(null);
  const [newPrice, setNewPrice] = useState("");
  const [showPriceModal, setShowPriceModal] = useState(false);

  // Focus states for chevron rotation
  const [focusStates, setFocusStates] = useState({
    location: false,
    category: false,
    recipe: false,
    allergens: false,
    pairing: false,
    beverageRecipe: false,
  });

  // Helper functions for focus state management
  const handleFocus = (fieldName) => {
    setFocusStates((prev) => {
      // Clear all other focus states first
      const newFocusStates = {};
      Object.keys(prev).forEach((key) => {
        newFocusStates[key] = key === fieldName;
      });
      return newFocusStates;
    });
  };

  const handleBlur = (fieldName) => {
    setFocusStates((prev) => ({ ...prev, [fieldName]: false }));
  };

  const handleSelectChange = (fieldName) => {
    // Use setTimeout to ensure focus state is cleared after selection
    setTimeout(
      () => setFocusStates((prev) => ({ ...prev, [fieldName]: false })),
      100
    );
  };

  // Form state for the modal
  const [formData, setFormData] = useState({
    dishName: "",
    category: "",
    description: "",
    recipes: [],
    allergens: [],
    price: "",
    suggestedPairings: [],
    beverageRecipes: [],
  });

  const [internalCategoryId, setInternalCategoryId] = useState("");

  // API call for menu items when category is selected
  const {
    data: apiMenuItems = [],
    isLoading: isLoadingMenuItems,
    refetch: refetchMenuItems,
  } = useGetMenuItemsQuery(
    selected && !["food", "beverages"].includes(menuType)
      ? {
          restaurantId: selected,
          categoryId: selectedCategoryId,
          search: searchTerm,
        }
      : undefined,
    {
      skip: !selected || ["food", "beverages"].includes(menuType),
    }
  );
const { data: apiRestaurantsPublic = [], isLoading: isLoadingRestaurantsPublic } =
    useGetRestaurantsPublicQuery(
        ["food", "beverages"].includes(menuType)
        ? {
          restaurantId: restaurantId,
          type: menuType === "beverages" ? "beverage" : "food", // <-- Always pass type
          search: searchTerm,
        }
        : undefined,
      {
        skip:  !restaurantId,
      }
    );

  // API call for categories with recipes when food/beverages type is selected
  const {
    data: apiCategoriesWithRecipess = {},
    isLoading: isLoadingCategoriesWithRecipes,
    refetch: refetchCategoriesWithRecipes,
  } = useGetCategoriesWithRecipesQuery(
    selected && ["food", "beverages"].includes(menuType)
      ? {
        restaurantId: selected,
        type: menuType === "beverages" ? "beverage" : "food", // <-- Always pass type
        search: searchTerm,
      }
      : undefined,
    {
      skip: !selected || !["food", "beverages"].includes(menuType),
    }
  );

  const apiCategoriesWithRecipes = isMenuPage ? apiRestaurantsPublic : apiCategoriesWithRecipess || {};
  // Mock menu data for the new design with location-specific pricing
  const [mockMenuItems, setMockMenuItems] = useState([
    {
      id: 11,
      name: "House Martini",
      ingredients: "Vodka, dry vermouth, olives",
      allergens: "None",
      price: "$12.00",
      locationPrices: {
        "Head Office": "$12.00",
        "Downtown Location": "$14.00",
        "Westside Branch": "$11.50",
      },
      suggestedPairing: "",
      category: "Beverages",
      isBeverage: true,
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": true,
      },
    },
    {
      id: 12,
      name: "Craft Old Fashioned",
      ingredients: "Bourbon, bitters, sugar, orange peel",
      allergens: "None",
      price: "$14.00",
      locationPrices: {
        "Head Office": "$14.00",
        "Downtown Location": "$16.00",
        "Westside Branch": "$13.50",
      },
      suggestedPairing: "",
      category: "Beverages",
      isBeverage: true,
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": true,
      },
    },
    {
      id: 13,
      name: "Premium Wine Selection",
      ingredients: "Ask server for current offerings",
      allergens: "Sulfites",
      price: "$10.00-$25.00",
      locationPrices: {
        "Head Office": "$10.00-$25.00",
        "Downtown Location": "$12.00-$28.00",
        "Westside Branch": "$9.00-$22.00",
      },
      suggestedPairing: "",
      category: "Beverages",
      isBeverage: true,
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": true,
      },
    },
    {
      id: 1,
      name: "Seafood Tower",
      ingredients:
        "Oysters, prawns, ahi tuna tataki, spicy california roll, lobster tail, mignonette, spicy cocktail sauce",
      allergens: "Shellfish, Fish",
      price: "$145.00",
      locationPrices: {
        "Head Office": "$145.00",
        "Downtown Location": "$150.00",
        "Westside Branch": "$140.00",
      },
      suggestedPairing:
        "Hugo Lemon Drop Martini, Pinot Grigio, Sauvignon Blanc",
      category: "Sushi + Raw",
      isBeverage: false,
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": false,
      },
    },
    {
      id: 2,
      name: "Wagyu Beef Oshi Press",
      ingredients: "Flame torched beef, truffle soy glaze, jalapeño",
      allergens: "Gluten (sauce)",
      price: "$22.75",
      locationPrices: {
        "Head Office": "$22.75",
        "Downtown Location": "$24.00",
        "Westside Branch": "$21.50",
      },
      suggestedPairing: "Stella Artois, Pinot Noir, Rosé",
      category: "Sushi + Raw",
      isBeverage: false,
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": true,
      },
    },
    {
      id: 3,
      name: "Oysters on the Half Shell",
      ingredients: "Mignonette, horseradish, lemon",
      allergens: "Shellfish",
      price: "$45.00",
      locationPrices: {
        "Head Office": "$45.00",
        "Downtown Location": "$48.00",
        "Westside Branch": "$42.00",
      },
      suggestedPairing: "Stella Artois, Pinot Noir, Rosé",
      category: "Sushi + Raw",
      isBeverage: false,
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": false,
      },
    },
    {
      id: 4,
      name: "Ahi Tuna Tataki",
      ingredients: "Pickled shimeji mushrooms, yuzu broth, avocado purée",
      allergens: "Fish, Gluten",
      price: "$19.50",
      locationPrices: {
        "Head Office": "$19.50",
        "Downtown Location": "$20.00",
        "Westside Branch": "$18.75",
      },
      suggestedPairing:
        "Mango Smokeshow Margarita, Pinot Noir, Sauvignon Blanc",
      category: "Sushi + Raw",
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": true,
      },
    },
    {
      id: 5,
      name: "Spicy California Roll",
      ingredients:
        "Yuzu crab, avocado, cucumber, sriracha aioli, sesame soy paper",
      allergens: "Fish, Gluten",
      price: "$21.75",
      locationPrices: {
        "Head Office": "$21.75",
        "Downtown Location": "$22.50",
        "Westside Branch": "$20.00",
      },
      suggestedPairing: "White Peach Whiskey Sour, Pinot Noir, Sauvignon Blanc",
      category: "Sushi + Raw",
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": true,
      },
    },
    {
      id: 6,
      name: "Truffle Fries",
      ingredients:
        "Potato fries, truffle oil, parmesan cheese, parsley, sea salt",
      allergens: "Dairy",
      price: "$12.50",
      locationPrices: {
        "Head Office": "$12.50",
        "Downtown Location": "$13.00",
        "Westside Branch": "$11.75",
      },
      suggestedPairing: "Craft Beer, Pinot Noir",
      category: "Shareable",
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": true,
      },
    },
    {
      id: 7,
      name: "Bruschetta",
      ingredients:
        "Toasted bread, tomatoes, basil, garlic, olive oil, balsamic glaze",
      allergens: "Gluten",
      price: "$9.75",
      locationPrices: {
        "Head Office": "$9.75",
        "Downtown Location": "$10.00",
        "Westside Branch": "$9.25",
      },
      suggestedPairing: "Chardonnay, Prosecco",
      category: "Shareable",
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": false,
        "Westside Branch": true,
      },
    },
    {
      id: 8,
      name: "Cheese Board",
      ingredients: "Assorted cheeses, honey, nuts, dried fruits, crackers",
      allergens: "Dairy, Nuts",
      price: "$18.00",
      locationPrices: {
        "Head Office": "$18.00",
        "Downtown Location": "$19.50",
        "Westside Branch": "$16.75",
      },
      suggestedPairing: "Red Wine, Port",
      category: "Shareable",
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": true,
      },
    },
    {
      id: 9,
      name: "Signature Burger",
      ingredients:
        "Angus beef, brioche bun, lettuce, tomato, onion, special sauce",
      allergens: "Gluten, Dairy",
      price: "$16.50",
      locationPrices: {
        "Head Office": "$16.50",
        "Downtown Location": "$17.00",
        "Westside Branch": "$15.75",
      },
      suggestedPairing: "Craft Beer, Cabernet Sauvignon",
      category: "New + Notable",
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": true,
      },
    },
    {
      id: 10,
      name: "Lobster Mac & Cheese",
      ingredients:
        "Lobster, macaroni, cheddar cheese, breadcrumbs, truffle oil",
      allergens: "Gluten, Dairy, Shellfish",
      price: "$24.00",
      locationPrices: {
        "Head Office": "$24.00",
        "Downtown Location": "$26.00",
        "Westside Branch": "$22.50",
      },
      suggestedPairing: "Chardonnay, Pinot Noir",
      category: "New + Notable",
      locationAvailability: {
        "Head Office": true,
        "Downtown Location": true,
        "Westside Branch": false,
      },
    },
  ]);

  const [categories, setCategories] = useState([
    "Beverages",
    "New + Notable",
    "Shareable",
    "Sushi + Raw",
  ]);

  // Mock data for dropdowns
  const availableRecipes = [
    "Dashi mayo",
    "Truffle aioli",
    "Spicy sriracha sauce",
    "Yuzu ponzu",
    "Miso glaze",
  ];
  const availableAllergens = [
    "None",
    "Gluten",
    "Dairy",
    "Eggs",
    "Fish",
    "Shellfish",
    "Nuts",
    "Soy",
    "Mustard",
  ];
  const availablePairings = [
    "Pinot Grigio",
    "Hugo Lemon Drop Martini",
    "Stella Artois",
    "Pinot Noir",
    "Rosé",
    "Sauvignon Blanc",
    "Chardonnay",
    "Craft Beer",
  ];
  const availableBeverageRecipes = [
    "Simple syrup",
    "Sour mix",
    "Bitters",
    "Fresh lime juice",
    "Mint leaves",
    "Ginger syrup",
    "Orange peel",
    "Egg white",
  ];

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
        const isMasterMindRestaurant = restaurant ? (restaurant.is_mastermind === true) : false;
        console.log("Setting isMasterMind on initial load:", isMasterMindRestaurant, "Restaurant:", restaurant);
        setIsMasterMind(isMasterMindRestaurant);
      } else if (!id && rest && rest.length > 0) {
        const firstId = rest[0].id;
        setActiveRestaurantId(firstId);
        const restaurant = rest[0];
        const isMasterMindRestaurant = restaurant ? (restaurant.is_mastermind === true) : false;
        setIsMasterMind(isMasterMindRestaurant);
        // await supabase.auth.updateUser({ data: { active_restaurant_id: firstId } });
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
  }, []);

  useEffect(() => {
    if (activeRestaurantId && !selected) setSelected(activeRestaurantId);
  }, [activeRestaurantId, selected]);

  // Handle restaurant selection from API data for persistence
  useEffect(() => {
    if (apiRestaurants && apiRestaurants.length > 0) {
      // Find the active restaurant from API
      const activeRestaurant = apiRestaurants.find(
        (restaurant) => restaurant.isActive === true
      );

      if (activeRestaurant) {
        setSelected(activeRestaurant.id);
        setActiveRestaurantId(activeRestaurant.id);
        const isMasterMindRestaurant = activeRestaurant.is_mastermind === true;
        console.log("Setting isMasterMind from API restaurants:", isMasterMindRestaurant, "Restaurant:", activeRestaurant);
        setIsMasterMind(isMasterMindRestaurant);
      }
    }
  }, [apiRestaurants]);

  // Auto-expand relevant category based on menu type
  useEffect(() => {
    if (menuType === "beverages") {
      setExpandedCategories((prev) => ({
        ...prev,
        Beverages: false, // Keep collapsed by default
      }));
    } else if (menuType === "food") {
      setExpandedCategories((prev) => ({
        ...prev,
        "New + Notable": false, // Keep collapsed by default
        Shareable: false, // Keep collapsed by default
        "Sushi + Raw": false, // Keep collapsed by default
        Beverages: false, // Keep collapsed by default
      }));
    }
  }, [menuType]);

  // Store original expanded state to restore when search is cleared
  const [originalExpandedState, setOriginalExpandedState] = useState({});
  const [isSearching, setIsSearching] = useState(false);

  // Auto-expand categories when searching
  useEffect(() => {
    if (searchTerm.trim() && apiCategoriesWithRecipes.categories) {
      // Store current state as original if this is the first search
      if (!isSearching) {
        setOriginalExpandedState({ ...expandedCategories });
        setIsSearching(true);
      }
      
      const categoriesToExpand = {};
      
      apiCategoriesWithRecipes.categories.forEach((cat) => {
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
  }, [searchTerm, apiCategoriesWithRecipes.categories]);

  // Initialize expanded categories when data first loads
  useEffect(() => {
    if (apiCategoriesWithRecipes.categories && apiCategoriesWithRecipes.categories.length > 0 && isInitialLoad.current) {
      const initialState = {};
      apiCategoriesWithRecipes.categories.forEach((cat) => {
        initialState[cat.name] = false;
      });
      setExpandedCategories(initialState);
      isInitialLoad.current = false;
    }
  }, [apiCategoriesWithRecipes.categories]);

  // Removed direct Supabase recipes query - now using useGetMenuItemsQuery instead
  console.log({ apiMenuItems });
  // Helper function to format recipe items
  const formatRecipeItem = (item) => ({
  id: item.id,
  name: item.name,
  ingredients: (() => {
    // Handle array of ingredient objects - extract names
    if (Array.isArray(item.ingredients)) {
      if (item.ingredients.length > 0 && typeof item.ingredients[0] === 'object' && item.ingredients[0] !== null) {
        // Check if these are ingredient objects with 'name' property
        if (item.ingredients[0].name) {
          return item.ingredients.map(ingredient => ingredient.name).join(", ");
        }
      }
      // Handle array of strings, possibly stringified arrays
      return item.ingredients
        .flatMap((ingredient) => {
          try {
            // Try to parse if it's a stringified array
            if (
              typeof ingredient === "string" &&
              ingredient.startsWith("[") &&
              ingredient.endsWith("]")
            ) {
              return JSON.parse(ingredient);
            }
            // Remove extra quotes if present
            if (
              typeof ingredient === "string" &&
              ingredient.startsWith('"') &&
              ingredient.endsWith('"')
            ) {
              return [ingredient.slice(1, -1)];
            }
            return [String(ingredient)];
          } catch {
            return [String(ingredient)];
          }
        })
        .join(", ");
    } else if (typeof item.ingredients === "string") {
      try {
        const parsed = JSON.parse(item.ingredients);
        if (Array.isArray(parsed)) {
          return parsed.map((ingredient) => String(ingredient)).join(", ");
        }
      } catch (e) {
        // If not JSON, return as is
      }
      return item.ingredients;
    }
    return String(item.ingredients || "");
  })(),
  allergens: (() => {
    if (Array.isArray(item.allergens)) {
      return item.allergens
        .flatMap((allergen) => {
          try {
            if (
              typeof allergen === "string" &&
              allergen.startsWith("[") &&
              allergen.endsWith("]")
            ) {
              return JSON.parse(allergen);
            }
            if (
              typeof allergen === "string" &&
              allergen.startsWith('"') &&
              allergen.endsWith('"')
            ) {
              return [allergen.slice(1, -1)];
            }
            return [String(allergen)];
          } catch {
            return [String(allergen)];
          }
        })
        .join(", ");
    } else if (typeof item.allergens === "string") {
      try {
        const parsed = JSON.parse(item.allergens);
        if (Array.isArray(parsed)) {
          return parsed.map((allergen) => String(allergen)).join(", ");
        }
      } catch (e) {}
      return item.allergens;
    }
    return item.allergens && item.allergens !== "None"
      ? String(item.allergens)
      : "None";
  })(),
  price: item.price && !isNaN(Number(item.price)) ? `$${item.price}` : "",
  locationPrices: restaurants.reduce((acc, restaurant) => {
    acc[restaurant.id] = item.price && !isNaN(Number(item.price)) ? `$${item.price}` : "";
    return acc;
  }, {}),
  suggestedPairing: item.wine_beer_pairing || "",
  category: item.category?.name || "Uncategorized",
  category_id: item?.category_id || null,
  isBeverage: item.category?.type === "beverage",
  locationAvailability: restaurants.reduce((acc, restaurant) => {
    acc[restaurant.id] = true;
    return acc;
  }, {}),
});

  // Use API data when available, otherwise use mock data
  const menuItemsToDisplay = (() => {
    // For food/beverages type filtering, use categories with recipes API
    if (["food", "beverages"].includes(menuType)) {
      const categoriesData = apiCategoriesWithRecipes.categories || [];
      const typeFilter = menuType === "beverages" ? "beverage" : "food";
      
      const allRecipes = [];
      categoriesData
        .filter(category => category.type === typeFilter)
        .forEach(category => {
          if (category.recipes) {
            category.recipes.forEach(recipe => {
              allRecipes.push(formatRecipeItem(recipe));
            });
          }
        });
      
      return allRecipes;
    }
    
    // For regular category selection, use menu items API
    if (apiMenuItems.recipes?.length > 0) {
      return apiMenuItems.recipes.map(formatRecipeItem);
    }
    
    // Fallback to mock data
    return mockMenuItems;
  })();

  // Extract all dish names for suggested pairings (both food and beverage)
  const beverageDishNames = (() => {
    const categoriesData = apiCategoriesWithRecipes.categories || [];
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
  console.log({ menuItemsToDisplay });
  const filteredMenuItems = menuItemsToDisplay.filter((item) => {
    // If search term is empty or only whitespace, show all items (skip search filtering)
    const matchesSearch = !searchTerm.trim() || 
      item.name.toLowerCase().includes(searchTerm.toLowerCase());

    // If a specific category is selected from sidebar, show only that category
    const matchesCategory = selectedCategoryId
      ? true // API already filters by category, so show all returned items
      : category === "All" || item.category === category;

    // Filter by menu type (beverages or food)
    const isMenuTypeMatch =
      menuType === "all" ||
      (menuType === "beverages" && item.isBeverage) ||
      (menuType === "food" && !item.isBeverage);

    // For specific locations, only show items that are available at that location
    if (selected && selected !== restaurants[0]?.id) {
      return (
        matchesSearch &&
        matchesCategory &&
        item.locationAvailability[selected] &&
        isMenuTypeMatch
      );
    }

    return matchesSearch && matchesCategory && isMenuTypeMatch;
  });
  console.log({ filteredMenuItems });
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

  const handleAddRecipe = (recipe) => {
    if (!formData.recipes.includes(recipe)) {
      setFormData((prev) => ({
        ...prev,
        recipes: [...prev.recipes, recipe],
      }));
    }
  };

  const handleRemoveRecipe = (recipe) => {
    setFormData((prev) => ({
      ...prev,
      recipes: prev.recipes.filter((r) => r !== recipe),
    }));
  };

  const handleAddPairing = (pairing) => {
    if (!formData.suggestedPairings.includes(pairing)) {
      setFormData((prev) => ({
        ...prev,
        suggestedPairings: [...prev.suggestedPairings, pairing],
      }));
    }
  };

  const handleRemovePairing = (pairing) => {
    setFormData((prev) => ({
      ...prev,
      suggestedPairings: prev.suggestedPairings.filter((p) => p !== pairing),
    }));
  };

  const handleAddAllergen = (allergen) => {
    if (!formData.allergens.includes(allergen)) {
      setFormData((prev) => ({
        ...prev,
        allergens: [...prev.allergens, allergen],
      }));
    }
  };

  const handleAddNewRecipe = () => {
    if (
      newRecipeName.trim() &&
      !availableRecipes.includes(newRecipeName.trim())
    ) {
      // Add to available recipes list
      const updatedRecipes = [...availableRecipes, newRecipeName.trim()];
      // Add to form data
      handleAddRecipe(newRecipeName.trim());
      setNewRecipeName("");
      setShowNewRecipeInput(false);
      showSuccessToast("New recipe added successfully!");
    }
  };

  const handleAddNewAllergen = () => {
    if (
      newAllergenName.trim() &&
      !availableAllergens.includes(newAllergenName.trim())
    ) {
      // Add to available allergens list
      const updatedAllergens = [...availableAllergens, newAllergenName.trim()];
      // Add to form data
      handleAddAllergen(newAllergenName.trim());
      setNewAllergenName("");
      setShowNewAllergenInput(false);
      showSuccessToast("New allergen added successfully!");
    }
  };

  const handleAddNewPairing = () => {
    if (
      newPairingName.trim() &&
      !availablePairings.includes(newPairingName.trim())
    ) {
      // Add to available pairings list
      const updatedPairings = [...availablePairings, newPairingName.trim()];
      // Add to form data
      handleAddPairing(newPairingName.trim());
      setNewPairingName("");
      setShowNewPairingInput(false);
      showSuccessToast("New pairing added successfully!");
    }
  };

  const handleAddBeverageRecipe = (beverageRecipe) => {
    if (!formData.beverageRecipes.includes(beverageRecipe)) {
      setFormData((prev) => ({
        ...prev,
        beverageRecipes: [...prev.beverageRecipes, beverageRecipe],
      }));
    }
  };

  const handleRemoveBeverageRecipe = (beverageRecipe) => {
    setFormData((prev) => ({
      ...prev,
      beverageRecipes: prev.beverageRecipes.filter((b) => b !== beverageRecipe),
    }));
  };

  const handleAddNewBeverageRecipe = () => {
    if (
      newBeverageRecipeName.trim() &&
      !availableBeverageRecipes.includes(newBeverageRecipeName.trim())
    ) {
      // Add to available beverage recipes list
      const updatedBeverageRecipes = [
        ...availableBeverageRecipes,
        newBeverageRecipeName.trim(),
      ];
      // Add to form data
      handleAddBeverageRecipe(newBeverageRecipeName.trim());
      setNewBeverageRecipeName("");
      setShowNewBeverageRecipeInput(false);
      showSuccessToast("New beverage recipe added successfully!");
    }
  };

  const handleRemoveAllergen = (allergen) => {
    setFormData((prev) => ({
      ...prev,
      allergens: prev.allergens.filter((a) => a !== allergen),
    }));
  };

  // Filter available recipes and allergens based on search terms
  const filteredAvailableRecipes = availableRecipes.filter(
    (recipe) =>
      recipe.toLowerCase().includes(recipeSearchTerm.toLowerCase()) &&
      !formData.recipes.includes(recipe)
  );

  const filteredAvailableAllergens = availableAllergens.filter(
    (allergen) =>
      allergen.toLowerCase().includes(allergenSearchTerm.toLowerCase()) &&
      !formData.allergens.includes(allergen)
  );

  const filteredAvailablePairings = availablePairings.filter(
    (pairing) =>
      pairing.toLowerCase().includes(pairingSearchTerm.toLowerCase()) &&
      !formData.suggestedPairings.includes(pairing)
  );

  const filteredAvailableBeverageRecipes = availableBeverageRecipes.filter(
    (beverageRecipe) =>
      beverageRecipe
        .toLowerCase()
        .includes(beverageRecipeSearchTerm.toLowerCase()) &&
      !formData.beverageRecipes.includes(beverageRecipe)
  );

  const openEditModal = (item) => {
    console.log("Opening edit modal for menu item:", item);
    setIsEditing(true);
    setEditingMenuItem(item);
    setShowUnifiedModal(true);
    setIsEditModalOpen(true);
  };

  const closeUnifiedModal = () => {
    setShowUnifiedModal(false);
    setIsEditing(false);
    setEditingMenuItem(null);
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setIsEditing(false);
    setEditingMenuItem(null);
  };

  const handleModalSuccess = () => {
    // Store current expanded state before refetching
    const currentExpandedState = { ...expandedCategories };
    
    // Safely refetch menu items if refetch function is available
    if (refetchMenuItems) {
      try {
        refetchMenuItems();
      } catch (refetchError) {
        console.warn("Could not refetch menu items:", refetchError);
      }
    }
    
    // Also refetch categories with recipes for food/beverages views
    if (refetchCategoriesWithRecipes) {
      try {
        refetchCategoriesWithRecipes();
      } catch (refetchError) {
        console.warn("Could not refetch categories with recipes:", refetchError);
      }
    }
    
    // Restore expanded state after refetch - use longer timeout to ensure data is loaded
    setTimeout(() => {
      setExpandedCategories(currentExpandedState);
    }, 200);
  };

  const saveEditing = async () => {
    if (!editingId) return;
    try {
      const payload = {
        name: editingDraft.name,
        description: editingDraft.description,
        price: editingDraft.price,
        ingredients:
          typeof editingDraft.ingredients === "string"
            ? editingDraft.ingredients
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : editingDraft.ingredients,
        allergens:
          typeof editingDraft.allergens === "string"
            ? editingDraft.allergens
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : editingDraft.allergens,
        wineBeerPairing: editingDraft.wineBeerPairing,
        substitutions: editingDraft.substitutions,
        categoryId: editingDraft.categoryId,
      };
      await updateMenuItem({ id: editingId, data: payload }).unwrap();
      // Safely refetch menu items
      if (refetchMenuItems) {
        try {
          await refetchMenuItems();
        } catch (refetchError) {
          console.warn("Could not refetch menu items:", refetchError);
        }
      }
    } catch (e) {
      console.error("Update error:", e);
      
      // Extract error message from the response
      let errorMessage = "Failed to update menu item";
      
      if (e.data && e.data.error) {
        errorMessage = e.data.error;
      } else if (e.data && e.data.message) {
        errorMessage = e.data.message;
      } else if (e.error && e.error.data && e.error.data.error) {
        errorMessage = e.error.data.error;
      } else if (e.error && e.error.data && e.error.data.message) {
        errorMessage = e.error.data.message;
      } else if (typeof e.data === 'string') {
        errorMessage = e.data;
      } else if (typeof e.error === 'string') {
        errorMessage = e.error;
      }
      
      showErrorToast(errorMessage);
      return;
    }
    showSuccessToast("Menu item updated successfully");
    closeEditModal();
  };

  const handleEditMenuItem = (item) => {
    openEditModal(item);
  };

  const handleDeleteMenuItem = async () => {
    const id = deleteId;
    if (id) {
      try {
        // Store current expanded state before deletion
        const currentExpandedState = { ...expandedCategories };
        
        console.log("Deleting menu item with ID:", id);
        const result = await deleteMenuItem({ id }).unwrap();
        console.log("Delete result:", result);
        setDeleteId(null);
        // RTK Query will automatically invalidate cache and refetch
        showSuccessToast("Menu item deleted successfully!");
        console.log("Menu item deleted successfully");
        
        // Restore expanded state after deletion - use longer timeout to ensure data is loaded
        setTimeout(() => {
          setExpandedCategories(currentExpandedState);
        }, 200);
      } catch (error) {
        console.error("Error deleting menu item:", error);
        // Only show error toast if it's a real error, not a cancelled request
        if (error.status !== "CANCELLED" && error.status !== "TIMEOUT") {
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
    }
  };

  const handleEditMenuItem_old = (item) => {
    setIsEditing(true);
    setEditingItemId(item.id);
    setFormData({
      dishName: item.name,
      category: item.category,
      description: item.ingredients, // Using ingredients as description
      recipes: [], // This would need to be populated from actual data
      allergens: item.allergens ? item.allergens.split(", ") : [],
      price: item.price,
      suggestedPairings: item.suggestedPairing ? [item.suggestedPairing] : [],
      beverageRecipes: [],
    });
    const matched = apiCategories.find((c) => c.name === item.category);
    if (matched) setInternalCategoryId(String(matched.id));
    setShowAddMenuModal(true);
  };

  const handleImageChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setMenuItemImage(e.target.files[0]);
    }
  };

  const handleAddCategory = () => {
    if (newCategoryName.trim()) {
      setCategories((prev) => [...prev, newCategoryName.trim()]);
      setExpandedCategories((prev) => ({
        ...prev,
        [newCategoryName.trim()]: true,
      }));
      setFormData((prev) => ({ ...prev, category: newCategoryName.trim() }));
      setNewCategoryName("");
      setShowAddCategoryModal(false);
      showSuccessToast("Category added successfully!");
    }
  };

  // Initialize form with appropriate category when opening modal
  const handleOpenAddMenuModal = () => {
    setIsEditing(false);
    setEditingMenuItem(null);
    setShowUnifiedModal(true); // <-- USE THIS FOR THE NEW MODAL
  };



  const handlePriceSave = (itemId) => {
    // Update the price for the selected location
    const updatedItems = mockMenuItems.map((item) => {
      if (item.id === itemId) {
        return {
          ...item,
          locationPrices: {
            ...item.locationPrices,
            [selected]: editingPrice,
          },
        };
      }
      return item;
    });
    setMockMenuItems(updatedItems);
    setEditingPriceId(null);
    setEditingPrice("");
    showSuccessToast("Price updated successfully!");
  };

  const handlePriceCancel = () => {
    setEditingPriceId(null);
    setEditingPrice("");
  };

  const toggleLocationAvailability = (itemId) => {
    // Update the availability for the selected location
    const updatedItems = mockMenuItems.map((item) => {
      if (item.id === itemId) {
        return {
          ...item,
          locationAvailability: {
            ...item.locationAvailability,
            [selected]: !item.locationAvailability[selected],
          },
        };
      }
      return item;
    });
    setMockMenuItems(updatedItems);
    showSuccessToast("Availability updated successfully!");
  };

  const toggleMenuItem = (itemId) => {
    setMenuItemToggles((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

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

  // Initialize availability toggles when data loads
  useEffect(() => {
    if (apiCategoriesWithRecipes.categories && apiCategoriesWithRecipes.categories.length > 0) {
      const initialToggles = {};
      apiCategoriesWithRecipes.categories.forEach(category => {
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
  }, [apiCategoriesWithRecipes.categories]);

  // Helper to display ingredients/allergens as string
  const getDisplayableString = (value) => {
    if (Array.isArray(value)) {
      // Handle array of ingredient objects - extract names
      if (value.length > 0 && typeof value[0] === 'object' && value[0] !== null) {
        // Check if these are ingredient objects with 'name' property
        if (value[0].name) {
          return value.map(ingredient => ingredient.name).join(", ");
        }
      }
      // Flatten and parse any stringified arrays
      return value
        .flatMap((v) => {
          try {
            if (typeof v === "string" && v.startsWith("[") && v.endsWith("]")) {
              return JSON.parse(v);
            }
            if (typeof v === "string" && v.startsWith('"') && v.endsWith('"')) {
              return [v.slice(1, -1)];
            }
            return [String(v)];
          } catch {
            return [String(v)];
           }
        })
        .join(", ");
    }
    if (typeof value === "string") {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) return parsed.join(", ");
      } catch {}
      return value;
    }
    return value || "";
  };
 
  return (
    <div className="w-full px-4 sm:px-5 lg:px-6">
      <div className="mobile-header flex flex-col sm:flex-row justify-between items-start sm:items-center mb-2 gap-4">
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">
          {menuType === "beverages"
            ? "Beverages Menu"
            : menuType === "food" 
            ? "Food Menu"
            : selectedCategoryId && apiCategories.length > 0
            ? apiCategories.find((cat) => cat.id === selectedCategoryId)
                ?.name || "Food Menu"
            : "My Menu"}
        </h1>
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
              onClick={() => handleOpenAddMenuModal()}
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
                onChange={async (e) => {
                  const newRestaurantId = e.target.value;
                  setSelected(newRestaurantId);
                  setActiveRestaurantId(newRestaurantId);
                  
                  // Store current expanded state before changing restaurant
                  const currentExpandedState = { ...expandedCategories };
                  
                  // Find the restaurant and check if it's MasterMind
                  const selectedRestaurant = restaurants.find(r => r.id === newRestaurantId);
                  const isMasterMindRestaurant = selectedRestaurant ? (selectedRestaurant.is_mastermind === true) : false;
                  setIsMasterMind(isMasterMindRestaurant);
                  
                  try {
                    await updateActiveRestaurant(newRestaurantId).unwrap();
                    // Safely refetch data
                    if (refetchMenuItems) {
                      try {
                        refetchMenuItems();
                      } catch (refetchError) {
                        console.warn("Could not refetch menu items:", refetchError);
                      }
                    }
                    if (refetchCategoriesWithRecipes) {
                      try {
                        refetchCategoriesWithRecipes();
                      } catch (refetchError) {
                        console.warn("Could not refetch categories with recipes:", refetchError);
                      }
                    }
                    
                    // Restore expanded state after refetch - use longer timeout to ensure data is loaded
                    setTimeout(() => {
                      setExpandedCategories(currentExpandedState);
                    }, 200);
                  } catch (err) {
                    console.error("Error updating active restaurant:", err);
                    
                    // Extract error message from the response
                    let errorMessage = "Failed to update active restaurant";
                    
                    if (err.data && err.data.error) {
                      errorMessage = err.data.error;
                    } else if (err.data && err.data.message) {
                      errorMessage = err.data.message;
                    } else if (err.error && err.error.data && err.error.data.error) {
                      errorMessage = err.error.data.error;
                    } else if (err.error && err.error.data && err.error.data.message) {
                      errorMessage = err.error.data.message;
                    } else if (typeof err.data === 'string') {
                      errorMessage = err.data;
                    } else if (typeof err.error === 'string') {
                      errorMessage = err.error;
                    }
                    
                    showErrorToast(errorMessage);
                  }
                }}
                className="px-3 py-2 border border-gray-300 rounded-lg text-base bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm w-full"
                disabled={isLoadingRestaurants}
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

    

      <div className="flex flex-col bg-white overflow-hidden">
        <div>
          {apiCategoriesWithRecipes.categories && apiCategoriesWithRecipes.categories.length > 0 ? (
            apiCategoriesWithRecipes.categories
              .filter((cat) => {
                // Filter by menu type first
                if (menuType === "beverages") {
                  return cat.type === "beverage";
                } else if (menuType === "food") {
                  return cat.type === "food";
                }
                return true; // Show all categories for "all" menu type
              })
              .map((cat) => {
                // Filter recipes for this category and search term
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
              .map((cat) => {
                const categoryRecipes = cat.filteredRecipes;

              return (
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
                              <th className="px-2 py-2 text-gray-500 text-sm font-medium text-center w-20">Actions</th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-100">
                          {categoryRecipes.map((recipe) => (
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
                                    : recipe.allergens && recipe.allergens !== "None" ? (
                                        <span className="mobile-allergen-tags bg-[#7C3AED] text-white text-sm font-semibold px-2 py-1.5 rounded-full min-w-[50px] text-center whitespace-nowrap">{recipe.allergens}</span>
                                      ) : (
                                        <span className="text-gray-400 text-sm">None</span>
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
                                {recipe.wine_beer_pairing || recipe.suggestedPairing || ""}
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
                                    {selected ? (
                                      <>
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
                                      </>
                                    ) : (
                                      <span className="text-gray-400 text-xs">
                                        Read-only
                                      </span>
                                    )}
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
              );
            })
          ) : (
            <div className="text-center py-12 text-gray-500">
              {searchTerm.trim() ? (
                <>
                  <p className="text-lg mb-2">No menu items found matching "{searchTerm}"</p>
                  <p className="text-sm text-gray-400">Try searching for a different dish name or category.</p>
                </>
              ) : (
                <>
                  <p className="text-lg mb-2">No categories found.</p>
                  <p className="text-sm text-gray-400">Start by adding some menu items to your categories.</p>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Unified Menu Item Modal */}
      {isMasterMind && !isMenuPage && (
        <AddMenuItemModal
          isOpen={showUnifiedModal}
          onClose={closeUnifiedModal}
          onSuccess={handleModalSuccess}
          activeRestaurantId={activeRestaurantId}
          apiCategories={apiCategories}
          isEditing={isEditing}
          menuItem={editingMenuItem}
          menuType={menuType}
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

      {/* Delete Confirmation Dialog */}
      {isMasterMind && !isMenuPage && (
        <ConfirmDialog
          open={!!deleteId}
          onCancel={() => setDeleteId(null)}
          onConfirm={handleDeleteMenuItem}
        >
          Are you sure you want to delete this menu item? This action cannot be undone.
        </ConfirmDialog>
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
