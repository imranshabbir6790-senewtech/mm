import React, { useState, useRef, useEffect } from "react";
import { useAddMenuItemMutation, useUpdateMenuItemMutation, useGetCategoriesQuery, useAddCategoryMutation, useGetRecipesDataNewQuery, useGetCategoriesWithRecipesQuery } from "../services/api/Api";
import { showSuccessToast, showErrorToast } from "../utils/toastConfig";
import { supabase } from "../services/supabase";
import BulkMenuReviewModal from "./BulkMenuReviewModal";
import {
  FiSearch,
  FiX,
  FiMoreVertical,
  FiChevronDown,
  FiChevronUp,
  FiEdit3,
  FiUpload,
  FiPlus
} from "react-icons/fi";
const HiChevronDown = require("react-icons/hi").HiChevronDown;

export default function AddMenuItemModal({ 
  isOpen, 
  onClose, 
  onSuccess, 
  activeRestaurantId,
  apiCategories = [],
  isEditing = false,
  menuItem = null,
  menuType = "all",
  beverageDishNames = []
}) {
  const [addMenuItem, { isLoading: isAddingMenuItem }] = useAddMenuItemMutation();
  const [updateMenuItem, { isLoading: isUpdatingMenuItem }] = useUpdateMenuItemMutation();
  const [addCategory, { isLoading: isAddingCategory }] = useAddCategoryMutation();
  const { data: categories = [], refetch: refetchCategories } = useGetCategoriesQuery();
  
  // Get mastermind restaurant ID from activeRestaurantId or find it dynamically
  const getMastermindRestaurantId = () => {
    if (activeRestaurantId) {
      return activeRestaurantId;
    }
    // If no activeRestaurantId provided, we'll need to get it from the parent component
    return null;
  };
  
  const mastermindRestaurantId = getMastermindRestaurantId();
  
  // Use the new ingredients API endpoint with mastermind restaurant ID
  const {
    data: recipesData,
    isLoading: recipesLoading,
    isError: recipesError,
    refetch: refetchRecipes,
  } = useGetRecipesDataNewQuery({ 
    restaurantId: mastermindRestaurantId || "mm-a5f415ee" // Fallback to hardcoded ID if none provided
  }, {
    skip: !mastermindRestaurantId && !activeRestaurantId // Skip if no restaurant ID available
  });

  // Also get categories with recipes for beverage data (same as BulkMenuReviewModal.js)
  const {
    data: categoriesWithRecipesData,
    isLoading: categoriesLoading,
    isError: categoriesError,
    refetch: refetchCategoriesWithRecipes
  } = useGetCategoriesWithRecipesQuery(
    { restaurantId: mastermindRestaurantId || activeRestaurantId || '' },
    {
      skip: !mastermindRestaurantId && !activeRestaurantId,
    }
  );
  
  const [formData, setFormData] = useState({
    dishName: "",
    category: "",
    description: "",
    recipes: [], // This will now store recipe IDs
    allergens: [],
    price: "",
    suggestedPairings: [],
    beverageRecipes: [],
    dietaryTags: {
      Vegan: false,
      Vegetarian: false,
      GlutenFree: false,
      Halal: false,
      Kosher: false,
      DairyFree: false,
      NutFree: false,
      LowCarb: false
    },
  });
  
  // Store recipe ID to name mapping for display purposes
  const [recipeIdToName, setRecipeIdToName] = useState({});
  const [recipeNameToId, setRecipeNameToId] = useState({});
  
  const [allergenSearchTerm, setAllergenSearchTerm] = useState("");
  const [pairingSearchTerm, setPairingSearchTerm] = useState("");
  const [recipeSearchTerm, setRecipeSearchTerm] = useState("");
  const [showNewRecipeInput, setShowNewRecipeInput] = useState(false);
  const [showNewAllergenInput, setShowNewAllergenInput] = useState(false);
  const [newRecipeName, setNewRecipeName] = useState("");
  const [newAllergenName, setNewAllergenName] = useState("");
  const [newPairingName, setNewPairingName] = useState("");
  const [showNewPairingInput, setShowNewPairingInput] = useState(false);
  const [newBeverageRecipeName, setNewBeverageRecipeName] = useState("");
  const [showNewBeverageRecipeInput, setShowNewBeverageRecipeInput] = useState(false);
  const [beverageRecipeSearchTerm, setBeverageRecipeSearchTerm] = useState("");
  const [menuItemImage, setMenuItemImage] = useState(null);
  const fileInputRef = useRef(null);
  
  // Bulk document upload states
  const [bulkDocument, setBulkDocument] = useState(null);
  const [isBulkUploading, setIsBulkUploading] = useState(false);
  const bulkFileInputRef = useRef(null);
  
  // Refs for dropdown click outside detection
  const allergenDropdownRef = useRef(null);
  const pairingDropdownRef = useRef(null);
  const recipeDropdownRef = useRef(null);
  const beverageRecipeDropdownRef = useRef(null);
  
  // Handle click outside to close dropdowns
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (allergenDropdownRef.current && !allergenDropdownRef.current.contains(event.target)) {
        setAllergenSearchTerm("");
      }
      if (pairingDropdownRef.current && !pairingDropdownRef.current.contains(event.target)) {
        setPairingSearchTerm("");
      }
      if (recipeDropdownRef.current && !recipeDropdownRef.current.contains(event.target)) {
        setRecipeSearchTerm("");
      }
      if (beverageRecipeDropdownRef.current && !beverageRecipeDropdownRef.current.contains(event.target)) {
        setBeverageRecipeSearchTerm("");
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);
  
  // Bulk review modal states
  const [showBulkReviewModal, setShowBulkReviewModal] = useState(false);
  const [bulkMenuItems, setBulkMenuItems] = useState([]);
  
  console.log({menuItemImage})
  // Category creation state
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryType, setNewCategoryType] = useState("food");
  
  // Extract recipe names from API data and create ID mappings
  const availableRecipes = recipesData?.ingredients?.map(recipe => recipe.name) || [];
  
  // Create ID to name and name to ID mappings when recipes data changes
  useEffect(() => {
    if (recipesData?.ingredients) {
      const idToName = {};
      const nameToId = {};
      recipesData.ingredients.forEach(recipe => {
        idToName[recipe.id] = recipe.name;
        nameToId[recipe.name] = recipe.id;
      });
      setRecipeIdToName(idToName);
      setRecipeNameToId(nameToId);
    }
  }, [recipesData]);
  
  // Debug logging
  console.log('Recipes data from API:', recipesData);
  console.log('Available recipes:', availableRecipes);
  console.log('Recipe ID to name mapping:', recipeIdToName);
  console.log('Recipe name to ID mapping:', recipeNameToId);
  console.log('Recipes loading:', recipesLoading);
  console.log('Recipes error:', recipesError);
  
  // Mock data for other dropdowns (keeping existing functionality)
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
    "Sesame",
    "Sulfites",
    "Celery",
    "Lupin",
    "Molluscs",
    "Crustaceans"
  ];
  
  // Get beverage dish names from the database for wine/beer pairing (exactly like BulkMenuReviewModal.js)
  const availablePairings = (() => {
    // Use categoriesWithRecipesData (same as MenuRecipe.js) instead of recipesData
    const categoriesData = categoriesWithRecipesData?.categories || [];
    
    if (!categoriesData || categoriesData.length === 0) {
      console.log('No categoriesWithRecipesData.categories available');
      return [...(beverageDishNames || [])];
    }
    
    console.log('Available categories:', categoriesData.map(cat => cat.name));
    
    // Find beverages category - try multiple matching strategies
    const beveragesCategory = categoriesData.find(cat => {
      if (!cat.name) return false;
      const name = cat.name.toLowerCase();
      return name.includes('beverage') || 
             name.includes('drink') || 
             name.includes('beverages') ||
             name === 'beverages' ||
             name === 'beverage';
    });
    
    console.log('Found beverages category:', beveragesCategory);
    
    if (beveragesCategory && beveragesCategory.recipes) {
      const beverageNames = beveragesCategory.recipes.map(recipe => recipe.name).filter(Boolean);
      console.log('Extracted beverage names for wine/beer pairing:', beverageNames);
      
      // Combine and remove duplicates
      const allBeverages = [...beverageNames, ...(beverageDishNames || [])];
      const uniqueBeverages = [...new Set(allBeverages)];
      
      return uniqueBeverages;
    }
    
    // If no beverages category found, try to get all categories and log them for debugging
    console.log('No beverages category found. Available categories:', categoriesData.map(cat => ({
      name: cat.name,
      recipeCount: cat.recipes ? cat.recipes.length : 0
    })));
    
    return [...(beverageDishNames || [])];
  })();
  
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
  
  // Populate form data when editing
  useEffect(() => {
    if (isEditing && menuItem) {
      // Debug logging for ingredients data
      console.log('Editing menu item:', menuItem);
      console.log('Ingredients data type:', typeof menuItem.ingredients);
      console.log('Ingredients data:', menuItem.ingredients);
      
      setFormData({
        dishName: menuItem.name || "",
        category: menuItem.category_id || "",
        description: menuItem.description || "",
        recipes: (() => {
          // Handle ingredients - could be IDs, names, objects, or arrays
          if (Array.isArray(menuItem.ingredients)) {
            // If it's an array, process each item
            return menuItem.ingredients.map(ingredient => {
              if (typeof ingredient === 'object' && ingredient !== null) {
                // If ingredient is an object, try to extract ID or name
                return ingredient.id || ingredient.name || ingredient.toString();
              }
              return String(ingredient);
            });
          } else if (typeof menuItem.ingredients === 'string') {
            // If it's a string, split by comma
            const ingredients = menuItem.ingredients.split(',').map(s => s.trim());
            return ingredients.map(ingredient => {
              // Try to find the ID for this name
              return recipeNameToId[ingredient] || ingredient;
            });
          } else if (menuItem.ingredients && typeof menuItem.ingredients === 'object') {
            // If it's an object, try to extract meaningful data
            console.warn('Unexpected ingredients format:', menuItem.ingredients);
            return [];
          }
          return [];
        })(),
        allergens: Array.isArray(menuItem.allergens) 
          ? menuItem.allergens 
          : (menuItem.allergens && menuItem.allergens !== "None" ? [menuItem.allergens] : []),
        price: menuItem.price ? menuItem.price.replace("$", "") : "",
        suggestedPairings: (() => {
          // Try multiple possible field names for wine/beer pairing
          const pairingData = menuItem.wine_beer_pairing || 
                            menuItem.suggestedPairing || 
                            menuItem.suggested_pairing ||
                            menuItem.wineBeerPairing ||
                            menuItem.pairing ||
                            "";
          return pairingData ? [pairingData] : [];
        })(),
        beverageRecipes: Array.isArray(menuItem.beverageRecipes) 
          ? menuItem.beverageRecipes 
          : (menuItem.beverageRecipes ? menuItem.beverageRecipes.split(',').map(s => s.trim()) : []),
        dietaryTags: (() => {
          // Handle both array and object formats from backend
          if (Array.isArray(menuItem.dietary_tags)) {
            // Convert array format to object format
            const dietaryTagsArray = menuItem.dietary_tags;
            return {
              Vegan: dietaryTagsArray.includes('Vegan'),
              Vegetarian: dietaryTagsArray.includes('Vegetarian'),
              GlutenFree: dietaryTagsArray.includes('GlutenFree'),
              Halal: dietaryTagsArray.includes('Halal'),
              Kosher: dietaryTagsArray.includes('Kosher'),
              DairyFree: dietaryTagsArray.includes('DairyFree'),
              NutFree: dietaryTagsArray.includes('NutFree'),
              LowCarb: dietaryTagsArray.includes('LowCarb')
            };
          } else if (menuItem.dietary_tags && typeof menuItem.dietary_tags === 'object') {
            // Handle object format (fallback)
            return {
              Vegan: menuItem.dietary_tags.Vegan || false,
              Vegetarian: menuItem.dietary_tags.Vegetarian || false,
              GlutenFree: menuItem.dietary_tags.GlutenFree || false,
              Halal: menuItem.dietary_tags.Halal || false,
              Kosher: menuItem.dietary_tags.Kosher || false,
              DairyFree: menuItem.dietary_tags.DairyFree || false,
              NutFree: menuItem.dietary_tags.NutFree || false,
              LowCarb: menuItem.dietary_tags.LowCarb || false
            };
          } else {
            // Default empty object
            return {
              Vegan: false,
              Vegetarian: false,
              GlutenFree: false,
              Halal: false,
              Kosher: false,
              DairyFree: false,
              NutFree: false,
              LowCarb: false
            };
          }
        })(),
      });
    } else if (!isEditing) {
      // Reset form when not editing
      resetForm();
    }
  }, [isEditing, menuItem, recipeNameToId]);

  // Handle adding new category
  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) {
      showErrorToast("Please enter a category name");
      return;
    }

    try {
      const result = await addCategory({ 
        name: newCategoryName.trim(), 
        type: newCategoryType 
      }).unwrap();
      
      showSuccessToast("Category added successfully!");
      setNewCategoryName("");
      setNewCategoryType("food");
      setShowAddCategoryModal(false);
      
      // Safely refetch categories if refetch function is available
      if (refetchCategories) {
        try {
          await refetchCategories();
        } catch (refetchError) {
          console.warn("Could not refetch categories:", refetchError);
        }
      }
      setFormData(prev => ({ ...prev, category: result.id }));
    } catch (error) {
      showErrorToast("Failed to add category");
      console.error("Error adding category:", error);
    }
  };
  
  // Check if current selected category is a beverage category
  const selectedCategory = categories.find(cat => cat.id === formData.category);
  const isBeverageCategory = selectedCategory?.type === "beverage";
  
  // Filter available recipes and allergens based on search terms
  const filteredAvailableAllergens = availableAllergens.filter(
    (allergen) => {
      const searchTerm = allergenSearchTerm.trim();
      return (searchTerm === "" || allergen.toLowerCase().includes(searchTerm.toLowerCase())) &&
             !formData.allergens.includes(allergen);
    }
  );
  const filteredAvailablePairings = availablePairings.filter(
    (pairing) => {
      const searchTerm = pairingSearchTerm.trim();
      return (searchTerm === "" || pairing.toLowerCase().includes(searchTerm.toLowerCase())) &&
             !formData.suggestedPairings.includes(pairing);
    }
  );

  const filteredAvailableRecipes = availableRecipes.filter(
    (recipeName) => {
      const searchTerm = recipeSearchTerm.trim();
      return (searchTerm === "" || recipeName.toLowerCase().includes(searchTerm.toLowerCase()));
    }
  );

  const filteredAvailableBeverageRecipes = availableBeverageRecipes.filter(
    (beverageRecipe) => {
      const searchTerm = beverageRecipeSearchTerm.trim();
      return (searchTerm === "" || beverageRecipe.toLowerCase().includes(searchTerm.toLowerCase())) &&
             !formData.beverageRecipes.includes(beverageRecipe);
    }
  ); 

  // Add menu item handlers
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    setMenuItemImage(file);
  };

  // Bulk document upload handlers
  const handleBulkDocumentChange = (e) => {
    const file = e.target.files[0];
    setBulkDocument(file);
  };

  const handleBulkDocumentSubmit = async () => {
    if (!bulkDocument) {
      showErrorToast("Please select a document to upload");
      return;
    }

    if (!mastermindRestaurantId && !activeRestaurantId) {
      showErrorToast("Please select a restaurant first");
      return;
    }

    setIsBulkUploading(true);
    
    try {
      // Get current user from Supabase
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      if (userError || !user) {
        showErrorToast("Authentication failed. Please log in again.");
        setIsBulkUploading(false);
        return;
      }

      const formData = new FormData();
      formData.append("file", bulkDocument);
      formData.append("user_id", user.id);
      formData.append("restaurant_id", mastermindRestaurantId || activeRestaurantId);

      const response = await fetch("/api/uploadMenu", {
        method: "POST",
        body: formData,
      });

      // Handle different response statuses gracefully
      if (!response.ok) {
        let errorMessage = "Failed to process document. Please try again.";
        
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch (parseError) {
          // If we can't parse the error response, use the status code
          console.error("Could not parse error response:", parseError);
          
          switch (response.status) {
            case 400:
              errorMessage = "Invalid file or missing required information.";
              break;
            case 401:
              errorMessage = "Authentication failed. Please log in again.";
              break;
            case 403:
              errorMessage = "You don't have permission to upload to this restaurant.";
              break;
            case 413:
              errorMessage = "File is too large. Please use a smaller file.";
              break;
            case 415:
              errorMessage = "Unsupported file type. Please use PDF, DOCX, TXT, or image files.";
              break;
            case 429:
              errorMessage = "Too many requests. Please wait a moment and try again.";
              break;
            case 500:
              errorMessage = "Server error. Please try again later.";
              break;
            default:
              errorMessage = `Upload failed with status ${response.status}. Please try again.`;
          }
        }
        
        console.error(`HTTP error! status: ${response.status}`, errorMessage);
        showErrorToast(errorMessage);
        setIsBulkUploading(false);
        return; // Exit early, don't continue processing
      }

      const result = await response.json();
      
      if (result.menuItems && result.menuItems.length > 0) {
        showSuccessToast(`Successfully processed ${result.menuItems.length} menu items from document`);
        
        // Store the bulk menu items and show review modal
        setBulkMenuItems(result.menuItems);
        setShowBulkReviewModal(true);
        
        // Reset bulk upload state
        setBulkDocument(null);
        if (bulkFileInputRef.current) {
          bulkFileInputRef.current.value = "";
        }
        
        // Don't close the main modal yet - wait for review
      } else {
        showErrorToast("No menu items found in the document. Please check the file content.");
      }
      
    } catch (error) {
      console.error("Error uploading bulk document:", error);
      
      // Handle different types of errors gracefully
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        showErrorToast("Network error. Please check your connection and try again.");
      } else if (error.name === 'AbortError') {
        showErrorToast("Upload was cancelled.");
      } else {
        showErrorToast("An unexpected error occurred. Please try again.");
      }
    } finally {
      setIsBulkUploading(false);
    }
  };
  const handleAddRecipe = (recipeId) => {
    if (recipeId && !formData.recipes.includes(recipeId)) {
      setFormData((prev) => ({ ...prev, recipes: [...prev.recipes, recipeId] }));
    }
  };
  
  const handleRemoveRecipe = (recipeId) => {
    setFormData((prev) => ({ ...prev, recipes: prev.recipes.filter((r) => r !== recipeId) }));
  };
  
  const handleAddAllergen = (allergen) => {
    setFormData((prev) => ({ ...prev, allergens: [...prev.allergens, allergen] }));
  };
  const handleRemoveAllergen = (allergen) => {
    setFormData((prev) => ({ ...prev, allergens: prev.allergens.filter((a) => a !== allergen) }));
  };
  const handleAddPairing = (pairing) => {
    setFormData((prev) => ({ ...prev, suggestedPairings: [...prev.suggestedPairings, pairing] }));
  };
  const handleRemovePairing = (pairing) => {
    setFormData((prev) => ({ ...prev, suggestedPairings: prev.suggestedPairings.filter((p) => p !== pairing) }));
  };
  const handleAddBeverageRecipe = (beverageRecipe) => {
    setFormData((prev) => ({ ...prev, beverageRecipes: [...prev.beverageRecipes, beverageRecipe] }));
  };
  const handleRemoveBeverageRecipe = (beverageRecipe) => {
    setFormData((prev) => ({ ...prev, beverageRecipes: prev.beverageRecipes.filter((b) => b !== beverageRecipe) }));
  };

  const handleAddNewRecipe = () => {
    if (newRecipeName.trim() && !availableRecipes.includes(newRecipeName.trim())) {
      // For new recipes, we'll add the name directly since it doesn't have an ID yet
      // This will be handled by the backend when creating the menu item
      handleAddRecipe(newRecipeName.trim());
      setNewRecipeName("");
      setShowNewRecipeInput(false);
      showSuccessToast("New recipe added successfully!");
    }
  };

  const handleAddNewAllergen = () => {
    if (newAllergenName.trim() && !availableAllergens.includes(newAllergenName.trim())) {
      handleAddAllergen(newAllergenName.trim());
      setNewAllergenName("");
      setShowNewAllergenInput(false);
      showSuccessToast("New allergen added successfully!");
    }
  };

  const handleAddNewPairing = () => {
    if (newPairingName.trim() && !availablePairings.includes(newPairingName.trim())) {
      handleAddPairing(newPairingName.trim());
      setNewPairingName("");
      setShowNewPairingInput(false);
      showSuccessToast("New pairing added successfully!");
    }
  };

  const handleAddNewBeverageRecipe = () => {
    if (newBeverageRecipeName.trim() && !availableBeverageRecipes.includes(newBeverageRecipeName.trim())) {
      handleAddBeverageRecipe(newBeverageRecipeName.trim());
      setNewBeverageRecipeName("");
      setShowNewBeverageRecipeInput(false);
      showSuccessToast("New beverage recipe added successfully!");
    }
  };

  // Add/Edit menu item submit
  const handleSubmit = async () => {
    // Check if mastermind restaurant ID is available
    if (!mastermindRestaurantId && !activeRestaurantId) {
      showErrorToast("No restaurant ID available. Please ensure you have a restaurant selected.");
      return;
    }
    
    // Ensure we have a valid restaurant ID
    const restaurantId = mastermindRestaurantId || activeRestaurantId;
    if (!restaurantId || restaurantId.trim() === "") {
      showErrorToast("Invalid restaurant ID. Please ensure you have a valid restaurant selected.");
      return;
    }
    
    // Validation - check all required fields
    if (!formData.dishName.trim()) {
      showErrorToast("Please enter a dish name");
      return;
    }
    if (!formData.category) {
      showErrorToast("Please select a category");
      return;
    }
    if (!formData.description.trim()) {
      showErrorToast("Please enter a description");
      return;
    }
    if (formData.allergens.length === 0) {
      showErrorToast("Please add at least one allergen (or select 'None')");
      return;
    }
    if (!formData.price || formData.price.trim() === "" || isNaN(Number(formData.price)) || Number(formData.price) <= 0) {
      showErrorToast("Please enter a valid price greater than 0");
      return;
    }
    
    // Dietary tags are optional - no validation needed

    try {
      // For create: backend expects multipart/form-data with specific keys
      // Keep update logic unchanged to avoid breaking existing flows
      let payload = null;
      if (!isEditing) {
        const formDataToSend = new FormData();
        const priceString = formData.price !== "" && !isNaN(Number(formData.price)) && Number(formData.price) > 0
          ? Number(formData.price).toFixed(2)
          : "0.01";

        formDataToSend.append("restaurantId", restaurantId);
        formDataToSend.append("name", formData.dishName || "");
        formDataToSend.append("description", formData.description || "");
        formDataToSend.append("price", priceString);
        // Send ingredient IDs for ADD operation (ingredientIds field) - only if there are recipes
        if (formData.recipes && formData.recipes.length > 0) {
          formDataToSend.append("ingredientIds", formData.recipes.join(","));
        }
        formDataToSend.append("allergens", (formData.allergens || []).join(","));
        // Use comma-joined string for pairing(s) - only if there are pairings
        if (formData.suggestedPairings && formData.suggestedPairings.length > 0) {
          formDataToSend.append("wineBeerPairing", formData.suggestedPairings.join(","));
        }
        if (formData.beverageRecipes && formData.beverageRecipes.length > 0) {
          formDataToSend.append("beverageRecipes", formData.beverageRecipes.join(","));
        }
        formDataToSend.append("categoryId", formData.category || "");
        // Add dietary tags (only if any are selected)
        const selectedDietaryTags = Object.entries(formData.dietaryTags).filter(([key, value]) => value).map(([key]) => key);
        if (selectedDietaryTags.length > 0) {
          formDataToSend.append("dietaryTags", selectedDietaryTags);
        }
        if (menuItemImage) {
          formDataToSend.append("image", menuItemImage);
        }
        payload = formDataToSend;
      } else {
        // Preserve existing update payload structure
        payload = {
          name: formData.dishName,
          categoryId: formData.category,
          description: formData.description,
          recipes: formData.recipes,
          allergens: formData.allergens,
          price: formData.price,
          suggestedPairings: formData.suggestedPairings,
          beverageRecipes: formData.beverageRecipes,
          restaurantId: restaurantId,
        };
      }
      console.log({ payload });
      
      if (isEditing && menuItem) {
        // Build multipart/form-data for updates so image can be preserved/changed
        const updateData = new FormData();
        const priceStringUpd = formData.price !== "" && !isNaN(Number(formData.price)) && Number(formData.price) > 0
          ? Number(formData.price).toFixed(2)
          : "0.01";

        updateData.append("name", formData.dishName || "");
        updateData.append("description", formData.description || "");
        updateData.append("price", priceStringUpd);
        // Send ingredient IDs for UPDATE operation (ingredient_ids field) - only if there are recipes
        if (formData.recipes && formData.recipes.length > 0) {
          updateData.append("ingredient_ids", formData.recipes.join(","));
        }
        updateData.append("allergens", (formData.allergens || []).join(","));
        updateData.append("categoryId", formData.category || "");
        // Only send pairings if there are any
        if (formData.suggestedPairings && formData.suggestedPairings.length > 0) {
          updateData.append("wineBeerPairing", formData.suggestedPairings.join(","));
        }
        if (formData.beverageRecipes && formData.beverageRecipes.length > 0) {
          updateData.append("beverageRecipes", formData.beverageRecipes.join(","));
        }
        // Add dietary tags (only if any are selected)
        const selectedDietaryTags = Object.entries(formData.dietaryTags).filter(([key, value]) => value).map(([key]) => key);
        if (selectedDietaryTags.length > 0) {
          updateData.append("dietary_tags", selectedDietaryTags);
        }
        if (menuItemImage) {
          updateData.append("image", menuItemImage);
        }

        await updateMenuItem({ id: menuItem.id, data: updateData }).unwrap();
        showSuccessToast("Menu item updated successfully");
      } else {
        await addMenuItem({data: payload}).unwrap();
        showSuccessToast("Menu item added successfully");
      }
      
      // Call success callback first to refresh data
      onSuccess();
      
      // Close the modal after successful operation
      onClose();
      
    } catch (e) {
      console.error("Error submitting menu item:", e);
      // Only show error toast if it's not a cancelled request or timeout
      if (e.status !== "CANCELLED" && e.status !== "TIMEOUT") {
        // Extract error message from the response
        let errorMessage = isEditing ? "Failed to update menu item" : "Failed to add menu item";
        
        // Check for specific backend error messages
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
      }
    }
  };

  const resetForm = () => {
    setFormData({
      dishName: "",
      category: "",
      description: "",
      recipes: [],
      allergens: [],
      price: "",
      suggestedPairings: [],
      beverageRecipes: [],
      dietaryTags: {
        Vegan: false,
        Vegetarian: false,
        GlutenFree: false,
        Halal: false,
        Kosher: false,
        DairyFree: false,
        NutFree: false,
        LowCarb: false
      },
    });
    setAllergenSearchTerm("");
    setPairingSearchTerm("");
    setRecipeSearchTerm("");
    setBeverageRecipeSearchTerm("");
    setShowNewRecipeInput(false);
    setShowNewAllergenInput(false);
    setShowNewPairingInput(false);
    setNewRecipeName("");
    setNewAllergenName("");
    setNewPairingName("");
    setNewBeverageRecipeName("");
    setShowNewBeverageRecipeInput(false);
    setMenuItemImage(null);
    setBulkDocument(null);
    setBulkMenuItems([]);
    // Don't close bulk modal if it's open - let it manage its own state
    // setShowBulkReviewModal(false);
    if (bulkFileInputRef.current) {
      bulkFileInputRef.current.value = "";
    }
  };

  const handleClose = () => {
    resetForm();
    // Explicitly close bulk modal when main modal closes
    setShowBulkReviewModal(false);
    onClose();
  };

  // Bulk review modal handlers
  const handleBulkReviewClose = () => {
    setShowBulkReviewModal(false);
    setBulkMenuItems([]);
  };

  const handleBulkReviewSuccess = () => {
    setShowBulkReviewModal(false);
    setBulkMenuItems([]);
    onSuccess(); // Refresh the main menu data
    onClose(); // Close the main modal
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 z-[60]"
        onClick={handleClose}
      />
      {/* Modal */}
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
        <div className="bg-[#f2f3f3] rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-primary mb-4">
              {isEditing ? "Edit Menu Item" : "Add Menu Item"}
            </h2>
            <div className="flex items-center gap-3">
              <button
                onClick={() => fileInputRef.current.click()}
                className="bg-[#1F74F2] text-white px-4 py-2 rounded-lg hover:bg-[#1F74F2]/60 transition-colors flex items-center gap-2"
              >
                <FiUpload className="w-4 h-4" />
                <span className="hidden md:inline">Upload Image</span>
              </button>
              <button
                onClick={() => bulkFileInputRef.current.click()}
                className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white px-4 py-2 rounded-lg hover:from-[#4F7DFF]/80 hover:to-[#6C4DFF]/80 transition-colors flex items-center gap-2"
                disabled={isBulkUploading}
              >
                <FiUpload className="w-4 h-4" />
                <span className="hidden md:inline">
                  {isBulkUploading ? "Processing..." : "Bulk Document"}
                </span>
              </button>
              <button
                onClick={handleClose}
                className="text-gray-400 hover:text-gray-600"
              >
                <FiX className="w-6 h-6" />
              </button>
            </div>
          </div>
          
          {/* Form */}
          <div className="p-6 space-y-6">
            {/* Image Upload */}
            <div>
              <label htmlFor="menu-item-image" className="block text-sm font-medium text-gray-700 mb-2">
                Menu Item Image
              </label>
              <input
                id="menu-item-image"
                type="file"
                ref={fileInputRef}
                onChange={handleImageChange}
                className="hidden"
                accept="image/*"
              />
              <input
                id="bulk-document"
                type="file"
                ref={bulkFileInputRef}
                onChange={handleBulkDocumentChange}
                className="hidden"
                accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png"
              />
              {(menuItemImage || (isEditing && menuItem && menuItem.image_url)) && (
                <img
                  src={menuItemImage ? URL.createObjectURL(menuItemImage) : menuItem.image_url}
                  alt="Preview"
                  className="mt-2 h-20 w-20 object-cover rounded-md"
                />
              )}
              {!menuItemImage && !(isEditing && menuItem && menuItem.image_url) && (
                <div className="mt-2 h-20 w-20 bg-gray-200 rounded-md flex items-center justify-center text-gray-400">
                  No Image
                </div>
              )}
            </div>

            {/* Bulk Document Upload Section */}
            {bulkDocument && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <FiUpload className="w-5 h-5 text-blue-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-blue-900">Document Selected</p>
                      <p className="text-sm text-blue-700 truncate">{bulkDocument.name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={handleBulkDocumentSubmit}
                      disabled={isBulkUploading}
                      className="bg-blue-600 text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm sm:text-base"
                    >
                      {isBulkUploading ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          <span className="hidden sm:inline">Processing...</span>
                          <span className="sm:hidden">Processing...</span>
                        </>
                      ) : (
                        <>
                          <FiUpload className="w-4 h-4" />
                          <span className="hidden sm:inline">Process Document</span>
                          <span className="sm:hidden">Process</span>
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => {
                        setBulkDocument(null);
                        if (bulkFileInputRef.current) {
                          bulkFileInputRef.current.value = "";
                        }
                      }}
                      className="text-blue-600 hover:text-blue-800 p-2"
                      disabled={isBulkUploading}
                    >
                      <FiX className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            
            {/* Dish Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Dish Name</label>
              <input
                type="text"
                value={formData.dishName}
                onChange={(e) => setFormData((prev) => ({ ...prev, dishName: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter dish name"
              />
            </div>
            
            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none pr-10"
                  >
                    <option value="">Select category</option>
                    {categories && categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                  <HiChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddCategoryModal(true)}
                  className="px-4 py-2 bg-[#1F74F2] text-white rounded-lg hover:bg-[#1F74F2]/60 transition-colors flex items-center gap-2"
                >
                  <FiPlus className="w-4 h-4" />
                  Add Category
                </button>
              </div>
            </div>
            
            {/* Dietary Tags */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Dietary tags
                {/* <span className="ml-1 text-xs text-gray-500">(V=Vegetarian, VG=Vegan, GF=Gluten-free, DF=Dairy free, NF=Nut-free, H=Halal, K=Kosher, LC=Low-Carb/Keto)</span> */}
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: 'Vegan', label: 'Vegan' },
                  { key: 'Vegetarian', label: 'Vegetarian' },
                  { key: 'GlutenFree', label: 'Gluten-free' },
                  { key: 'Halal', label: 'Halal' },
                  { key: 'Kosher', label: 'Kosher' },
                  { key: 'DairyFree', label: 'Dairy free' },
                  { key: 'NutFree', label: 'Nut-free' },
                  { key: 'LowCarb', label: 'Low-Carb / Keto' }
                ].map((tag) => (
                  <label key={tag.key} className="flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.dietaryTags?.[tag.key] || false}
                      onChange={(e) => {
                        setFormData((prev) => ({
                          ...prev,
                          dietaryTags: {
                            ...prev.dietaryTags,
                            [tag.key]: e.target.checked
                          }
                        }));
                      }}
                      className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 focus:ring-2"
                    />
                    <span className="ml-2 text-sm text-gray-700">{tag.label}</span>
                  </label>
                ))}

              </div>
            </div>
            
            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Item Notes</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter dish description"
              />
            </div>
            
            {/* Recipes used in this dish */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
              Sub-Recipes
                {recipesLoading && (
                  <span className="ml-2 text-xs text-gray-500">(Loading...)</span>
                )}
              </label>
              <div className="flex flex-col md:flex-row items-start md:items-center gap-2">
                <div className="flex-1 flex flex-wrap gap-2 min-h-[40px] px-3 py-2 border border-gray-300 rounded-lg w-full">
                  {formData.recipes.map((recipeId, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center gap-1 bg-gray-200 text-gray-700 px-2 py-1 rounded text-sm"
                    >
                      {(() => {
                        // Try to get the recipe name from the mapping
                        const recipeName = recipeIdToName[recipeId];
                        if (recipeName) {
                          return recipeName;
                        }
                        // If no mapping available, check if it's already a name
                        if (typeof recipeId === 'string' && !recipeId.includes('-')) {
                          return recipeId; // Likely already a name
                        }
                        // Fallback for debugging
                        return `Recipe ${index + 1} (${recipeId})`;
                      })()}
                      <button
                        onClick={() => handleRemoveRecipe(recipeId)}
                        className="text-gray-500 hover:text-gray-700"
                      >
                        <FiX className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="relative w-full md:w-auto" ref={recipeDropdownRef}>
                  <input
                    type="text"
                    placeholder="Search recipes..."
                    value={recipeSearchTerm}
                    onChange={(e) => setRecipeSearchTerm(e.target.value)}
                    onFocus={() => {
                      setAllergenSearchTerm("");
                      setPairingSearchTerm("");
                      setRecipeSearchTerm(recipeSearchTerm || " ");
                    }}
                    className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                    disabled={recipesLoading}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAllergenSearchTerm("");
                      setPairingSearchTerm("");
                      setRecipeSearchTerm(recipeSearchTerm ? "" : " ");
                    }}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <FiChevronDown className="w-4 h-4" />
                  </button>
                  {(recipeSearchTerm || recipeSearchTerm === " ") && (
                    <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto">
                      {filteredAvailableRecipes.length > 0 ? (
                        filteredAvailableRecipes.map((recipeName) => {
                          const recipeId = recipeNameToId[recipeName];
                          if (recipeId && !formData.recipes.includes(recipeId)) {
                            return (
                              <button
                                key={recipeId}
                                onClick={() => {
                                  handleAddRecipe(recipeId);
                                  setRecipeSearchTerm("");
                                }}
                                className="w-full px-3 py-2 text-left hover:bg-gray-100 text-sm"
                                type="button"
                              >
                                {recipeName}
                              </button>
                            );
                          }
                          return null;
                        })
                      ) : (
                        <div className="px-3 py-2 text-gray-500 text-sm">
                          No recipes found
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {showNewRecipeInput ? (
                  <div className="flex items-center gap-2 w-full md:w-auto">
                    <input
                      type="text"
                      placeholder="New recipe name"
                      value={newRecipeName}
                      onChange={(e) => setNewRecipeName(e.target.value)}
                      className="flex-1 md:flex-none px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      autoFocus
                      onKeyPress={(e) => {
                        if (e.key === "Enter") {
                          handleAddNewRecipe();
                        }
                      }}
                    />
                    <button
                      onClick={handleAddNewRecipe}
                      className="text-green-600 hover:text-green-800 text-sm"
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => {
                        setShowNewRecipeInput(false);
                        setNewRecipeName("");
                      }}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    // onClick={() => setShowNewRecipeInput(true)}
                    // className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white p-2 rounded-full hover:bg-blue-700 transition-colors w-full md:w-auto flex justify-center"
                  >
                    {/* <FiPlus className="w-4 h-4" /> */}
                  </button>
                )}
              </div>
              {recipesError && (
                <p className="mt-1 text-sm text-red-500">
                  Error loading recipes. Please try refreshing the page.
                </p>
              )}
            </div>
            
            {/* Allergens */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Allergens</label>
              <div className="flex flex-col md:flex-row items-start md:items-center gap-2">
                <div className="flex-1 flex flex-wrap gap-2 min-h-[40px] px-3 py-2 border border-gray-300 rounded-lg w-full">
                  {formData.allergens.map((allergen, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center gap-1 bg-gray-200 text-gray-700 px-2 py-1 rounded text-sm"
                    >
                      {allergen}
                      <button
                        onClick={() => handleRemoveAllergen(allergen)}
                        className="text-gray-500 hover:text-gray-700"
                      >
                        <FiX className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="relative w-full md:w-auto" ref={allergenDropdownRef}>
                  <div className="flex">
                    <input
                      type="text"
                      placeholder="Search allergens..."
                      value={allergenSearchTerm}
                      onChange={(e) => setAllergenSearchTerm(e.target.value)}
                      onFocus={() => {
                      setPairingSearchTerm("");
                      setRecipeSearchTerm("");
                      setAllergenSearchTerm(allergenSearchTerm || " ");
                    }}
                      className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPairingSearchTerm("");
                        setRecipeSearchTerm("");
                        setAllergenSearchTerm(allergenSearchTerm ? "" : " ");
                      }}
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <FiChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                  {(allergenSearchTerm || allergenSearchTerm === " ") && (
                    <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto">
                      {filteredAvailableAllergens.length > 0 ? (
                        filteredAvailableAllergens.map((allergen) => (
                          <button
                            key={allergen}
                            onClick={() => {
                              handleAddAllergen(allergen);
                              setAllergenSearchTerm("");
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-gray-100 text-sm"
                          >
                            {allergen}
                          </button>
                        ))
                      ) : (
                        <div className="px-3 py-2 text-gray-500 text-sm">
                          No allergens found
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {showNewAllergenInput ? (
                  <div className="flex items-center gap-2 w-full md:w-auto">
                    <input
                      type="text"
                      placeholder="New allergen name"
                      value={newAllergenName}
                      onChange={(e) => setNewAllergenName(e.target.value)}
                      className="flex-1 md:flex-none px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      autoFocus
                      onKeyPress={(e) => {
                        if (e.key === "Enter") {
                          handleAddNewAllergen();
                        }
                      }}
                    />
                    <button
                      onClick={handleAddNewAllergen}
                      className="text-green-600 hover:text-green-800 text-sm"
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => {
                        setShowNewAllergenInput(false);
                        setNewAllergenName("");
                      }}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowNewAllergenInput(true)}
                    className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white p-2 rounded-full hover:bg-blue-700 transition-colors w-full md:w-auto flex justify-center"
                  >
                    <FiPlus className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
            
            {/* Price */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Price</label>
              <input
                type="text"
                value={formData.price}
                onChange={(e) => {
                  const value = e.target.value;
                  // Only allow numbers and one decimal point
                  const validValue = value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
                  setFormData((prev) => ({ ...prev, price: validValue }));
                }}
                onKeyDown={(e) => {
                  // Prevent non-numeric keys except backspace, delete, tab, escape, enter, and decimal point
                  if (
                    !['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) &&
                    !(e.key >= '0' && e.key <= '9') &&
                    e.key !== '.'
                  ) {
                    e.preventDefault();
                  }
                  // Prevent multiple decimal points
                  if (e.key === '.' && formData.price.includes('.')) {
                    e.preventDefault();
                  }
                }}
                placeholder="12.99"
                className="w-full px-3 py-2 border border-gray-300 rounded"
              />
            </div>
            
            {/* Suggested Pairings */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Suggested Pairings</label>
              <div className="flex flex-col md:flex-row items-start md:items-center gap-2">
                <div className="flex-1 flex flex-wrap gap-2 min-h-[40px] px-3 py-2 border border-gray-300 rounded-lg w-full">
                  {formData.suggestedPairings.map((pairing, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center gap-1 bg-gray-200 text-gray-700 px-2 py-1 rounded text-sm"
                    >
                      {pairing}
                      <button
                        onClick={() => handleRemovePairing(pairing)}
                        className="text-gray-500 hover:text-gray-700"
                      >
                        <FiX className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="relative w-full md:w-auto" ref={pairingDropdownRef}>
                  <div className="flex">
                    <input
                      type="text"
                      placeholder="Search pairings..."
                      value={pairingSearchTerm}
                      onChange={(e) => setPairingSearchTerm(e.target.value)}
                      onFocus={() => {
                        setAllergenSearchTerm("");
                        setRecipeSearchTerm("");
                        setPairingSearchTerm(pairingSearchTerm || " ");
                      }}
                      className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setAllergenSearchTerm("");
                        setRecipeSearchTerm("");
                        setPairingSearchTerm(pairingSearchTerm ? "" : " ");
                      }}
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <FiChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                  {(pairingSearchTerm || pairingSearchTerm === " ") && (
                    <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto">
                      {filteredAvailablePairings.length > 0 ? (
                        filteredAvailablePairings.map((pairing) => (
                          <button
                            key={pairing}
                            onClick={() => {
                              handleAddPairing(pairing);
                              setPairingSearchTerm("");
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-gray-100 text-sm"
                          >
                            {pairing}
                          </button>
                        ))
                      ) : (
                        <div className="px-3 py-2 text-gray-500 text-sm">
                          No pairings found
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {showNewPairingInput ? (
                  <div className="flex items-center gap-2 w-full md:w-auto">
                    <input
                      type="text"
                      placeholder="New pairing name"
                      value={newPairingName}
                      onChange={(e) => setNewPairingName(e.target.value)}
                      className="flex-1 md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      autoFocus
                      onKeyPress={(e) => {
                        if (e.key === "Enter") {
                          handleAddNewPairing();
                        }
                      }}
                    />
                    <button
                      onClick={handleAddNewPairing}
                      className="text-green-600 hover:text-green-800 text-sm"
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => {
                        setShowNewPairingInput(false);
                        setNewPairingName("");
                      }}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowNewPairingInput(true)}
                    className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white p-2 rounded-full hover:bg-blue-700 transition-colors w-full md:w-auto flex justify-center"
                  >
                    <FiPlus className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
            
            {/* Beverage Recipes - Only show when menuType is not "food" */}
            {menuType !== "food" && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Beverage Recipes</label>
                <div className="flex flex-col md:flex-row items-start md:items-center gap-2">
                  <div className="flex-1 flex flex-wrap gap-2 min-h-[40px] px-3 py-2 border border-gray-300 rounded-lg w-full">
                    {formData.beverageRecipes.map((bev, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center gap-1 bg-gray-200 text-gray-700 px-2 py-1 rounded text-sm"
                      >
                        {bev}
                        <button
                          onClick={() => handleRemoveBeverageRecipe(bev)}
                          className="text-gray-500 hover:text-gray-700"
                        >
                          <FiX className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="relative w-full md:w-auto" ref={beverageRecipeDropdownRef}>
                    <div className="flex">
                      <input
                        type="text"
                        placeholder="Search beverage recipes..."
                        value={beverageRecipeSearchTerm}
                        onChange={(e) => setBeverageRecipeSearchTerm(e.target.value)}
                        onFocus={() => {
                          setAllergenSearchTerm("");
                          setPairingSearchTerm("");
                          setRecipeSearchTerm("");
                          setBeverageRecipeSearchTerm(beverageRecipeSearchTerm || " ");
                        }}
                        className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setAllergenSearchTerm("");
                          setPairingSearchTerm("");
                          setRecipeSearchTerm("");
                          setBeverageRecipeSearchTerm(beverageRecipeSearchTerm ? "" : " ");
                        }}
                        className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        <FiChevronDown className="w-4 h-4" />
                      </button>
                    </div>
                    {(beverageRecipeSearchTerm || beverageRecipeSearchTerm === " ") && (
                      <div className="absolute bottom-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto mb-1">
                        {filteredAvailableBeverageRecipes.length > 0 ? (
                          filteredAvailableBeverageRecipes.map((beverageRecipe) => (
                            <button
                              key={beverageRecipe}
                              onClick={() => {
                                handleAddBeverageRecipe(beverageRecipe);
                                setBeverageRecipeSearchTerm("");
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-gray-100 text-sm"
                              type="button"
                            >
                              {beverageRecipe}
                            </button>
                          ))
                        ) : (
                          <div className="px-3 py-2 text-gray-500 text-sm">
                            No beverage recipes found
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  {showNewBeverageRecipeInput ? (
                    <div className="flex items-center gap-2 w-full md:w-auto">
                      <input
                        type="text"
                        placeholder="New beverage recipe"
                        value={newBeverageRecipeName}
                        onChange={(e) => setNewBeverageRecipeName(e.target.value)}
                        className="flex-1 md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        autoFocus
                        onKeyPress={(e) => {
                          if (e.key === "Enter") {
                            handleAddNewBeverageRecipe();
                          }
                        }}
                      />
                      <button
                        onClick={handleAddNewBeverageRecipe}
                        className="text-green-600 hover:text-green-800 text-sm"
                      >
                        ✓
                      </button>
                      <button
                        onClick={() => {
                          setShowNewBeverageRecipeInput(false);
                          setNewBeverageRecipeName("");
                        }}
                        className="text-red-600 hover:text-red-800 text-sm"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowNewBeverageRecipeInput(true)}
                      className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white p-2 rounded-full hover:bg-blue-700 transition-colors w-full md:w-auto flex justify-center"
                    >
                      <FiPlus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
          
          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
            <button
              onClick={handleClose}
              className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isAddingMenuItem || isUpdatingMenuItem}
              className="px-4 py-2 bg-[#1F74F2] text-white rounded-lg hover:bg-[#1F74F2]/60 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAddingMenuItem || isUpdatingMenuItem ? "Saving..." : (isEditing ? "Update Menu Item" : "Add Menu Item")}
            </button>
          </div>
        </div>
      </div>

      {/* Add Category Modal */}
      {showAddCategoryModal && (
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
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Category Name *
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

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Category Type *
                  </label>
                  <select
                    value={newCategoryType}
                    onChange={(e) => setNewCategoryType(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="food">Food</option>
                    <option value="beverage">Beverage</option>
                  </select>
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
                  disabled={!newCategoryName.trim() || isAddingCategory}
                  className="px-4 py-2 bg-[#1F74F2] text-white rounded-lg hover:bg-[#1F74F2]/60 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  {isAddingCategory ? "Adding..." : "Add Category"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Bulk Menu Review Modal */}
      <BulkMenuReviewModal
        isOpen={showBulkReviewModal}
        onClose={handleBulkReviewClose}
        onSuccess={handleBulkReviewSuccess}
        menuItems={bulkMenuItems}
        activeRestaurantId={mastermindRestaurantId || activeRestaurantId}
        apiCategories={categories}
      />
    </>
  );
}