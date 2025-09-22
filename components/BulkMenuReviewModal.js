import React, { useState, useEffect } from "react";
import { useBulkMenuAddMutation, useGetRecipesDataForBulkQuery, useGetCategoriesWithRecipesQuery } from "../services/api/Api";
import { showSuccessToast, showErrorToast } from "../utils/toastConfig";
import {
  FiX,
  FiEdit3,
  FiSave, 
  FiTrash2,
  FiPlus
} from "react-icons/fi";
const HiChevronDown = require("react-icons/hi").HiChevronDown;
import { useAddRecipeFromBulkMutation, useUpdateRecipeNewMutation, useAddCategoryMutation, useGetCategoriesQuery } from "../services/api/Api";

export default function BulkMenuReviewModal({ 
  isOpen, 
  onClose,  onSuccess, 
  menuItems = [],
  activeRestaurantId,
  apiCategories = []
}) {
  const [bulkMenuAdd, { isLoading: isBulkAdding }] = useBulkMenuAddMutation();
  
  // State for AddRecipeModal
  const [showAddRecipeModal, setShowAddRecipeModal] = useState(false);
  
  // AddRecipeModal related state and hooks
  const [addRecipe, { isLoading: isAddingRecipe }] = useAddRecipeFromBulkMutation();
  const [updateRecipe, { isLoading: isUpdatingRecipe }] = useUpdateRecipeNewMutation();
  const [addCategory, { isLoading: isAddingCategory }] = useAddCategoryMutation();
  const { refetch: refetchCategoriesList } = useGetCategoriesQuery();
  
  // AddRecipeModal form state
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    ingredients: "",
    allergens: "",
    substitutions: "",
    wine_beer_pairing: "",
    category_id: "",
  });

  // Chips inputs state for modal
  const [ingredientsList, setIngredientsList] = useState([]);
  const [allergensList, setAllergensList] = useState([]);
  const [ingredientSearch, setIngredientSearch] = useState("");
  const [allergenSearch, setAllergenSearch] = useState("");
  const [showNewIngredientInput, setShowNewIngredientInput] = useState(false);
  const [showNewAllergenInput, setShowNewAllergenInput] = useState(false);
  const [newIngredientName, setNewIngredientName] = useState("");
  const [newAllergenName, setNewAllergenName] = useState("");
  
  // Handle click outside to close dropdowns
  useEffect(() => {
    const handleClickOutside = (event) => {
      // Check if the click is inside a dropdown
      const isInsideDropdown = event.target.closest('.dropdown-container') || 
                               event.target.closest('[data-dropdown]') ||
                               event.target.closest('.absolute.top-full');
      
      if (isInsideDropdown) {
        return; // Don't close dropdowns if clicking inside them
      }
      
      // Close allergen search dropdown
      if (allergenSearch) {
        setAllergenSearch("");
      }
      
      // Close ingredient search dropdown
      if (ingredientSearch) {
        setIngredientSearch("");
      }
      
      // Close all item dropdowns
      setEditableItems(prev => prev.map(item => ({
        ...item,
        currentAllergenInput: item.currentAllergenInput === " " ? "" : item.currentAllergenInput,
        currentIngredientInput: item.currentIngredientInput === " " ? "" : item.currentIngredientInput,
        currentWinePairingInput: item.currentWinePairingInput === " " ? "" : item.currentWinePairingInput,
        isWinePairingDropdownOpen: false
      })));
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [allergenSearch, ingredientSearch]);

  // Category creation state
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryType, setNewCategoryType] = useState("food");

  // Mock data for dropdowns
  const availableIngredients = [
    "Dashi mayo",
    "Truffle aioli", 
    "Spicy sriracha sauce",
    "Yuzu ponzu",
    "Miso glaze",
    "Fresh basil",
    "Olive oil",
    "Sea salt",
    "Black pepper",
    "Garlic",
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
    "Sesame",
    "Sulfites",
    "Celery",
    "Lupin",
    "Molluscs",
    "Crustaceans"
  ];
  
  
  // Debug function to check modal state
  const handleOpenAddRecipeModal = () => {
    console.log("🔍 handleOpenAddRecipeModal called");
    console.log("🔍 Current showAddRecipeModal state:", showAddRecipeModal);
    console.log("🔍 Current isOpen state:", isOpen);
    setShowAddRecipeModal(true);
    console.log("🔍 Set showAddRecipeModal to true");
  };

  // AddRecipeModal handler functions
  const getMastermindRestaurantId = () => {
    if (activeRestaurantId) {
      return activeRestaurantId;
    }
    return null;
  };

  const mastermindRestaurantId = getMastermindRestaurantId();

  // Handler functions for ingredients
  const handleAddIngredient = (ingredient) => {
    if (!ingredientsList.includes(ingredient)) {
      setIngredientsList((prev) => [...prev, ingredient]);
    }
  };
  
  const handleRemoveIngredient = (ingredient) => {
    setIngredientsList((prev) => prev.filter((i) => i !== ingredient));
  };
  
  const handleAddNewIngredient = () => {
    if (newIngredientName.trim() && !availableIngredients.includes(newIngredientName.trim())) {
      handleAddIngredient(newIngredientName.trim());
      setNewIngredientName("");
      setShowNewIngredientInput(false);
      showSuccessToast("New ingredient added successfully!");
    }
  };

  // Handler functions for allergens
  const handleAddAllergen = (allergen) => {
    if (!allergensList.includes(allergen)) {
      setAllergensList((prev) => [...prev, allergen]);
    }
  };
  
  const handleRemoveAllergen = (allergen) => {
    setAllergensList((prev) => prev.filter((a) => a !== allergen));
  };
  
  const handleAddNewAllergen = () => {
    if (newAllergenName.trim() && !availableAllergens.includes(newAllergenName.trim())) {
      handleAddAllergen(newAllergenName.trim());
      setNewAllergenName("");
      setShowNewAllergenInput(false);
      showSuccessToast("New allergen added successfully!");
    }
  };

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
      
      if (refetchCategoriesList) {
        try {
          await refetchCategoriesList();
        } catch (refetchError) {
          console.warn("Could not refetch categories:", refetchError);
        }
      }
      
      setFormData(prev => ({ ...prev, category_id: result.id }));
    } catch (error) {
      showErrorToast("Failed to add category");
      console.error("Error adding category:", error);
    }
  };

  // Filter available items based on search terms
  const filteredAvailableIngredients = availableIngredients.filter(
    (ingredient) =>
      ingredient.toLowerCase().includes(ingredientSearch.toLowerCase()) &&
      !ingredientsList.includes(ingredient)
  );
  
  const filteredAvailableAllergens = availableAllergens.filter(
    (allergen) => {
      const searchTerm = allergenSearch.trim();
      return (searchTerm === "" || allergen.toLowerCase().includes(searchTerm.toLowerCase())) &&
             !allergensList.includes(allergen);
    }
  );

  const handleAddRecipeSubmit = async (e) => {
    e.preventDefault();
    
    console.log("🔍 handleAddRecipeSubmit called");
    console.log("🔍 Current showAddRecipeModal state:", showAddRecipeModal);
    console.log("🔍 Current isOpen state:", isOpen);
    
    if (!mastermindRestaurantId) {
      showErrorToast("No MASTERMIND restaurant found. Please ensure you have a restaurant with MASTERMIND access.");
      return;
    }
    
    if (!formData.name.trim()) {
      showErrorToast("Please enter a recipe name");
      return;
    }
    if (!formData.description.trim()) {
      showErrorToast("Please enter a description");
      return;
    }
    if (ingredientsList.length === 0) {
      showErrorToast("Please add at least one ingredient");
      return;
    }
    if (allergensList.length === 0) {
      showErrorToast("Please add at least one allergen (or add 'None')");
      return;
    }

    try {
      const payload = {
        name: formData.name.trim(),
        ingredients: ingredientsList,
        allergens: allergensList,
        notes: formData.description.trim(),
        restaurant_id: mastermindRestaurantId
      };

      const result = await addRecipe({ data: payload }).unwrap();
      
      // Add the newly created recipe to the newlyAddedRecipes state
      // Check different possible response structures
      let recipeData = null;
      if (result && result.recipe) {
        recipeData = result.recipe;
      } else if (result && result.id && result.name) {
        recipeData = result;
      } else if (result && result.data) {
        recipeData = result.data;
      }
      
      if (recipeData && recipeData.id && recipeData.name) {
        setNewlyAddedRecipes(prev => [...prev, {
          id: recipeData.id,
          name: recipeData.name,
          type: 'recipe' // Mark as recipe to distinguish from regular ingredients
        }]);
      }
      
      showSuccessToast("Recipe added successfully!");
      
      console.log("🔍 About to close AddRecipeModal");
      console.log("🔍 Before closing - isOpen:", isOpen);
      console.log("🔍 Before closing - showAddRecipeModal:", showAddRecipeModal);
      
      // Close only the AddRecipeModal, keep the bulk modal open
      // Use a more explicit approach to prevent state conflicts
      console.log("🔍 Setting showAddRecipeModal to false...");
      setShowAddRecipeModal(false);
      
      console.log("🔍 After setting showAddRecipeModal to false");
      console.log("🔍 Bulk modal should remain open, isOpen should still be:", isOpen);
      
      // State verification after modal close
      setTimeout(() => {
        console.log("🔍 State check after modal close - showAddRecipeModal:", showAddRecipeModal);
        console.log("🔍 State check after modal close - isOpen:", isOpen);
      }, 50);
      
      console.log("🔍 AddRecipeModal state set to false");
      
      // Reset form
      setFormData({
        name: "",
        description: "",
        price: "",
        ingredients: "",
        allergens: "",
        substitutions: "",
        wine_beer_pairing: "",
        category_id: "",
      });
      setIngredientsList([]);
      setAllergensList([]);
      setIngredientSearch("");
      setAllergenSearch("");
      setShowNewIngredientInput(false);
      setShowNewAllergenInput(false);
      setNewIngredientName("");
      setNewAllergenName("");
      
      console.log("🔍 Form reset complete");
      console.log("🔍 Final showAddRecipeModal state:", false);
      console.log("🔍 Final isOpen state:", isOpen);
      
      // Cache invalidation will automatically update the data
      // No need to manually refetch since we've fixed the cache invalidation
      console.log("🔍 Recipe added successfully, cache will auto-update");
      
    } catch (error) {
      console.error("🔍 Error in handleAddRecipeSubmit:", error);
      showErrorToast("Failed to add recipe");
      console.error("Add recipe error:", error);
    }
  };

  const handleCloseAddRecipeModal = () => {
    console.log("🔍 handleCloseAddRecipeModal called");
    console.log("🔍 Current showAddRecipeModal state:", showAddRecipeModal);
    console.log("🔍 Current isOpen state:", isOpen);
    
    // Reset form
    setFormData({
      name: "",
      description: "",
      price: "",
      ingredients: "",
      allergens: "",
      substitutions: "",
      wine_beer_pairing: "",
      category_id: "",
    });
    setIngredientsList([]);
    setAllergensList([]);
    setIngredientSearch("");
    setAllergenSearch("");
    setShowNewIngredientInput(false);
    setShowNewAllergenInput(false);
    setNewIngredientName("");
    setNewAllergenName("");
    
    console.log("🔍 About to close AddRecipeModal");
    
    // Close only the AddRecipeModal, keep the bulk modal open
    // Use a more explicit approach to prevent state conflicts
    console.log("🔍 Setting showAddRecipeModal to false...");
    setShowAddRecipeModal(false);
    
          // State verification after modal close
      setTimeout(() => {
        console.log("🔍 State check after modal close - showAddRecipeModal:", showAddRecipeModal);
        console.log("🔍 State check after modal close - isOpen:", isOpen);
      }, 50);
    
    console.log("🔍 AddRecipeModal state set to false");
    console.log("🔍 Final showAddRecipeModal state:", false);
    console.log("🔍 Final isOpen state:", isOpen);
  };

  // Get existing ingredients from the database using the same query as MenuRecipe.js
  const {
    data: recipesData,
    isLoading: recipesLoading,
    isError: recipesError,
    refetch: refetchRecipes
  } = useGetRecipesDataForBulkQuery({ 
    restaurantId: activeRestaurantId || "mm-a5f415ee" // Fallback to hardcoded ID if none provided
  }, {
    skip: !activeRestaurantId // Skip if no restaurant ID available
  });

  // Also get categories with recipes for beverage data (same as MenuRecipe.js)
  const {
    data: categoriesWithRecipesData,
    isLoading: categoriesLoading,
    isError: categoriesError,
    refetch: refetchCategoriesWithRecipes
  } = useGetCategoriesWithRecipesQuery(
    { restaurantId: activeRestaurantId || '' },
    {
      skip: !activeRestaurantId,
    }
  );

  // Get beverage dish names from the database for wine/beer pairing
  const availablePairings = (() => {
    // Use categoriesWithRecipesData (same as MenuRecipe.js) instead of recipesData
    const categoriesData = categoriesWithRecipesData?.categories || [];
    
    if (!categoriesData || categoriesData.length === 0) {
      console.log('No categoriesWithRecipesData.categories available');
      return [];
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
      return beverageNames;
    }
    
    // If no beverages category found, try to get all categories and log them for debugging
    console.log('No beverages category found. Available categories:', categoriesData.map(cat => ({
      name: cat.name,
      recipeCount: cat.recipes ? cat.recipes.length : 0
    })));
    
    return [];
  })();
  
  const [editableItems, setEditableItems] = useState([]);
  const [editingItemId, setEditingItemId] = useState(null);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [duplicateExistingItems, setDuplicateExistingItems] = useState([]);
  const [validationErrors, setValidationErrors] = useState({
    hasErrors: false,
    missingRequiredFields: [],
    invalidCategories: [],
    duplicateNames: [],
    conflictingExistingItems: [],
    invalidIngredients: []
  });

  // State to track newly added recipes/ingredients
  const [newlyAddedRecipes, setNewlyAddedRecipes] = useState([]);

  // Extract existing ingredients from API data and combine with newly added recipes
  const existingIngredients = [
    ...(recipesData?.ingredients || []),
    ...newlyAddedRecipes
  ];
  
  // Create ingredient name to ID mapping
  const ingredientNameToId = {};
  existingIngredients.forEach(ingredient => {
    ingredientNameToId[ingredient.name.toLowerCase()] = ingredient.id;
  });

  // Helper function to get ingredient ID if it exists
  const getIngredientId = (ingredientName) => {
    return ingredientNameToId[ingredientName.toLowerCase()];
  };

  // Helper function to check if an ingredient exists in the database
  const isExistingIngredient = (ingredientName) => {
    return ingredientNameToId[ingredientName.toLowerCase()] !== undefined;
  };

  // Initialize editable items when modal opens
  useEffect(() => {
    if (isOpen && menuItems.length > 0) {
      const formattedItems = menuItems.map((item, index) => ({
        id: `temp-${index}`,
        name: item.name || "",
        category: item.category || "",
        description: item.description || "",
        ingredients: Array.isArray(item.ingredients) ? item.ingredients : [],
        allergens: Array.isArray(item.allergens) ? item.allergens : [],
        price: item.price ? item.price.toString() : "",
        wineBeerPairing: item.wine_beer_pairing || "",
        substitutions: item.substitutions || "",
        subRecipes: Array.isArray(item.sub_recipes) ? item.sub_recipes : [],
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
        currentIngredientInput: "",
        currentAllergenInput: "",
        currentWinePairingInput: "",
        isWinePairingDropdownOpen: false,
        showNewAllergenInput: false,
        newAllergenName: "",
        isEditing: true
      }));
      setEditableItems(formattedItems);
    }
  }, [isOpen, menuItems]);

  // Ensure AddRecipeModal state is properly managed
  useEffect(() => {
    console.log("🔍 useEffect triggered - isOpen changed to:", isOpen);
    
    // Only close AddRecipeModal if bulk modal is closed AND we're not in the middle of adding a recipe
    if (!isOpen && !showAddRecipeModal) {
      console.log("🔍 Bulk modal closed, but AddRecipeModal is not open");
    }
  }, [isOpen, showAddRecipeModal]); // Depend on both states

  // Clear validation errors when items are deleted
  useEffect(() => {
    // Clear duplicate existing items when editableItems change
    if (editableItems.length === 0) {
      setDuplicateExistingItems([]);
    }
  }, [editableItems]);

  // Update validation errors when items change (separate effect to avoid infinite loops)
  useEffect(() => {
    // Only update validation errors if we have items to validate
    if (editableItems.length > 0) {
      // Use setTimeout to debounce validation updates and prevent excessive calls
      const timeoutId = setTimeout(() => {
        const errors = getValidationErrors();
        setValidationErrors(errors);
      }, 100); // 100ms debounce
      
      return () => clearTimeout(timeoutId); // Cleanup timeout on unmount or dependency change
    }
  }, [editableItems]); // Only depend on editableItems, not duplicateExistingItems

  // Handle field updates
  const updateItem = (itemId, field, value) => {
    setEditableItems(prev => prev.map(item => 
      item.id === itemId ? { ...item, [field]: value } : item
    ));
  };

  // Helper function to close all dropdowns except the one being opened
  const closeAllDropdownsExcept = (itemId, fieldToKeepOpen) => {
    setEditableItems(prev => prev.map(item => {
      if (item.id === itemId) {
        // For the current item, only close other dropdowns
        const updatedItem = { ...item };
        if (fieldToKeepOpen !== 'currentAllergenInput') {
          updatedItem.currentAllergenInput = updatedItem.currentAllergenInput === " " ? "" : updatedItem.currentAllergenInput;
        }
        if (fieldToKeepOpen !== 'currentIngredientInput') {
          updatedItem.currentIngredientInput = updatedItem.currentIngredientInput === " " ? "" : updatedItem.currentIngredientInput;
        }
        if (fieldToKeepOpen !== 'currentWinePairingInput') {
          updatedItem.currentWinePairingInput = updatedItem.currentWinePairingInput === " " ? "" : updatedItem.currentWinePairingInput;
        }
        if (fieldToKeepOpen !== 'wineBeerPairing') {
          updatedItem.isWinePairingDropdownOpen = false;
        }
        return updatedItem;
      } else {
        // For all other items, close all dropdowns
        return {
          ...item,
          currentAllergenInput: item.currentAllergenInput === " " ? "" : item.currentAllergenInput,
          currentIngredientInput: item.currentIngredientInput === " " ? "" : item.currentIngredientInput,
          currentWinePairingInput: item.currentWinePairingInput === " " ? "" : item.currentWinePairingInput,
          isWinePairingDropdownOpen: false
        };
      }
    }));
  };

  // Toggle edit mode for an item
  const toggleEdit = (itemId) => {
    setEditableItems(prev => prev.map(item => 
      item.id === itemId ? { ...item, isEditing: !item.isEditing } : item
    ));
    setEditingItemId(editingItemId === itemId ? null : itemId);
  };

  // Cancel edit mode for an item
  const cancelEdit = (itemId) => {
    setEditableItems(prev => prev.map(item => 
      item.id === itemId ? { ...item, isEditing: false } : item
    ));
    setEditingItemId(null);
  };

  // Delete an item from the list
  const deleteItem = (itemId) => {
    setEditableItems(prev => prev.filter(item => item.id !== itemId));
    // If we were editing this item, clear the editing state
    if (editingItemId === itemId) {
      setEditingItemId(null);
    }
    // Clear any duplicate existing items that might be related to the deleted item
    setDuplicateExistingItems([]);
  };

  // Add array item (ingredients, allergens, etc.)
  const addArrayItem = (itemId, field, value) => {
    if (!value.trim()) return;
    
    setEditableItems(prev => prev.map(item => 
      item.id === itemId 
        ? { 
            ...item, 
            [field]: [...item[field], value.trim()],
            // Clear the corresponding input field
            ...(field === 'ingredients' && { currentIngredientInput: '' }),
            ...(field === 'allergens' && { currentAllergenInput: '' })
          }
        : item
    ));
  };

  // Remove array item
  const removeArrayItem = (itemId, field, index) => {
    setEditableItems(prev => prev.map(item => 
      item.id === itemId 
        ? { ...item, [field]: item[field].filter((_, i) => i !== index) }
        : item
    ));
  };

  // Save all items to database using bulk API
  const handleSaveAll = async () => {
    if (editableItems.length === 0) {
      showErrorToast("No items to save");
      return;
    }

    // STRICT VALIDATION - Check for any validation errors before proceeding
    if (validationErrors.hasErrors) {
      let errorMessage = "Please fix all validation errors before saving:\n\n";
      
      if (validationErrors.missingRequiredFields.length > 0) {
        errorMessage += `Missing required fields: `;
        validationErrors.missingRequiredFields.forEach(item => {
          errorMessage += `"${item.name}" (${item.missingFields.join(', ')}), `;
        });
        errorMessage = errorMessage.slice(0, -2) + ".\n";
      }
      
      if (validationErrors.invalidCategories.length > 0) {
        errorMessage += `Invalid categories: ${validationErrors.invalidCategories.join(', ')}.\n`;
      }
      
      if (validationErrors.duplicateNames.length > 0) {
        errorMessage += `Duplicate names: ${validationErrors.duplicateNames.join(', ')}.\n`;
      }
      
      if (validationErrors.conflictingExistingItems.length > 0) {
        errorMessage += `Items already exist in menu: ${validationErrors.conflictingExistingItems.join(', ')}.\n`;
      }
      
      showErrorToast(errorMessage);
      return;
    }

    // If we get here, all validation passed - proceed with saving
    const formattedMenuItems = editableItems.map(item => {
      // Find exact category match (no fallbacks, no fuzzy matching)
      const matchedCategory = apiCategories.find(cat => 
        cat.name.toLowerCase() === item.category.toLowerCase()
      );

      // Process ingredients: match existing ones by name and use their IDs, or create new ones
      const processedIngredients = [];
      const newIngredients = [];
      
      item.ingredients.forEach(ingredientName => {
        const normalizedName = ingredientName.toLowerCase();
        const existingIngredientId = ingredientNameToId[normalizedName];
        
        if (existingIngredientId) {
          // Use existing ingredient ID
          processedIngredients.push(existingIngredientId);
        } else {
          // Mark for creation as new ingredient
          newIngredients.push(ingredientName);
          // DO NOT add to processedIngredients since it doesn't have an ID yet
        }
      });
      
      return {
        name: item.name.trim(),
        description: item.description || "",
        price: parseFloat(item.price),
        categoryId: matchedCategory.id, // We know this exists due to validation
        ingredient_ids: processedIngredients, // Only include existing ingredient IDs
        sub_recipes: item.subRecipes || [],
        allergens: item.allergens || [],
        substitutions: item.substitutions || "",
        wine_beer_pairing: item.wineBeerPairing || "",
        dietary_tags: Object.entries(item.dietaryTags).filter(([key, value]) => value).map(([key]) => key)
      };
    });

    setIsSavingAll(true);

    try {
      // Call bulk API
      const result = await bulkMenuAdd({
        restaurantId: activeRestaurantId,
        menuItems: formattedMenuItems
      }).unwrap();

      if (result.ok && result.recipes) {
        showSuccessToast(`Successfully added ${result.recipes.length} menu items`);
        onSuccess();
        onClose();
      } else {
        showErrorToast("Failed to add menu items. Please try again.");
      }
    } catch (error) {
      console.error("Error saving bulk menu items:", error);
      
      // More specific error handling
      if (error.data && error.data.error) {
        if (error.data.error.includes('Category validation failed')) {
          showErrorToast("Category validation failed. Please ensure all items have valid categories selected.");
        } else if (error.data.error.includes('duplicate key value violates unique constraint') || 
                   error.data.error.includes('recipes_restaurant_name_key') ||
                   error.data.error.toLowerCase().includes('duplicate menu item')) {
          
          // Extract duplicate item names from error message if available
          const duplicateMatch = error.data.error.match(/\((.*?)\)/);
          const duplicateItems = duplicateMatch ? duplicateMatch[1] : '';
          
          if (duplicateItems) {
            setDuplicateExistingItems(duplicateItems.split(', ').map(item => item.trim()));
            showErrorToast(`Some items already exist in your menu: ${duplicateItems}. Please rename these items or use the auto-rename feature to add them with unique names.`);
          } else {
            showErrorToast("Some menu items already exist in your restaurant. Please rename duplicate items and try again.");
          }
        } else {
          showErrorToast(`Error: ${error.data.error}`);
        }
      } else {
        showErrorToast("Failed to add menu items. Please check the data and try again.");
      }
    } finally {
      setIsSavingAll(false);
    }
  };

  const handleClose = () => {
    console.log("🔍 handleClose called - closing bulk modal");
    console.log("🔍 Stack trace:", new Error().stack);
    console.log("🔍 Current isOpen state:", isOpen);
    console.log("🔍 Current showAddRecipeModal state:", showAddRecipeModal);
    
    // First close the AddRecipeModal if it's open
    if (showAddRecipeModal) {
      console.log("🔍 Closing AddRecipeModal before closing bulk modal");
      setShowAddRecipeModal(false);
    }
    
    setEditableItems([]);
    setEditingItemId(null);
    setDuplicateExistingItems([]);
    setNewlyAddedRecipes([]); // Clear newly added recipes
    onClose();
  };

  // Auto-fix duplicates by adding numbers
  const autoFixDuplicates = () => {
    const nameCount = {};
    const newItems = [...editableItems];
    
    // First pass: count all names
    newItems.forEach(item => {
      if (item.name && item.name.trim()) {
        const baseName = item.name.trim();
        nameCount[baseName.toLowerCase()] = (nameCount[baseName.toLowerCase()] || 0) + 1;
      }
    });
    
    // Second pass: rename duplicates
    const usedNames = {};
    newItems.forEach(item => {
      if (item.name && item.name.trim()) {
        const baseName = item.name.trim();
        const lowerBaseName = baseName.toLowerCase();
        
        if (nameCount[lowerBaseName] > 1) {
          usedNames[lowerBaseName] = (usedNames[lowerBaseName] || 0) + 1;
          if (usedNames[lowerBaseName] > 1) {
            item.name = `${baseName} (${usedNames[lowerBaseName]})`;
          }
        }
      }
    });
    
    setEditableItems(newItems);
    showSuccessToast("Duplicate names have been automatically renamed with numbers");
  };

  // Comprehensive validation function
  const getValidationErrors = () => {
    // Early return if no items to validate
    if (!editableItems || editableItems.length === 0) {
      return {
        hasErrors: false,
        missingRequiredFields: [],
        invalidCategories: [],
        duplicateNames: [],
        conflictingExistingItems: []
      };
    }
    
    const missingRequiredFields = [];
    const invalidCategories = [];
    const duplicateNames = [];
    const conflictingExistingItems = [];
    const invalidIngredients = [];
    
    // Check for duplicate names within the batch
    const nameCount = {};
    editableItems.forEach(item => {
      if (item.name && item.name.trim()) {
        const normalizedName = item.name.trim().toLowerCase();
        nameCount[normalizedName] = (nameCount[normalizedName] || 0) + 1;
      }
    });
    
    editableItems.forEach(item => {
      // Check for missing required fields
      const itemErrors = [];
      
      if (!item.name || !item.name.trim()) {
        itemErrors.push("name");
      }
      
      if (!item.description || !item.description.trim()) {
        itemErrors.push("description");
      }
      
      if (!item.price || item.price.trim() === "" || isNaN(Number(item.price)) || Number(item.price) <= 0) {
        itemErrors.push("price");
      }
      
      if (!item.category || !item.category.trim()) {
        itemErrors.push("category");
      }
      
      
      // Ingredients are now optional - no validation needed
      
      // Check for at least one allergen (including current input field)
      const hasAllergens = (item.allergens && item.allergens.length > 0) || 
                          (item.currentAllergenInput && item.currentAllergenInput.trim());
      if (!hasAllergens) {
        itemErrors.push("allergens");
      }
      
      // Wine/beer pairing and ingredients are optional - no validation needed
      
      if (itemErrors.length > 0) {
        missingRequiredFields.push({
          name: item.name || 'Unnamed item',
          missingFields: itemErrors
        });
      }
      
      // Check for invalid categories (must exactly match available categories)
      if (item.category && item.category.trim()) {
        const categoryExists = apiCategories.find(cat => 
          cat.name.toLowerCase() === item.category.toLowerCase()
        );
        
        if (!categoryExists) {
          invalidCategories.push(item.name || 'Unnamed item');
        }
      }
      
      // Check for duplicate names
      if (item.name && item.name.trim()) {
        const normalizedName = item.name.trim().toLowerCase();
        if (nameCount[normalizedName] > 1) {
          duplicateNames.push(item.name);
        }
      }
      
      // Check for conflicts with existing menu items
      if (item.name && item.name.trim()) {
        const conflictsWithExisting = duplicateExistingItems.some(existingName => 
          existingName.toLowerCase() === item.name.trim().toLowerCase()
        );
        
        if (conflictsWithExisting) {
          conflictingExistingItems.push(item.name);
        }
      }
      
      // Check for invalid ingredients (ingredients that don't exist in database and aren't in current input)
      if (item.ingredients && item.ingredients.length > 0) {
        const invalidIngredientNames = [];
        item.ingredients.forEach(ingredientName => {
          const normalizedName = ingredientName.toLowerCase();
          const ingredientExists = existingIngredients.some(ing => 
            ing.name.toLowerCase() === normalizedName
          );
          
          if (!ingredientExists) {
            invalidIngredientNames.push(ingredientName);
          }
        });
        
        if (invalidIngredientNames.length > 0) {
          invalidIngredients.push({
            itemName: item.name || 'Unnamed item',
            invalidIngredientNames: invalidIngredientNames
          });
        }
      }
    });
    
    return {
      hasErrors: missingRequiredFields.length > 0 || 
                 invalidCategories.length > 0 || 
                 duplicateNames.length > 0 || 
                 conflictingExistingItems.length > 0 ||
                 invalidIngredients.length > 0,
      missingRequiredFields,
      invalidCategories,
      duplicateNames: [...new Set(duplicateNames)],
      conflictingExistingItems,
      invalidIngredients
    };
  };

  // Auto-rename items that conflict with existing menu items
  const autoRenameExistingConflicts = () => {
    const newItems = [...editableItems];
    let renamedCount = 0;
    
    newItems.forEach(item => {
      if (item.name && item.name.trim()) {
        const itemNameLower = item.name.trim().toLowerCase();
        
        // Check if this item name conflicts with existing items
        const conflictsWithExisting = duplicateExistingItems.some(existingName => 
          existingName.toLowerCase() === itemNameLower
        );
        
        if (conflictsWithExisting) {
          // Add timestamp or "New" suffix to make it unique
          const timestamp = new Date().getTime().toString().slice(-4);
          item.name = `${item.name.trim()} (New ${timestamp})`;
          renamedCount++;
        }
      }
    });
    
    if (renamedCount > 0) {
      setEditableItems(newItems);
      setDuplicateExistingItems([]); // Clear the conflict list
      showSuccessToast(`${renamedCount} items renamed to avoid conflicts with existing menu items`);
    }
  };

  return (
    <>
      {/* Add Recipe Modal - Render at root level so it's independent of bulk modal */}
      {showAddRecipeModal && (
        <>
          {console.log("🔍 Rendering AddRecipeModal, showAddRecipeModal:", showAddRecipeModal, "isOpen:", isOpen)}
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 z-[9998]"
            onClick={(e) => {
              console.log("🔍 AddRecipeModal overlay clicked");
              console.log("🔍 Event target:", e.target);
              console.log("🔍 Event currentTarget:", e.currentTarget);
              handleCloseAddRecipeModal();
            }}
          />

          {/* Modal */}
          <div 
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '2rem 1rem'
            }}
          >
            <div 
              className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] min-h-[400px] overflow-y-auto my-8"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-200">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">
                    Add Recipe
                  </h2>
                  <p className="text-sm text-gray-500 mt-1">
                    Create a new recipe
                  </p>
                </div>
                <button
                  onClick={handleCloseAddRecipeModal}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <FiX className="w-6 h-6" />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleAddRecipeSubmit} className="p-6 space-y-6">
                {/* Recipe Name */} 
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Recipe Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 ${
                      formData.name?.trim() ? 'border-gray-300' : 'border-red-300 focus:border-red-500'
                    }`}
                    placeholder="Enter recipe name"
                    required
                  />
                  {!formData.name?.trim() && (
                    <p className="text-red-500 text-xs mt-1">Recipe name is required</p>
                  )}
                </div>

                {/* Ingredients */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Ingredients <span className="text-red-500">*</span>
                  </label>
                  <div className="flex flex-col md:flex-row items-start md:items-center gap-2">
                    <div className={`flex-1 flex flex-wrap gap-2 min-h-[40px] px-3 py-2 border rounded-lg w-full bg-gray-50 ${
                      ingredientsList.length === 0 ? 'border-red-300' : 'border-gray-300'
                    }`}>
                      {ingredientsList.map((item, index) => (
                        <span
                          key={`${item}-${index}`}
                          className="inline-flex items-center gap-1 bg-gray-200 text-gray-700 px-2 py-1 rounded text-sm"
                        >
                          {item}
                          <button
                            onClick={() => handleRemoveIngredient(item)}
                            className="text-gray-500 hover:text-gray-700"
                            type="button"
                          >
                            <FiX className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="relative w-full md:w-auto">
                      <input
                        type="text"
                        placeholder="Search ingredients..."
                        value={ingredientSearch}
                        onChange={(e) => setIngredientSearch(e.target.value)}
                        onFocus={() => {
                          setAllergenSearch("");
                          setIngredientSearch(ingredientSearch || " ");
                        }}
                        className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10 bg-gray-50"
                      />
                      {ingredientSearch && (
                        <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto">
                          {filteredAvailableIngredients.length > 0 ? (
                            filteredAvailableIngredients.map((ingredient) => (
                              <button
                                key={ingredient}
                                onClick={() => {
                                  handleAddIngredient(ingredient);
                                  setIngredientSearch("");
                                }}
                                className="w-full px-3 py-2 text-left hover:bg-gray-100 text-sm"
                                type="button"
                              >
                                {ingredient}
                              </button>
                            ))
                          ) : (
                            <div className="px-3 py-2 text-gray-500 text-sm">
                              No ingredients found
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {showNewIngredientInput ? (
                      <div className="flex items-center gap-2 w-full md:w-auto">
                        <input
                          type="text"
                          placeholder="New ingredient name"
                          value={newIngredientName}
                          onChange={(e) => setNewIngredientName(e.target.value)}
                          className="flex-1 md:flex-none px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50"
                          autoFocus
                          onKeyPress={(e) => {
                            if (e.key === "Enter") {
                              handleAddNewIngredient();
                            }
                          }}
                        />
                        <button
                          onClick={handleAddNewIngredient}
                          className="text-green-600 hover:text-green-800 text-sm"
                          type="button"
                        >
                          ✓
                        </button>
                        <button
                          onClick={() => {
                            setShowNewIngredientInput(false);
                            setNewIngredientName("");
                          }}
                          className="text-red-600 hover:text-red-800 text-sm"
                          type="button"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setShowNewIngredientInput(true)}
                        className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white p-2 rounded-full hover:bg-blue-700 transition-colors w-full md:w-auto flex justify-center"
                        type="button"
                      >
                        <FiPlus className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {ingredientsList.length === 0 && (
                    <p className="text-red-500 text-xs mt-1">At least one ingredient is required</p>
                  )}
                </div>

                {/* Allergens */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Allergens <span className="text-red-500">*</span>
                  </label>
                  <div className="flex flex-col md:flex-row items-start md:items-center gap-2">
                    <div className={`flex-1 flex flex-wrap gap-2 min-h-[40px] px-3 py-2 border rounded-lg w-full bg-gray-50 ${
                      allergensList.length === 0 ? 'border-red-300' : 'border-gray-300'
                    }`}>
                      {allergensList.map((item, index) => (
                        <span
                          key={`${item}-${index}`}
                          className="inline-flex items-center gap-1 bg-gray-200 text-gray-700 px-2 py-1 rounded text-sm"
                        >
                          {item}
                          <button
                            onClick={() => handleRemoveAllergen(item)}
                            className="text-gray-500 hover:text-gray-700"
                            type="button"
                          >
                            <FiX className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="relative w-full md:w-auto">
                      <div className="flex">
                        <input
                          type="text"
                          placeholder="Search allergens..."
                          value={allergenSearch}
                          onChange={(e) => setAllergenSearch(e.target.value)}
                          onFocus={() => {
                            setIngredientSearch("");
                            setAllergenSearch(allergenSearch || " ");
                          }}
                          className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10 bg-gray-50"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setIngredientSearch("");
                            setAllergenSearch(allergenSearch ? "" : " ");
                          }}
                          className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                          <HiChevronDown className="w-4 h-4" />
                        </button>
                      </div>
                      {(allergenSearch || allergenSearch === " ") && (
                        <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto">
                          {filteredAvailableAllergens.length > 0 ? (
                            filteredAvailableAllergens.map((allergen) => (
                              <button
                                key={allergen}
                                onClick={() => {
                                  handleAddAllergen(allergen);
                                  setAllergenSearch("");
                                }}
                                className="w-full px-3 py-2 text-left hover:bg-gray-100 text-sm"
                                type="button"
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
                          className="flex-1 md:flex-none px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50"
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
                          type="button"
                        >
                          ✓
                        </button>
                        <button
                          onClick={() => {
                            setShowNewAllergenInput(false);
                            setNewAllergenName("");
                          }}
                          className="text-red-600 hover:text-red-800 text-sm"
                          type="button"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setShowNewAllergenInput(true)}
                        className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white p-2 rounded-full hover:bg-blue-700 transition-colors w-full md:w-auto flex justify-center"
                        type="button"
                      >
                        <FiPlus className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {allergensList.length === 0 && (
                    <p className="text-red-500 text-xs mt-1">At least one allergen is required</p>
                  )}
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 ${
                      formData.description?.trim() ? 'border-gray-300' : 'border-red-300 focus:border-red-500'
                    }`}
                    placeholder="This is note written there..."
                    rows={3}
                    required
                  />
                  {!formData.description?.trim() && (
                    <p className="text-red-500 text-xs mt-1">Description is required</p>
                  )}
                </div>

                {/* Submit Button */}
                <div className="flex items-center justify-end gap-3 pt-6 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={handleCloseAddRecipeModal}
                    className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isAddingRecipe || !formData.name?.trim() || !formData.description?.trim() || ingredientsList.length === 0 || allergensList.length === 0}
                    className="px-4 py-2 bg-[#1F74F2] text-white rounded-lg hover:bg-[#1F74F2]/60 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isAddingRecipe ? "Adding..." : "Add Recipe"}
                  </button>
                </div>
              </form>
            </div>
          </div>

        </>
      )}

      {/* Bulk Menu Modal */}
      {isOpen && (
        <>
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 z-[70]"
            onClick={(e) => {
              console.log("🔍 BulkMenuReviewModal overlay clicked");
              console.log("🔍 Event target:", e.target);
              console.log("🔍 Event currentTarget:", e.currentTarget);
              handleClose();
            }}
          />
      
      {/* Modal */}
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
        <div 
          className="bg-[#f2f3f3] rounded-lg shadow-xl w-full max-w-7xl max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-4 sm:p-6 border-b border-gray-200">
            {/* Top row - Title and Close button */}
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1 min-w-0">
                <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-1 sm:mb-2">
                  Verify Bulk Upload ({editableItems.length} items)
                </h2>
                <p className="text-sm text-gray-600">
                  Review and edit the extracted menu items before adding them to your menu
                </p>
              </div>
              <button
                onClick={handleClose}
                className="text-gray-400 hover:text-gray-600 ml-4 flex-shrink-0"
              >
                <FiX className="w-6 h-6" />
              </button>
            </div>
            
            {/* Validation Summary - Only show when there are items to validate */}
            {editableItems.length > 0 && validationErrors.hasErrors && (
              <div className="mb-4 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                <p className="text-orange-800 text-sm font-medium">
                  ⚠️ Action Required:
                </p>
                <div className="mt-2 space-y-1">
                  {validationErrors.missingRequiredFields.filter(item => 
                    item.missingFields.includes('name')
                  ).length > 0 && (
                    <p className="text-red-700 text-xs font-medium">
                      {validationErrors.missingRequiredFields.filter(item => 
                        item.missingFields.includes('name')
                      ).length} item(s) missing names (required)
                    </p>
                  )}
                  {validationErrors.missingRequiredFields.filter(item => 
                    item.missingFields.includes('description')
                  ).length > 0 && (
                    <p className="text-red-700 text-xs font-medium">
                      {validationErrors.missingRequiredFields.filter(item => 
                        item.missingFields.includes('description')
                      ).length} item(s) missing descriptions (required)
                    </p>
                  )}
                  {validationErrors.missingRequiredFields.filter(item => 
                    item.missingFields.includes('price')
                  ).length > 0 && (
                    <p className="text-red-700 text-xs font-medium">
                      {validationErrors.missingRequiredFields.filter(item => 
                        item.missingFields.includes('price')
                      ).length} item(s) missing valid prices (required)
                    </p>
                  )}
                  {validationErrors.missingRequiredFields.filter(item => 
                    item.missingFields.includes('category')
                  ).length > 0 && (
                    <p className="text-red-700 text-xs font-medium">
                      {validationErrors.missingRequiredFields.filter(item => 
                        item.missingFields.includes('category')
                      ).length} item(s) need categories assigned (required)
                    </p>
                  )}
                  {validationErrors.missingRequiredFields.filter(item => 
                    item.missingFields.includes('allergens')
                  ).length > 0 && (
                    <p className="text-red-700 text-xs font-medium">
                      {validationErrors.missingRequiredFields.filter(item => 
                        item.missingFields.includes('allergens')
                      ).length} item(s) need at least one allergen (required)
                    </p>
                  )}
                  {validationErrors.invalidCategories.length > 0 && (
                    <p className="text-orange-700 text-xs">
                      {validationErrors.invalidCategories.length} item(s) have invalid categories - must match exactly
                    </p>
                  )}
                  {validationErrors.duplicateNames.length > 0 && (
                    <div>
                      <p className="text-orange-700 text-xs">
                        {validationErrors.duplicateNames.length} duplicate name(s) found - each item must have a unique name
                      </p>
                      <button
                        onClick={autoFixDuplicates}
                        className="mt-2 px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition-colors"
                      >
                        Auto-fix duplicates
                      </button>
                    </div>
                  )}
                  {validationErrors.conflictingExistingItems.length > 0 && (
                    <div>
                      <p className="text-purple-700 text-xs font-medium">
                        {validationErrors.conflictingExistingItems.length} item(s) already exist in your menu database
                      </p>
                    </div>
                  )}
                  {validationErrors.invalidIngredients.length > 0 && (
                    <p className="text-red-700 text-xs">
                      {validationErrors.invalidIngredients.length} item(s) have invalid ingredients - replace with existing ones
                    </p>
                  )}
                </div>
              </div>
            )}
            
            {/* Bottom row - Save button */}
            {editableItems.length > 0 && (
              <div className="flex justify-end">
                <button
                  onClick={handleSaveAll}
                  disabled={isSavingAll || isBulkAdding || editableItems.length === 0 || validationErrors.hasErrors}
                  className={`px-4 sm:px-6 py-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm sm:text-base ${
                    validationErrors.hasErrors 
                      ? 'bg-gray-400 text-white' 
                      : 'bg-[#1F74F2] text-white hover:bg-blue-700 cursor-pointer'
                  }`}
                  title={validationErrors.hasErrors ? "Please fix all validation errors before saving" : "Save all items"}
                >
                  {(isSavingAll || isBulkAdding) ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span className="hidden sm:inline">Saving...</span>
                      <span className="sm:hidden">Saving</span>
                    </>
                  ) : (
                    <>
                      <FiSave className="w-4 h-4" />
                      <span className="hidden sm:inline">
                        {validationErrors.hasErrors ? "Fix Errors to Save" : `Save All (${editableItems.length})`}
                      </span>
                      <span className="sm:hidden">
                        {validationErrors.hasErrors ? "Fix Errors" : `Save (${editableItems.length})`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
          
          {/* Content */}
          <div className="p-6">
            {editableItems.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500 text-lg">No menu items to review</p>
              </div>
            ) : (
              <>
                <div className="space-y-6">
                  {editableItems.map((item) => (
                  <div key={item.id} className="bg-white rounded-lg border border-gray-200 p-6">
                    {/* Item Header */}
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {item.name || "Unnamed Item"}
                      </h3>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => deleteItem(item.id)}
                          className="text-red-600 hover:text-red-800 p-2 rounded"
                          title="Delete item"
                        >
                          <FiTrash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>

                    {/* Item Fields */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Name */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Name <span className="text-red-500">*</span>
                        </label>
                        {true ? (
                          <div className="relative">
                            {(() => {
                              // Check if this name is a duplicate within batch
                              const isDuplicate = editableItems.filter(otherItem => 
                                otherItem.name && item.name && 
                                otherItem.name.trim().toLowerCase() === item.name.trim().toLowerCase()
                              ).length > 1;
                              
                              // Check if name is missing
                              const isMissing = !item.name || !item.name.trim();
                              
                              // Check if conflicts with existing database items
                              const conflictsWithExisting = item.name && item.name.trim() && 
                                duplicateExistingItems.some(existingName => 
                                  existingName.toLowerCase() === item.name.trim().toLowerCase()
                                );
                              
                              return (
                                <>
                                  <input
                                    type="text"
                                    value={item.name}
                                    onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                                    className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                                      isMissing || isDuplicate || conflictsWithExisting ? 'border-red-300 bg-red-50' : 'border-gray-300'
                                    }`}
                                    placeholder="Enter item name (required)"
                                  />
                                  {isMissing && (
                                    <p className="text-red-500 text-xs mt-1 font-medium">
                                      🚫 Name is required
                                    </p>
                                  )}
                                  {!isMissing && conflictsWithExisting && (
                                    <p className="text-orange-500 text-xs mt-1 font-medium">
                                      🔄 Already exists in your menu - please rename
                                    </p>
                                  )}
                                  {!isMissing && !conflictsWithExisting && isDuplicate && (
                                    <p className="text-red-500 text-xs">
                                      ⚠️ Duplicate name - please use a unique name
                                    </p>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        ) : (
                          <div>
                            {(() => {
                              // Check if this name is a duplicate in view mode
                              const isDuplicate = editableItems.filter(otherItem => 
                                otherItem.name && item.name && 
                                otherItem.name.trim().toLowerCase() === item.name.trim().toLowerCase()
                              ).length > 1;
                              
                              // Check if name is missing
                              const isMissing = !item.name || !item.name.trim();
                              
                              // Check if conflicts with existing database items
                              const conflictsWithExisting = item.name && item.name.trim() && 
                                duplicateExistingItems.some(existingName => 
                                  existingName.toLowerCase() === item.name.trim().toLowerCase()
                                );
                              
                              return (
                                <>
                                  <p className={`py-2 ${
                                    isMissing || isDuplicate || conflictsWithExisting ? 'text-red-600' : 'text-gray-900'
                                  }`}>
                                    {item.name || "No name"}
                                  </p>
                                  {isMissing && (
                                    <p className="text-red-500 text-xs font-medium">
                                      🚫 Name is required
                                    </p>
                                  )}
                                  {!isMissing && conflictsWithExisting && (
                                    <p className="text-purple-600 text-xs font-medium">
                                      🔄 Already exists in your menu
                                    </p>
                                  )}
                                  {!isMissing && !conflictsWithExisting && isDuplicate && (
                                    <p className="text-red-500 text-xs">
                                      ⚠️ Duplicate name detected
                                    </p>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </div>

                      {/* Category */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Category <span className="text-red-500">*</span>
                        </label>
                        {true ? (
                          <div className="flex gap-2 items-start">
                            <div className="relative flex-1">
                              <select
                                value={item.category}
                                onChange={(e) => updateItem(item.id, 'category', e.target.value)}
                                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                                  !item.category || !apiCategories.find(cat => 
                                    cat.name.toLowerCase() === item.category.toLowerCase()
                                  ) ? 'border-red-300 bg-red-50' : 'border-gray-300'
                                }`}
                              >
                                <option value="">Select category (required)</option>
                                {apiCategories.map((cat) => (
                                  <option key={cat.id} value={cat.name}>{cat.name}</option>
                                ))}
                              </select>
                              {!item.category && (
                                <p className="text-red-500 text-xs mt-1 font-medium">🚫 Category is required</p>
                              )}
                              {item.category && !apiCategories.find(cat => 
                                cat.name.toLowerCase() === item.category.toLowerCase()
                              ) && (
                                <p className="text-orange-500 text-xs mt-1">
                                  Category "{item.category}" not found. Please select from available options.
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowAddCategoryModal(true)}
                              className="px-3 py-2 bg-[#1F74F2] text-white rounded-lg hover:bg-[#1F74F2]/60 transition-colors flex items-center gap-1 text-sm whitespace-nowrap flex-shrink-0"
                            >
                              <FiPlus className="w-4 h-4" />
                              Add
                            </button>
                          </div>
                        ) : (
                          <div>
                            <p className={`py-2 ${
                              !item.category || !apiCategories.find(cat => 
                                cat.name.toLowerCase() === item.category.toLowerCase()
                              ) ? 'text-red-600' : 'text-gray-900'
                            }`}>
                              {item.category || "No category"}
                            </p>
                            {!item.category && (
                              <p className="text-red-500 text-xs font-medium">
                                🚫 Category is required
                              </p>
                            )}
                            {item.category && !apiCategories.find(cat => 
                              cat.name.toLowerCase() === item.category.toLowerCase()
                            ) && (
                              <p className="text-orange-500 text-xs">
                                ⚠️ Category not found in database
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Price */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Price <span className="text-red-500">*</span>
                        </label>
                        {true ? (
                          <div className="relative">
                            {(() => {
                              const isMissingPrice = !item.price || item.price.trim() === "" || 
                                                   isNaN(Number(item.price)) || Number(item.price) <= 0;
                              
                              return (
                                <>
                                  <input
                                    type="text"
                                    value={item.price}
                                    onChange={(e) => {
                                      const value = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
                                      updateItem(item.id, 'price', value);
                                    }}
                                    className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                                      isMissingPrice ? 'border-red-300 bg-red-50' : 'border-gray-300'
                                    }`}
                                    placeholder="0.00 (required)"
                                  />
                                  {isMissingPrice && (
                                    <p className="text-red-500 text-xs mt-1 font-medium">
                                      🚫 Valid price greater than 0 is required
                                    </p>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        ) : (
                          <div>
                            {(() => {
                              const isMissingPrice = !item.price || item.price.trim() === "" || 
                                                   isNaN(Number(item.price)) || Number(item.price) <= 0;
                              
                              return (
                                <>
                                  <p className={`py-2 ${isMissingPrice ? 'text-red-600' : 'text-gray-900'}`}>
                                    ${item.price || "0.00"}
                                  </p>
                                  {isMissingPrice && (
                                    <p className="text-red-500 text-xs font-medium">
                                      🚫 Valid price is required
                                    </p>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </div>

                      {/* Wine/Beer Pairing */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Wine/Beer Pairing
                        </label>
                        {true ? (
                          <div className="relative dropdown-container">
                            <div className="flex">
                              <input
                                type="text"
                                placeholder="Search beverages..."
                                value={item.currentWinePairingInput || ""}
                                onChange={(e) => updateItem(item.id, 'currentWinePairingInput', e.target.value)}
                                onFocus={() => {
                                  closeAllDropdownsExcept(item.id, 'currentWinePairingInput');
                                  if (!item.currentWinePairingInput) {
                                    updateItem(item.id, 'currentWinePairingInput', " ");
                                  }
                                }}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  closeAllDropdownsExcept(item.id, 'currentWinePairingInput');
                                  const currentValue = item.currentWinePairingInput;
                                  updateItem(item.id, 'currentWinePairingInput', currentValue ? "" : " ");
                                }}
                                className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                              >
                                <HiChevronDown className="w-4 h-4" />
                              </button>
                            </div>
                            {(item.currentWinePairingInput || item.currentWinePairingInput === " ") && (
                              <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto" data-dropdown>
                                {availablePairings
                                  .filter(pairing => {
                                    const searchTerm = (item.currentWinePairingInput || "").trim();
                                    return (searchTerm === "" || pairing.toLowerCase().includes(searchTerm.toLowerCase())) &&
                                           pairing !== item.wineBeerPairing;
                                  })
                                  .map((pairing) => (
                                    <button
                                      key={pairing}
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        updateItem(item.id, 'wineBeerPairing', pairing);
                                        updateItem(item.id, 'currentWinePairingInput', "");
                                      }}
                                      className="w-full px-3 py-2 text-left hover:bg-gray-100 text-sm"
                                      type="button"
                                    >
                                      {pairing}
                                    </button>
                                  ))}
                                {availablePairings.filter(pairing => {
                                  const searchTerm = (item.currentWinePairingInput || "").trim();
                                  return (searchTerm === "" || pairing.toLowerCase().includes(searchTerm.toLowerCase())) &&
                                         pairing !== item.wineBeerPairing;
                                }).length === 0 && (
                                  <div className="px-3 py-2 text-gray-500 text-sm">
                                    No beverages found
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="text-gray-900 py-2">{item.wineBeerPairing || "No pairing"}</p>
                        )}
                      </div>

                      {/* Allergens */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Allergens</label>
                        <div className="flex flex-col md:flex-row items-start md:items-center gap-2">
                          <div className="flex-1 flex flex-wrap gap-2 min-h-[40px] px-3 py-2 border border-gray-300 rounded-lg w-full">
                            {item.allergens.map((allergen, index) => (
                              <span
                                key={index}
                                className="inline-flex items-center gap-1 bg-purple-100 text-purple-700 px-2 py-1 rounded text-sm"
                              >
                                {allergen}
                                <button
                                  onClick={() => removeArrayItem(item.id, 'allergens', index)}
                                  className="text-purple-500 hover:text-purple-700"
                                >
                                  <FiX className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                          <div className="relative w-full md:w-auto dropdown-container">
                            <div className="flex">
                              <input
                                type="text"
                                placeholder="Search allergens..."
                                value={item.currentAllergenInput || ""}
                                onChange={(e) => updateItem(item.id, 'currentAllergenInput', e.target.value)}
                                onFocus={() => {
                                  closeAllDropdownsExcept(item.id, 'currentAllergenInput');
                                  if (!item.currentAllergenInput) {
                                    updateItem(item.id, 'currentAllergenInput', " ");
                                  }
                                }}
                                className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  closeAllDropdownsExcept(item.id, 'currentAllergenInput');
                                  const currentValue = item.currentAllergenInput;
                                  updateItem(item.id, 'currentAllergenInput', currentValue ? "" : " ");
                                }}
                                className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                              >
                                <HiChevronDown className="w-4 h-4" />
                              </button>
                            </div>
                            {(item.currentAllergenInput || item.currentAllergenInput === " ") && (
                              <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto" data-dropdown>
                                {availableAllergens
                                  .filter(allergen => {
                                    const searchTerm = (item.currentAllergenInput || "").trim();
                                    return (searchTerm === "" || allergen.toLowerCase().includes(searchTerm.toLowerCase())) &&
                                           !item.allergens.includes(allergen);
                                  })
                                  .map((allergen) => (
                                    <button
                                      key={allergen}
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        addArrayItem(item.id, 'allergens', allergen);
                                        updateItem(item.id, 'currentAllergenInput', "");
                                      }}
                                      className="w-full px-3 py-2 text-left hover:bg-gray-100 text-sm"
                                      type="button"
                                    >
                                      {allergen}
                                    </button>
                                  ))}
                              </div>
                            )}
                          </div>
                          {item.showNewAllergenInput ? (
                            <div className="flex items-center gap-2 w-full md:w-auto">
                              <input
                                type="text"
                                placeholder="New allergen name"
                                value={item.newAllergenName || ""}
                                onChange={(e) => updateItem(item.id, 'newAllergenName', e.target.value)}
                                className="flex-1 md:flex-none px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                autoFocus
                                onKeyPress={(e) => {
                                  if (e.key === "Enter") {
                                    const newAllergenName = item.newAllergenName?.trim();
                                    if (newAllergenName && !availableAllergens.includes(newAllergenName)) {
                                      addArrayItem(item.id, 'allergens', newAllergenName);
                                      updateItem(item.id, 'newAllergenName', "");
                                      updateItem(item.id, 'showNewAllergenInput', false);
                                      showSuccessToast("New allergen added successfully!");
                                    }
                                  }
                                }}
                              />
                              <button
                                onClick={() => {
                                  const newAllergenName = item.newAllergenName?.trim();
                                  if (newAllergenName && !availableAllergens.includes(newAllergenName)) {
                                    addArrayItem(item.id, 'allergens', newAllergenName);
                                    updateItem(item.id, 'newAllergenName', "");
                                    updateItem(item.id, 'showNewAllergenInput', false);
                                    showSuccessToast("New allergen added successfully!");
                                  }
                                }}
                                className="text-green-600 hover:text-green-800 text-sm"
                                type="button"
                              >
                                ✓
                              </button>
                              <button
                                onClick={() => {
                                  updateItem(item.id, 'showNewAllergenInput', false);
                                  updateItem(item.id, 'newAllergenName', "");
                                }}
                                className="text-red-600 hover:text-red-800 text-sm"
                                type="button"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => updateItem(item.id, 'showNewAllergenInput', true)}
                              className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white p-2 rounded-full hover:bg-blue-700 transition-colors w-full md:w-auto flex justify-center"
                              type="button"
                            >
                              <FiPlus className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Dietary Tags */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Dietary Tags
                        </label>
                        {true ? (
                          <div className="grid grid-cols-2 gap-2">
                            {[
                              { key: 'Vegan', label: 'Vegan' },
                              { key: 'Vegetarian', label: 'Vegetarian' },
                              { key: 'GlutenFree', label: 'Gluten-Free' },
                              { key: 'Halal', label: 'Halal' },
                              { key: 'Kosher', label: 'Kosher' },
                              { key: 'DairyFree', label: 'Dairy-Free' },
                              { key: 'NutFree', label: 'Nut-Free' },
                              { key: 'LowCarb', label: 'Low-Carb' }
                            ].map((tag) => (
                              <label key={tag.key} className="flex items-center">
                                <input
                                  type="checkbox"
                                  checked={item.dietaryTags?.[tag.key] || false}
                                  onChange={(e) => {
                                    updateItem(item.id, 'dietaryTags', {
                                      ...item.dietaryTags,
                                      [tag.key]: e.target.checked
                                    });
                                  }}
                                  className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 focus:ring-2"
                                />
                                <span className="ml-2 text-sm text-gray-700">{tag.label}</span>
                              </label>
                            ))}
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {Object.entries(item.dietaryTags || {}).map(([tag, checked]) => (
                              checked && (
                                <span key={tag} className="bg-blue-100 text-blue-800 text-xs font-medium px-2 py-1 rounded-full">
                                  {tag}
                                </span>
                              )
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Description */}
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Description <span className="text-red-500">*</span>
                      </label>
                      {item.isEditing ? (
                        <textarea
                          value={(() => {
                            // Combine description with ingredients if ingredients exist
                            if (item.ingredients && item.ingredients.length > 0) {
                              const ingredientsText = item.ingredients.join(', ');
                              return item.description ? `${item.description}\n\n${ingredientsText}` : ingredientsText;
                            }
                            return item.description;
                          })()}
                          onChange={(e) => {
                            // Extract description part (before ingredients if they exist)
                            const value = e.target.value;
                            if (item.ingredients && item.ingredients.length > 0) {
                              const ingredientsText = item.ingredients.join(', ');
                              const descriptionOnly = value.replace(`\n\n${ingredientsText}`, '').replace(ingredientsText, '');
                              updateItem(item.id, 'description', descriptionOnly.trim());
                            } else {
                              updateItem(item.id, 'description', value);
                            }
                          }}
                          rows={3}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Enter description..."
                        />
                      ) : (
                        <div>
                          <p className="text-gray-900 py-2">
                            {(() => {
                              // Combine description with ingredients if ingredients exist
                              if (item.ingredients && item.ingredients.length > 0) {
                                const ingredientsText = item.ingredients.join(', ');
                                return item.description ? `${item.description}\n\n${ingredientsText}` : ingredientsText;
                              }
                              return item.description || "No description";
                            })()}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Ingredients */}
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                      Sub recipe                      </label>
                      
                      {/* Info about ingredient requirements */}
                      {/* <div className="mb-2 p-2 bg-blue-50 border border-blue-200 rounded text-xs text-blue-800">
                        Select from existing recipes only
                      </div> */}
                      
                      <div className="flex flex-wrap gap-2 min-h-[40px] px-3 py-2 border border-gray-300 rounded-lg">
                        {item.ingredients.map((ingredient, index) => {
                          const isExisting = isExistingIngredient(ingredient);
                          const ingredientId = getIngredientId(ingredient);
                          const isRecipe = existingIngredients.find(ing => 
                            ing.name.toLowerCase() === ingredient.toLowerCase() && ing.type === 'recipe'
                          );
                          const isInvalid = !isExisting && !isRecipe;
                          
                          return (
                            <span
                              key={index}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-sm ${
                                isRecipe
                                  ? 'bg-blue-100 text-blue-700 border border-blue-200'
                                  : isExisting 
                                    ? 'bg-green-100 text-green-700 border border-green-200' 
                                    : 'bg-red-100 text-red-700 border border-red-200'
                              }`}
                              title={
                                isRecipe 
                                  ? `Recipe: ${ingredient}` 
                                  : isExisting 
                                    ? `Existing ingredient (ID: ${ingredientId})` 
                                    : `Invalid ingredient: ${ingredient} - Please select from existing ingredients only`
                              }
                            >
                              {ingredient}
                              {isRecipe && (
                                <span className="text-xs text-blue-600">🍳</span>
                              )}
                              {!isRecipe && isExisting && (
                                <span className="text-xs text-green-600">✓</span>
                              )}
                              {!isRecipe && !isExisting && (
                                <span className="text-xs text-red-600"></span>
                              )}
                              {true && (
                                <button
                                  onClick={() => removeArrayItem(item.id, 'ingredients', index)}
                                  className="text-gray-500 hover:text-gray-700"
                                >
                                  <FiX className="w-3 h-3" />
                                </button>
                              )}
                            </span>
                          );
                        })}
                        {true && (
                          <div className="flex gap-2">
                            <div className="relative flex-1">
                              <input
                                type="text"
                                placeholder="Search Recipe..."
                                value={item.currentIngredientInput || ""}
                                onChange={(e) => updateItem(item.id, 'currentIngredientInput', e.target.value)}
                                onFocus={() => {
                                  closeAllDropdownsExcept(item.id, 'currentIngredientInput');
                                  if (!item.currentIngredientInput) {
                                    updateItem(item.id, 'currentIngredientInput', " ");
                                  }
                                }}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10 text-sm"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  closeAllDropdownsExcept(item.id, 'currentIngredientInput');
                                  const currentValue = item.currentIngredientInput;
                                  updateItem(item.id, 'currentIngredientInput', currentValue ? "" : " ");
                                }}
                                className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                              >
                                <HiChevronDown className="w-4 h-4" />
                              </button>
                              {(item.currentIngredientInput || item.currentIngredientInput === " ") && (
                                <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto">
                                  {existingIngredients
                                    .filter(ing => {
                                      const searchTerm = (item.currentIngredientInput || "").trim();
                                      return (searchTerm === "" || ing.name.toLowerCase().includes(searchTerm.toLowerCase())) &&
                                             !item.ingredients.some(existing => 
                                               existing.toLowerCase() === ing.name.toLowerCase()
                                             );
                                    })
                                    .map(ingredient => (
                                      <button
                                        key={ingredient.id}
                                        onClick={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          addArrayItem(item.id, 'ingredients', ingredient.name);
                                          updateItem(item.id, 'currentIngredientInput', "");
                                        }}
                                        className="w-full px-3 py-2 text-left hover:bg-gray-100 text-sm"
                                        type="button"
                                      >
                                        {ingredient.name} {ingredient.type === 'recipe' ? '(Recipe)' : ''}
                                      </button>
                                    ))}
                                  {existingIngredients.filter(ing => {
                                    const searchTerm = (item.currentIngredientInput || "").trim();
                                    return (searchTerm === "" || ing.name.toLowerCase().includes(searchTerm.toLowerCase())) &&
                                           !item.ingredients.some(existing => 
                                             existing.toLowerCase() === ing.name.toLowerCase()
                                           );
                                  }).length === 0 && (
                                    <div className="px-3 py-2 text-gray-500 text-sm">
                                      No ingredients found
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={handleOpenAddRecipeModal}
                              className="px-3 py-2 bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white rounded-lg hover:from-[#4F7DFF]/80 hover:to-[#6C4DFF]/80 transition-colors flex items-center gap-1 text-sm"
                            >
                              <FiPlus className="w-4 h-4" />
                              Add Recipe
                            </button>
                          </div>
                        )}
                      </div>
                      {/* Show ingredient status summary */}
                      {item.ingredients.length > 0 && (
                        <div className="mt-2 text-xs text-gray-600">
                          {(() => {
                            const existingCount = item.ingredients.filter(ing => isExistingIngredient(ing)).length;
                            const invalidCount = item.ingredients.length - existingCount;
                            
                            if (invalidCount > 0) {
                              return `${invalidCount} invalid recipe(s) - please replace with existing ones or add new recipe`;
                            }
                            return `${existingCount} ingredient(s) selected`;
                          })()}
                        </div>
                      )}
                    </div>
                  </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
        </>
      )}

      {/* Add Category Modal - Outside of other modals */}
      {showAddCategoryModal && (
        <>
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 z-[10000]"
            onClick={() => setShowAddCategoryModal(false)}
          />
          {/* Modal */}
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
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
    </>
  );
}
       