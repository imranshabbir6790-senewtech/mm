import React, { useState, useEffect } from "react";
import { useBulkAddIngredientsMutation } from "../services/api/Api";
import { showSuccessToast, showErrorToast } from "../utils/toastConfig";
import {
  FiX,
  FiEdit3,
  FiSave, 
  FiTrash2,
  FiPlus
} from "react-icons/fi";
const HiChevronDown = require("react-icons/hi").HiChevronDown;

export default function BulkRecipeReviewModal({ 
  isOpen, 
  onClose, 
  onSuccess, 
  recipes = [],
  activeRestaurantId
}) {
  const [bulkAddIngredients, { isLoading: isBulkAdding }] = useBulkAddIngredientsMutation();
  
  const [editableRecipes, setEditableRecipes] = useState([]);
  const [editingRecipeId, setEditingRecipeId] = useState(null);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [validationErrors, setValidationErrors] = useState({
    hasErrors: false,
    
    missingRequiredFields: [],
    duplicateNames: []
  });

  // Mock data for allergen dropdown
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

  // Initialize editable recipes when modal opens
  useEffect(() => {
    if (isOpen && recipes.length > 0) {
      const formattedRecipes = recipes.map((recipe, index) => ({
        id: `temp-${index}`,
        name: recipe.recipeName || "",
        ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
        allergens: Array.isArray(recipe.allergens) ? recipe.allergens : [],
        notes: recipe.notes || "",
        currentAllergenInput: "",
        showNewAllergenInput: false,
        newAllergenName: "",
        isEditing: true
      }));
      setEditableRecipes(formattedRecipes);
    }
  }, [isOpen, recipes]);

  // Update validation errors when recipes change
  useEffect(() => {
    if (editableRecipes.length > 0) {
      const timeoutId = setTimeout(() => {
        const errors = getValidationErrors();
        setValidationErrors(errors);
      }, 100);
      
      return () => clearTimeout(timeoutId);
    }
  }, [editableRecipes]);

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
      
      // Close all allergen dropdowns
      setEditableRecipes(prev => prev.map(recipe => ({
        ...recipe,
        currentAllergenInput: recipe.currentAllergenInput === " " ? "" : recipe.currentAllergenInput
      })));
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Handle field updates
  const updateRecipe = (recipeId, field, value) => {
    setEditableRecipes(prev => prev.map(recipe => 
      recipe.id === recipeId ? { ...recipe, [field]: value } : recipe
    ));
  };

  // Delete a recipe from the list
  const deleteRecipe = (recipeId) => {
    setEditableRecipes(prev => prev.filter(recipe => recipe.id !== recipeId));
    if (editingRecipeId === recipeId) {
      setEditingRecipeId(null);
    }
  };

  // Add array item (ingredients, allergens)
  const addArrayItem = (recipeId, field, value) => {
    if (!value.trim()) return;
    
    setEditableRecipes(prev => prev.map(recipe => 
      recipe.id === recipeId 
        ? { 
            ...recipe, 
            [field]: [...recipe[field], value.trim()],
            // Clear the corresponding input field
            ...(field === 'allergens' && { currentAllergenInput: '' })
          }
        : recipe
    ));
  };

  // Remove array item
  const removeArrayItem = (recipeId, field, index) => {
    setEditableRecipes(prev => prev.map(recipe => 
      recipe.id === recipeId 
        ? { ...recipe, [field]: recipe[field].filter((_, i) => i !== index) }
        : recipe
    ));
  };

  // Comprehensive validation function - only require recipe name
  const getValidationErrors = () => {
    if (!editableRecipes || editableRecipes.length === 0) {
      return {
        hasErrors: false,
        missingRequiredFields: [],
        duplicateNames: []
      };
    }
    
    const missingRequiredFields = [];
    const duplicateNames = [];
    
    // Check for duplicate names within the batch
    const nameCount = {};
    editableRecipes.forEach(recipe => {
      if (recipe.name && recipe.name.trim()) {
        const normalizedName = recipe.name.trim().toLowerCase();
        nameCount[normalizedName] = (nameCount[normalizedName] || 0) + 1;
      }
    });
    
    editableRecipes.forEach(recipe => {
      // Check for missing required fields - only name is required
      const recipeErrors = [];
      
      if (!recipe.name || !recipe.name.trim()) {
        recipeErrors.push("name");
      }
      
      // All other fields are optional - no validation needed
      
      if (recipeErrors.length > 0) {
        missingRequiredFields.push({
          name: recipe.name || 'Unnamed recipe',
          missingFields: recipeErrors
        });
      }
      
      // Check for duplicate names
      if (recipe.name && recipe.name.trim()) {
        const normalizedName = recipe.name.trim().toLowerCase();
        if (nameCount[normalizedName] > 1) {
          duplicateNames.push(recipe.name);
        }
      }
    });
    
    return {
      hasErrors: missingRequiredFields.length > 0 || duplicateNames.length > 0,
      missingRequiredFields,
      duplicateNames: [...new Set(duplicateNames)]
    };
  };

  // Auto-fix duplicates by adding numbers
  const autoFixDuplicates = () => {
    const nameCount = {};
    const newRecipes = [...editableRecipes];
    
    // First pass: count all names
    newRecipes.forEach(recipe => {
      if (recipe.name && recipe.name.trim()) {
        const baseName = recipe.name.trim();
        nameCount[baseName.toLowerCase()] = (nameCount[baseName.toLowerCase()] || 0) + 1;
      }
    });
    
    // Second pass: rename duplicates
    const usedNames = {};
    newRecipes.forEach(recipe => {
      if (recipe.name && recipe.name.trim()) {
        const baseName = recipe.name.trim();
        const lowerBaseName = baseName.toLowerCase();
        
        if (nameCount[lowerBaseName] > 1) {
          usedNames[lowerBaseName] = (usedNames[lowerBaseName] || 0) + 1;
          if (usedNames[lowerBaseName] > 1) {
            recipe.name = `${baseName} (${usedNames[lowerBaseName]})`;
          }
        }
      }
    });
    
    setEditableRecipes(newRecipes);
    showSuccessToast("Duplicate names have been automatically renamed with numbers");
  };

  // Save all recipes to database using bulk API
  const handleSaveAll = async () => {
    if (editableRecipes.length === 0) {
      showErrorToast("No recipes to save");
      return;
    }

    // STRICT VALIDATION - Check for any validation errors before proceeding
    if (validationErrors.hasErrors) {
      let errorMessage = "Please fix all validation errors before saving:\n\n";
      
      if (validationErrors.missingRequiredFields.length > 0) {
        errorMessage += `Missing required fields: `;
        validationErrors.missingRequiredFields.forEach(recipe => {
          errorMessage += `"${recipe.name}" (${recipe.missingFields.join(', ')}), `;
        });
        errorMessage = errorMessage.slice(0, -2) + ".\n";
      }
      
      if (validationErrors.duplicateNames.length > 0) {
        errorMessage += `Duplicate names: ${validationErrors.duplicateNames.join(', ')}.\n`;
      }
      
      showErrorToast(errorMessage);
      return;
    }

    // If we get here, all validation passed - proceed with saving
    const formattedRecipes = editableRecipes.map(recipe => ({
      name: recipe.name.trim(),
      ingredients: recipe.ingredients || [],
      allergens: recipe.allergens || [],
      notes: recipe.notes ? recipe.notes.trim() : ""
    }));

    setIsSavingAll(true);

    try {
      // Call bulk API
      const result = await bulkAddIngredients({
        restaurantId: activeRestaurantId,
        ingredients: formattedRecipes
      }).unwrap();

      if (result.ok) {
        showSuccessToast(`Successfully added ${result.ingredients?.length || editableRecipes.length} recipes`);
        onSuccess();
        onClose();
      } else {
        showErrorToast("Failed to add recipes. Please try again.");
      }
    } catch (error) {
      console.error("Error saving bulk recipes:", error);
      
      // Check for specific backend error messages
      let errorMessage = error?.data?.error || 
                        error?.data?.message || 
                        error?.message || 
                        "Failed to add recipes. Please check the data and try again.";
      
      // Check if it's a duplicate ingredient error
      if (errorMessage.includes("Duplicate ingredient") && errorMessage.includes("detected")) {
        showErrorToast(errorMessage);
      } else {
        showErrorToast(errorMessage);
      }
    } finally {
      setIsSavingAll(false);
    }
  };

  const handleClose = () => {
    setEditableRecipes([]);
    setEditingRecipeId(null);
    onClose();
  };

  return (
    <>
      {/* Bulk Recipe Modal */}
      {isOpen && (
        <>
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 z-[70]"
            onClick={handleClose}
          />
      
          {/* Modal */}
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4">
            <div className="bg-[#f2f3f3] rounded-lg shadow-xl w-full max-w-7xl max-h-[95vh] sm:max-h-[90vh] overflow-y-auto">
              {/* Header */}
              <div className="p-4 sm:p-6 border-b border-gray-200">
                {/* Top row: Title and close button */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1 min-w-0">
                    <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">
                      Verify Bulk Recipe Upload ({editableRecipes.length} recipes)
                    </h2>
                    <p className="text-sm text-gray-600">
                      Review and edit the extracted recipes before adding them to your recipe collection
                    </p>
                  </div>
                  <button
                    onClick={handleClose}
                    className="text-gray-400 hover:text-gray-600 ml-4 flex-shrink-0"
                  >
                    <FiX className="w-6 h-6" />
                  </button>
                </div>
                
                {/* Validation Summary - Full width */}
                {validationErrors.hasErrors && (
                  <div className="mt-2 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                    <p className="text-orange-800 text-sm font-medium">
                      ⚠️ Action Required:
                    </p>
                    {validationErrors.missingRequiredFields.filter(recipe => 
                      recipe.missingFields.includes('name')
                    ).length > 0 && (
                      <p className="text-red-700 text-xs mt-1 font-medium">
                        {validationErrors.missingRequiredFields.filter(recipe => 
                          recipe.missingFields.includes('name')
                        ).length} recipe(s) missing names (required)
                      </p>
                    )}
                    {validationErrors.duplicateNames.length > 0 && (
                      <>
                        <p className="text-orange-700 text-xs mt-1">
                          {validationErrors.duplicateNames.length} duplicate name(s) found - each recipe must have a unique name
                        </p>
                        <button
                          onClick={autoFixDuplicates}
                          className="mt-2 px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition-colors"
                        >
                          Auto-fix duplicates
                        </button>
                      </>
                    )}
                  </div>
                )}
                
                {/* Bottom row: Save button */}
                <div className="flex justify-end mt-4">
                  <button
                    onClick={handleSaveAll}
                    disabled={isSavingAll || isBulkAdding || editableRecipes.length === 0 || validationErrors.hasErrors}
                    className={`px-4 sm:px-6 py-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 ${
                      validationErrors.hasErrors 
                        ? 'bg-gray-400 text-white' 
                        : 'bg-[#1F74F2] text-white hover:bg-blue-700 cursor-pointer'
                    }`}
                    title={validationErrors.hasErrors ? "Please fix all validation errors before saving" : "Save all recipes"}
                  >
                    {(isSavingAll || isBulkAdding) ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span className="hidden sm:inline">Saving...</span>
                        <span className="sm:hidden">Saving...</span>
                      </>
                    ) : (
                      <>
                        <FiSave className="w-4 h-4" />
                        <span className="hidden sm:inline">
                          {validationErrors.hasErrors ? "Fix Errors to Save" : `Save All (${editableRecipes.length})`}
                        </span>
                        <span className="sm:hidden">
                          {validationErrors.hasErrors ? "Fix Errors" : `Save (${editableRecipes.length})`}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              
              {/* Content */}
              <div className="p-4 sm:p-6">
                {editableRecipes.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-gray-500 text-lg">No recipes to review</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {editableRecipes.map((recipe) => (
                      <div key={recipe.id} className="bg-white rounded-lg border border-gray-200 p-6">
                        {/* Recipe Header */}
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-lg font-semibold text-gray-900">
                            {recipe.name || "Unnamed Recipe"}
                          </h3>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => deleteRecipe(recipe.id)}
                              className="text-red-600 hover:text-red-800 p-2 rounded"
                              title="Delete recipe"
                            >
                              <FiTrash2 className="w-5 h-5" />
                            </button>
                          </div>
                        </div>

                        {/* Recipe Fields */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Name */}
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Recipe Name <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                              {(() => {
                                const isMissing = !recipe.name || !recipe.name.trim();
                                const isDuplicate = editableRecipes.filter(otherRecipe => 
                                  otherRecipe.name && recipe.name && 
                                  otherRecipe.name.trim().toLowerCase() === recipe.name.trim().toLowerCase()
                                ).length > 1;
                                
                                return (
                                  <>
                                    <input
                                      type="text"
                                      value={recipe.name}
                                      onChange={(e) => updateRecipe(recipe.id, 'name', e.target.value)}
                                      className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                                        isMissing || isDuplicate ? 'border-red-300 bg-red-50' : 'border-gray-300'
                                      }`}
                                      placeholder="Enter recipe name (required)"
                                    />
                                    {isMissing && (
                                      <p className="text-red-500 text-xs mt-1 font-medium">
                                        🚫 Name is required
                                      </p>
                                    )}
                                    {!isMissing && isDuplicate && (
                                      <p className="text-red-500 text-xs">
                                        ⚠️ Duplicate name - please use a unique name
                                      </p>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          </div>

                          {/* Notes */}
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Description
                            </label>
                            <input
                              type="text"
                              value={recipe.notes}
                              onChange={(e) => updateRecipe(recipe.id, 'notes', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Enter recipe description (optional)"
                            />
                          </div>
                        </div>

                        {/* Ingredients */}
                        <div className="mt-4">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Ingredients
                          </label>
                          <div className="flex flex-wrap gap-2 min-h-[40px] px-3 py-2 border border-gray-300 rounded-lg">
                            {recipe.ingredients.map((ingredient, index) => (
                              <span
                                key={index}
                                className="inline-flex items-center gap-1 bg-green-100 text-green-700 px-2 py-1 rounded text-sm"
                              >
                                {ingredient}
                                <button
                                  onClick={() => removeArrayItem(recipe.id, 'ingredients', index)}
                                  className="text-green-500 hover:text-green-700"
                                >
                                  <FiX className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                            <input
                              type="text"
                              placeholder="Add ingredient..."
                              onKeyPress={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  addArrayItem(recipe.id, 'ingredients', e.target.value);
                                  e.target.value = "";
                                }
                              }}
                              className="flex-1 min-w-[150px] px-2 py-1 border-none outline-none text-sm"
                            />
                          </div>
                        </div>

                        {/* Allergens */}
                        <div className="mt-4">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Allergens
                          </label>
                          <div className="flex flex-col md:flex-row items-start md:items-center gap-2">
                            <div className="flex-1 flex flex-wrap gap-2 min-h-[40px] px-3 py-2 border border-gray-300 rounded-lg w-full">
                              {recipe.allergens.map((allergen, index) => (
                                <span
                                  key={index}
                                  className="inline-flex items-center gap-1 bg-purple-100 text-purple-700 px-2 py-1 rounded text-sm"
                                >
                                  {allergen}
                                  <button
                                    onClick={() => removeArrayItem(recipe.id, 'allergens', index)}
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
                                  value={recipe.currentAllergenInput || ""}
                                  onChange={(e) => updateRecipe(recipe.id, 'currentAllergenInput', e.target.value)}
                                  onFocus={() => {
                                    if (!recipe.currentAllergenInput) {
                                      updateRecipe(recipe.id, 'currentAllergenInput', " ");
                                    }
                                  }}
                                  className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const currentValue = recipe.currentAllergenInput;
                                    updateRecipe(recipe.id, 'currentAllergenInput', currentValue ? "" : " ");
                                  }}
                                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                  <HiChevronDown className="w-4 h-4" />
                                </button>
                              </div>
                              {(recipe.currentAllergenInput || recipe.currentAllergenInput === " ") && (
                                <div 
                                  className={`absolute left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto ${
                                    // Check if this is the last recipe in the list
                                    editableRecipes[editableRecipes.length - 1]?.id === recipe.id 
                                      ? 'bottom-full mb-1' // Open upward for last recipe
                                      : 'top-full mt-1'   // Open downward for others
                                  }`} 
                                  data-dropdown
                                >
                                  {availableAllergens
                                    .filter(allergen => {
                                      const searchTerm = (recipe.currentAllergenInput || "").trim();
                                      return (searchTerm === "" || allergen.toLowerCase().includes(searchTerm.toLowerCase())) &&
                                             !recipe.allergens.includes(allergen);
                                    })
                                    .map((allergen) => (
                                      <button
                                        key={allergen}
                                        onClick={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          addArrayItem(recipe.id, 'allergens', allergen);
                                          updateRecipe(recipe.id, 'currentAllergenInput', "");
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
                            {recipe.showNewAllergenInput ? (
                              <div className="flex items-center gap-2 w-full md:w-auto">
                                <input
                                  type="text"
                                  placeholder="New allergen name"
                                  value={recipe.newAllergenName || ""}
                                  onChange={(e) => updateRecipe(recipe.id, 'newAllergenName', e.target.value)}
                                  className="flex-1 md:flex-none px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                  autoFocus
                                  onKeyPress={(e) => {
                                    if (e.key === "Enter") {
                                      const newAllergenName = recipe.newAllergenName?.trim();
                                      if (newAllergenName && !availableAllergens.includes(newAllergenName)) {
                                        addArrayItem(recipe.id, 'allergens', newAllergenName);
                                        updateRecipe(recipe.id, 'newAllergenName', "");
                                        updateRecipe(recipe.id, 'showNewAllergenInput', false);
                                        showSuccessToast("New allergen added successfully!");
                                      }
                                    }
                                  }}
                                />
                                <button
                                  onClick={() => {
                                    const newAllergenName = recipe.newAllergenName?.trim();
                                    if (newAllergenName && !availableAllergens.includes(newAllergenName)) {
                                      addArrayItem(recipe.id, 'allergens', newAllergenName);
                                      updateRecipe(recipe.id, 'newAllergenName', "");
                                      updateRecipe(recipe.id, 'showNewAllergenInput', false);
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
                                    updateRecipe(recipe.id, 'showNewAllergenInput', false);
                                    updateRecipe(recipe.id, 'newAllergenName', "");
                                  }}
                                  className="text-red-600 hover:text-red-800 text-sm"
                                  type="button"
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => updateRecipe(recipe.id, 'showNewAllergenInput', true)}
                                className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white p-2 rounded-full hover:bg-blue-700 transition-colors w-full md:w-auto flex justify-center"
                                type="button"
                              >
                                <FiPlus className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
