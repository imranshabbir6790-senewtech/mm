import React, { useState, useEffect, useRef } from "react";
import { FiX, FiPlus, FiUpload, FiChevronDown } from "react-icons/fi";
const HiChevronDown = require("react-icons/hi").HiChevronDown;
import { showSuccessToast, showErrorToast } from "../utils/toastConfig";
import { useAddRecipeMutation, useUpdateRecipeNewMutation, useAddCategoryMutation, useGetCategoriesQuery, useUploadRecipeDocumentMutation } from "../services/api/Api";
import BulkRecipeReviewModal from "./BulkRecipeReviewModal";
import { supabase } from "../services/supabase";

export default function AddRecipeModal({ 
  open, 
  onClose, 
  onSubmit, 
  isLoading = false, 
  activeRestaurantId, 
  apiCategories = [],
  isEditing = false,
  recipe = null
}) {
  const [addRecipe, { isLoading: isAddingRecipe }] = useAddRecipeMutation();
  const [updateRecipe, { isLoading: isUpdatingRecipe }] = useUpdateRecipeNewMutation();
  const [addCategory, { isLoading: isAddingCategory }] = useAddCategoryMutation();
  const [uploadRecipeDocument, { isLoading: isUploadingDocument }] = useUploadRecipeDocumentMutation();
  const { refetch: refetchCategories } = useGetCategoriesQuery();
  
  // Get mastermind restaurant ID from activeRestaurantId or find it dynamically
  const getMastermindRestaurantId = () => {
    if (activeRestaurantId) {
      return activeRestaurantId;
    }
    // If no activeRestaurantId provided, we'll need to get it from the parent component
    return null;
  };
  
  const mastermindRestaurantId = getMastermindRestaurantId();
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

  // Refs for dropdown click outside detection
  const ingredientDropdownRef = useRef(null);
  const allergenDropdownRef = useRef(null);

  // Category creation state
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryType, setNewCategoryType] = useState("food");

  // Document upload state
  const [showBulkReviewModal, setShowBulkReviewModal] = useState(false);
  const [uploadedRecipes, setUploadedRecipes] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [userId, setUserId] = useState(null);
  const [isBulkUploading, setIsBulkUploading] = useState(false);
  const bulkFileInputRef = useRef(null);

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
  ];

  // Get user ID on component mount
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
      }
    };
    getUser();
  }, []);

  // Handle click outside to close dropdowns
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (ingredientDropdownRef.current && !ingredientDropdownRef.current.contains(event.target)) {
        setIngredientSearch("");
      }
      if (allergenDropdownRef.current && !allergenDropdownRef.current.contains(event.target)) {
        setAllergenSearch("");
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Populate form data when editing
  useEffect(() => {
    if (isEditing && recipe) {
      setFormData({
        name: recipe.name || "",
        description: recipe.notes || "", // Changed from description to notes
        price: recipe.price ? recipe.price.replace("$", "") : "",
        ingredients: Array.isArray(recipe.ingredients)
          ? recipe.ingredients.join(", ")
          : (typeof recipe.ingredients === "string" ? recipe.ingredients : ""),
        allergens: Array.isArray(recipe.allergens)
          ? recipe.allergens.join(", ")
          : (typeof recipe.allergens === "string" ? recipe.allergens : ""),
        substitutions: recipe.substitutions || "",
        wine_beer_pairing: recipe.wineBeerPairing || recipe.wine_beer_pairing || "",
        category_id: recipe.category_id || recipe.categoryId || "",
      });
      
      // Initialize chips lists from recipe data
      const ingList = Array.isArray(recipe.ingredients)
        ? recipe.ingredients
        : (recipe.ingredients
            ? String(recipe.ingredients)
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : []);
      const allList = Array.isArray(recipe.allergens)
        ? recipe.allergens
        : (recipe.allergens && recipe.allergens !== "None"
            ? String(recipe.allergens)
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : []);
      setIngredientsList(ingList);
      setAllergensList(allList);
    } else if (!isEditing) {
      // Reset form when not editing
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
    }
  }, [isEditing, recipe]);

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

  // Handle document upload
  const handleDocumentChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleBulkDocumentChange = (e) => {
    const file = e.target.files[0];
    setSelectedFile(file);
  };

  const handleDocumentSubmit = async () => {
    if (!selectedFile) {
      showErrorToast("Please select a file to upload");
      return;
    }

    if (!userId) {
      showErrorToast("User not authenticated");
      return;
    }

    if (!mastermindRestaurantId) {
      showErrorToast("No MASTERMIND restaurant found");
      return;
    }

    setIsBulkUploading(true);

    try {
      const result = await uploadRecipeDocument({
        file: selectedFile,
        user_id: userId,
        restaurant_id: mastermindRestaurantId
      }).unwrap();

      if (result.recipes && result.recipes.length > 0) {
        setUploadedRecipes(result.recipes);
        setShowBulkReviewModal(true);
        showSuccessToast("Document processed successfully!");
        
        // Reset bulk upload state
        setSelectedFile(null);
        if (bulkFileInputRef.current) {
          bulkFileInputRef.current.value = "";
        }
      } else {
        showErrorToast("No recipes found in the document");
      }
    } catch (error) {
      console.error("Error uploading document:", error);
      showErrorToast("Failed to process document. Please try again.");
    } finally {
      setIsBulkUploading(false);
    }
  };

  const handleBulkReviewClose = () => {
    setShowBulkReviewModal(false);
    setUploadedRecipes([]);
    setSelectedFile(null);
  };

  const handleBulkReviewSuccess = () => {
    setShowBulkReviewModal(false);
    setUploadedRecipes([]);
    setSelectedFile(null);
    onSubmit && onSubmit();
    handleClose();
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
      
      // Safely refetch categories if refetch function is available
      if (refetchCategories) {
        try {
          await refetchCategories();
        } catch (refetchError) {
          console.warn("Could not refetch categories:", refetchError);
        }
      }
      
      // Update the form data with the new category
      setFormData(prev => ({ ...prev, category_id: result.id }));
    } catch (error) {
      showErrorToast("Failed to add category");
      console.error("Error adding category:", error);
    }
  };

  // Filter available items based on search terms
  const filteredAvailableIngredients = availableIngredients.filter(
    (ingredient) => {
      const searchTerm = ingredientSearch.trim();
      return (searchTerm === "" || ingredient.toLowerCase().includes(searchTerm.toLowerCase())) &&
             !ingredientsList.includes(ingredient);
    }
  );
  const filteredAvailableAllergens = availableAllergens.filter(
    (allergen) => {
      const searchTerm = allergenSearch.trim();
      return (searchTerm === "" || allergen.toLowerCase().includes(searchTerm.toLowerCase())) &&
             !allergensList.includes(allergen);
    }
  );


  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Check if mastermind restaurant ID is available
    if (!mastermindRestaurantId) {
      showErrorToast("No MASTERMIND restaurant found. Please ensure you have a restaurant with MASTERMIND access.");
      return;
    }
    
    // Validation - check all required fields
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
      // Use the new API structure
      const payload = {
        name: formData.name.trim(),
        ingredients: ingredientsList,
        allergens: allergensList,
        notes: formData.description.trim(), // Changed from description to notes
        restaurant_id: mastermindRestaurantId // Use mastermind restaurant ID
      };

      // Debug: Log what fields are being sent
      console.log("Payload being sent:", payload);
      
      if (isEditing && recipe) {
        console.log("Updating recipe with new API structure");
        await updateRecipe({ id: recipe.id, data: payload }).unwrap();
        showSuccessToast("Recipe updated successfully!");
      } else {
        console.log("Adding recipe with new API structure");
        await addRecipe({ data: payload }).unwrap();
        showSuccessToast("Recipe added successfully!");
      }
      
      onSubmit && onSubmit();
      handleClose();
    } catch (error) {
      showErrorToast(isEditing ? "Failed to update recipe" : "Failed to add recipe");
      console.error(isEditing ? "Update recipe error:" : "Add recipe error:", error);
    }
  };

  const handleClose = () => {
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
    setSelectedFile(null);
    setUploadedRecipes([]);
    setShowBulkReviewModal(false);
    if (bulkFileInputRef.current) {
      bulkFileInputRef.current.value = "";
    }
    onClose();
  };

  if (!open) return null;

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 z-[60]"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-primary mb-4">
              {isEditing ? "Edit Recipe" : "Add Recipe"}
            </h2>
            <div className="flex items-center gap-3">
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
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Hidden file input for bulk document upload */}
            <input
              id="bulk-document"
              type="file"
              ref={bulkFileInputRef}
              onChange={handleBulkDocumentChange}
              className="hidden"
              accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png"
            />

            {/* Bulk Document Upload Section */}
            {selectedFile && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <FiUpload className="w-5 h-5 text-blue-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-blue-900">Document Selected</p>
                      <p className="text-sm text-blue-700 truncate">{selectedFile.name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={handleDocumentSubmit}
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
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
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

            {/* Divider */}
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full" />
              </div>
             
            </div>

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
                <div className="relative w-full md:w-auto" ref={ingredientDropdownRef}>
                  <div className="flex">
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
                    <button
                      type="button"
                      onClick={() => {
                        setAllergenSearch("");
                        setIngredientSearch(ingredientSearch ? "" : " ");
                      }}
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <FiChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                  {(ingredientSearch || ingredientSearch === " ") && (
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
                <div className="relative w-full md:w-auto" ref={allergenDropdownRef}>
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
                      <FiChevronDown className="w-4 h-4" />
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
            <div className="flex items-center justify-end gap-3 pt-6  border-gray-200">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isAddingRecipe || isUpdatingRecipe || !formData.name?.trim() || !formData.description?.trim() || ingredientsList.length === 0 || allergensList.length === 0}
                className="px-4 py-2 bg-[#1F74F2] text-white rounded-lg hover:bg-[#1F74F2]/60 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {(isAddingRecipe || isUpdatingRecipe) 
                  ? (isEditing ? "Saving..." : "Adding...") 
                  : (isEditing ? "Save Changes" : "Add Recipe")
                }
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Add Category Modal */}
      {showAddCategoryModal && (
        <>
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 z-[70]"
            onClick={() => setShowAddCategoryModal(false)}
          />
          {/* Modal */}
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
              {/* Header */}
              <div className="flex items-center justify-between p-6  border-gray-200">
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
              <div className="flex items-center justify-end gap-3 p-6 border-gray-200">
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

      {/* Bulk Recipe Review Modal */}
      <BulkRecipeReviewModal
        isOpen={showBulkReviewModal}
        onClose={handleBulkReviewClose}
        onSuccess={handleBulkReviewSuccess}
        recipes={uploadedRecipes}
        activeRestaurantId={mastermindRestaurantId}
      />
    </>
  );
} 