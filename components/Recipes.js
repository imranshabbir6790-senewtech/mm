import { useState, useEffect, useRef } from "react";
import {
  useGetRecipesDataNewQuery,
  useUpdateRecipeNewMutation,
  useDeleteRecipeNewMutation,
} from "../services/api/Api";
import ConfirmDialog from "./ConfirmDialog";
import { supabase } from "../services/supabase";
import { showSuccessToast, showErrorToast } from "../utils/toastConfig";
import {
  FiSearch,
  FiX,
  FiEdit3,
  FiTrash2,
  FiPlus,
  FiChevronDown,
} from "react-icons/fi";
import RecipeSkeleton from "./RecipeSkeleton";
import Modal from "./Modal";
import AddRecipeModal from "./AddRecipeModal";
import "./styles/Recipes.css";

export default function Recipes() {
  const [credits, setCredits] = useState(null);
  const [restaurants, setRestaurants] = useState([]);
  const [selected, setSelected] = useState("");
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
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [showDeleteAll, setShowDeleteAll] = useState(false);
  const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [deleteName, setDeleteName] = useState("");

  const [error, setError] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [isAddRecipeModalOpen, setIsAddRecipeModalOpen] = useState(false);
  
  // Chips inputs state for edit modal
  const [ingredientsList, setIngredientsList] = useState([]);
  const [allergensList, setAllergensList] = useState([]);
  const [ingredientSearch, setIngredientSearch] = useState("");
  const [allergenSearch, setAllergenSearch] = useState("");
  const [showNewIngredientInput, setShowNewIngredientInput] = useState(false);
  const [showNewAllergenInput, setShowNewAllergenInput] = useState(false);
  const [newIngredientName, setNewIngredientName] = useState("");
  const [newAllergenName, setNewAllergenName] = useState("");

  // Helper function to get mastermind restaurant ID
  const getMastermindRestaurantId = () => {
    const mastermindRestaurant = restaurants.find(r => r.is_mastermind === true);
    return mastermindRestaurant ? mastermindRestaurant.id : '';
  };

  // Use the new ingredients API endpoint with mastermind restaurant ID
  const {
    data: recipes,
    isLoading: recipesLoading,
    isError: recipesError,
    refetch: refetchRecipes,
  } = useGetRecipesDataNewQuery({ 
    restaurantId: getMastermindRestaurantId()
  }, {
    skip: !restaurants.length || !restaurants.find(r => r.is_mastermind === true)
  });
  
  const [updateRecipe, { isLoading: isUpdating }] = useUpdateRecipeNewMutation();
  const [deleteRecipe, { isLoading: isDeletingRecipe }] =
    useDeleteRecipeNewMutation();

  const fileInputRef = useRef(null);
  
  // Refs for dropdown click outside detection
  const ingredientDropdownRef = useRef(null);
  const allergenDropdownRef = useRef(null);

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

  const getDisplayableString = (value) => {
    if (Array.isArray(value)) {
      return value.join(", ");
    }
    return value || "";
  };

  const filteredRecipes = recipes?.ingredients?.filter((recipe) => {
    // If search term is empty or only whitespace, show all recipes (skip search filtering)
    if (!searchTerm.trim()) {
      return true; // Show all recipes if search term is empty
    }
    
    const searchLower = searchTerm.toLowerCase();
    const matchesRecipeName = recipe.name?.toLowerCase().includes(searchLower);
    const matchesSearch = matchesRecipeName;
    
    return matchesSearch;
  }).sort((a, b) => {
    // Sort by name alphabetically to maintain consistent order
    // This ensures recipes don't jump around after edits
    const nameA = a.name?.toLowerCase() || '';
    const nameB = b.name?.toLowerCase() || '';
    return nameA.localeCompare(nameB);
  }) || [];

  const toggleCategory = (cat) => {
    // This function is no longer needed as categories are removed
  };

  const openEditModal = (recipe) => {
    console.log("Opening edit modal for recipe:", recipe);
    console.log("Recipe ID being set:", recipe.id);
    setEditingId(recipe.id);
    setEditingDraft({
      name: recipe.name || "",
      ingredients: Array.isArray(recipe.ingredients)
        ? recipe.ingredients.join(", ")
        : recipe.ingredients || "",
      allergens: Array.isArray(recipe.allergens)
        ? recipe.allergens.join(", ")
        : recipe.allergens || "",
      description: recipe.notes || "", // Changed from description to notes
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
    setIngredientSearch("");
    setAllergenSearch("");
    setIsEditModalOpen(true);
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setEditingId(null);
    setEditingDraft({});
    setIngredientsList([]);
    setAllergensList([]);
    setIngredientSearch("");
    setAllergenSearch("");
    setShowNewIngredientInput(false);
    setShowNewAllergenInput(false);
    setNewIngredientName("");
    setNewAllergenName("");
  };

  const handleAddRecipeModalClose = () => {
    setIsAddRecipeModalOpen(false);
  };

  const handleAddRecipeModalSubmit = () => {
    setIsAddRecipeModalOpen(false);
    refetchRecipes();
  };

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

  const saveEditing = async () => {
    if (!editingId) return;
    
    // Comprehensive validation - check all required fields
    if (!editingDraft.name?.trim()) {
      showErrorToast("Please enter a recipe name");
      return;
    }
    if (!editingDraft.description?.trim()) {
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

    // Additional validation for individual ingredients and allergens
    const hasEmptyIngredients = ingredientsList.some(ingredient => !ingredient.trim());
    if (hasEmptyIngredients) {
      showErrorToast("Please remove empty ingredient entries");
      return;
    }

    const hasEmptyAllergens = allergensList.some(allergen => !allergen.trim());
    if (hasEmptyAllergens) {
      showErrorToast("Please remove empty allergen entries");
      return;
    }

    try {
      const payload = {
        name: editingDraft.name.trim(),
        ingredients: ingredientsList.filter(ingredient => ingredient.trim()),
        allergens: allergensList.filter(allergen => allergen.trim()),
        notes: editingDraft.description.trim(), // Changed from description to notes
        restaurant_id: getMastermindRestaurantId() // Use mastermind restaurant ID
      };
      console.log(
        "Updating recipe with ID:",
        editingId,
        "and payload:",
        payload
      );
      await updateRecipe({ id: editingId, data: payload }).unwrap();
      showSuccessToast("Recipe updated successfully");
      // Ensure UI reflects the latest data
      await refetchRecipes();
      console.log("Recipe updated, refetching data...");
      closeEditModal();
    } catch (e) {
      showErrorToast("Failed to update recipe");
      console.error("Update error:", e);
    }
  };

  if (recipesLoading) return <RecipeSkeleton />;
  if (recipesError)
    return (
      <div className="w-full text-center p-8 text-red-500">
        Error fetching recipes. Please try again later.
      </div>
    );

  // Check if mastermind restaurant is available
  const mastermindRestaurantId = getMastermindRestaurantId();
  if (!mastermindRestaurantId && restaurants.length > 0) {
    return (
      <div className="w-full text-center p-8 text-gray-500">
        <p className="text-lg mb-2">No MASTERMIND restaurant found.</p>
        <p className="text-sm text-gray-400">Please ensure you have a restaurant with MASTERMIND access.</p>
      </div>
    );
  }

  if (!mastermindRestaurantId && restaurants.length === 0) {
    return <RecipeSkeleton />;
  }

  console.log(
    "data in recipes",
    recipes,
    "filteredRecipes order:",
    filteredRecipes.map(r => ({ id: r.id, name: r.name }))
  ); 
  return (
    <div className="w-full">
      <div className="flex flex-row justify-between items-center mb-4">
        <h1 className="text-2xl font-semibold text-primary mb-2">My recipes</h1>

        {/* Header with Search and Add Recipe Button */}
        <div className="flex items-center gap-4">
          {/* Desktop Search Bar */}
          <div className="relative hidden md:block">
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-8 py-2 border border-gray-300 rounded-full text-sm w-48 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-[#1E1E1E] placeholder:text-sm"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 bg-none border-none text-gray-400 cursor-pointer text-base hover:text-gray-600 placeholder:text-[#1E1E1E] placeholder:text-sm"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Mobile Search Icon */}
          <div className="relative md:hidden">
            {!showMobileSearch ? (
              <button
                onClick={() => setShowMobileSearch(true)}
                className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white border-none rounded-full w-10 h-10 text-xl font-semibold shadow-lg cursor-pointer flex items-center justify-center transition-all duration-200 hover:scale-105"
              >
                <FiSearch size={18} />
              </button>
            ) : (
              <>
                {/* Overlay */}
                <div
                  className="fixed inset-0 bg-secondary/20 z-40"
                  onClick={() => {
                    setSearchTerm("");
                    setShowMobileSearch(false);
                  }}
                />
                {/* Search Popup */}
                <div className="fixed top-20 left-4 right-4 z-50 bg-white rounded-lg shadow-xl border border-gray-200 p-4">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                      <input
                        type="text"
                        placeholder="Search"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-full text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        autoFocus
                      />
                    </div>
                    <button
                      onClick={() => {
                        setSearchTerm("");
                        setShowMobileSearch(false);
                      }}
                      className="bg-none border-none text-gray-400 cursor-pointer text-base hover:text-gray-600 p-1"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button 
            onClick={() => setIsAddRecipeModalOpen(true)}
            disabled={!mastermindRestaurantId}
            className={`px-6 py-1.5 rounded-lg transition-colors font-normal cursor-pointer ${
              mastermindRestaurantId 
                ? 'bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white hover:bg-[#1F74F2]/60' 
                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
            }`}
          >
            Add recipe
          </button>
        </div>
      </div>

      <div className="flex flex-col bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Show "No recipes found" only when there are no recipes or search returns no results */}
        {filteredRecipes.length === 0 && (
          <div className="px-5">
            <div className="text-center py-12 text-gray-500">
              {searchTerm.trim() ? (
                <p className="text-lg mb-2">No recipes found.</p>
              ) : (
                <>
                  <p className="text-lg mb-2">No recipes found.</p>
                  <p className="text-sm text-gray-400">Start by adding some recipes to your categories.</p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Recipes Table - Only show when there are recipes */}
        {filteredRecipes.length > 0 && (
          <div className="px-5 pb-5">
            <div className="overflow-x-auto lg:overflow-x-visible">
              <div className="table-container">
                <table className="table" style={{tableLayout: 'fixed'}}>
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700 min-w-[160px]">Recipe Name</th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700 min-w-[200px]">Ingredients</th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700 min-w-[160px]">Allergens</th>
                      <th className="px-2 py-3 text-center text-sm w-20 text-gray-700 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {filteredRecipes.map((recipe) => (
                      <tr key={recipe.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 align-middle min-w-[160px] font-semibold text-sm text-gray-900">
                          {recipe.name}
                        </td>
                        <td className="px-6 py-4 align-middle min-w-[200px] text-sm text-gray-600">
                          {getDisplayableString(recipe.ingredients)}
                        </td>
                        <td className="px-6 py-4 align-middle min-w-[160px]">
                          <div className="flex flex-wrap gap-2 min-h-[32px] max-w-[180px]">
                            {Array.isArray(recipe.allergens)
                              ? recipe.allergens.map((allergen, idx) => (
                                  <span key={idx} className="bg-[#7C3AED] text-white text-xs font-medium px-3 py-1.5 rounded-full min-w-[50px] text-center whitespace-nowrap">{allergen}</span>
                                ))
                              : recipe.allergens && recipe.allergens !== "None" ? (
                                  <span className="bg-[#7C3AED] text-white text-xs font-medium px-3 py-1.5 rounded-full min-w-[50px] text-center whitespace-nowrap">{recipe.allergens}</span>
                                ) : (
                                  <span className="text-gray-400 text-sm">None</span>
                                )}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap align-middle w-20 text-center">
                          <div className="flex items-center gap-2 justify-center">
                            <button
                              onClick={() => openEditModal(recipe)}
                              className="text-[#1F74F2] hover:text-[#1558b0] p-2 rounded transition-colors"
                              title="Edit recipe"
                            >
                              <FiEdit3 className="w-5 h-5" />
                            </button>
                            <button
                              onClick={() => {
                                setDeleteId(recipe.id);
                                setDeleteName(recipe.name);
                              }}
                              className="text-red-500 hover:text-red-600 p-2 rounded transition-colors"
                              title="Delete recipe"
                            >
                              <FiTrash2 className="w-5 h-5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={!!deleteId}
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          const id = deleteId;
          if (id) {
            try {
              console.log("Deleting recipe with ID:", id);
              await deleteRecipe({ id }).unwrap();
              setDeleteId(null);
              // Force refetch to ensure UI updates
              await refetchRecipes();
              showSuccessToast("Recipe deleted successfully!");
              console.log(
                "Recipe deleted successfully, cache should be invalidated"
              );
            } catch (error) {
              console.error("Error deleting recipe:", error);
              showErrorToast("Failed to delete recipe. Please try again.");
            }
          }
        }}
      >
        Are you sure you want to delete this menu item? This action cannot be undone.
      </ConfirmDialog>

      {/* Edit Modal */}
      {isEditModalOpen && (
        <Modal open={isEditModalOpen} onClose={closeEditModal}>
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto relative z-[101]">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-gray-200">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Edit Recipe</h2>
                <p className="text-sm text-gray-500 mt-1">Make Changes to Your Recipe</p>
              </div>
              <button
                onClick={closeEditModal}
                className="text-gray-400 hover:text-gray-600"
              >
                <FiX className="w-6 h-6" />
              </button>
            </div>
            {/* Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveEditing();
              }}
              className="p-6 space-y-6"
            >
              {/* Recipe Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Recipe Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editingDraft.name || ""}
                  onChange={(e) =>
                    setEditingDraft((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 ${
                    editingDraft.name?.trim() ? 'border-gray-300' : 'border-red-300 focus:border-red-500'
                  }`}
                  placeholder="Enter recipe name"
                  required
                />
                {!editingDraft.name?.trim() && (
                  <p className="text-red-500 text-xs mt-1">Recipe name is required</p>
                )}
              </div>

              {/* Ingredients (chips) */}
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

              {/* Allergens (chips) */}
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
                  value={editingDraft.description || ""}
                  onChange={(e) =>
                    setEditingDraft((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 ${
                    editingDraft.description?.trim() ? 'border-gray-300' : 'border-red-300 focus:border-red-500'
                  }`}
                  placeholder="This is note written there..."
                  rows={3}
                  required
                />
                {!editingDraft.description?.trim() && (
                  <p className="text-red-500 text-xs mt-1">Description is required</p>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-6 border-gray-200">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdating || !editingDraft.name?.trim() || !editingDraft.description?.trim() || ingredientsList.length === 0 || allergensList.length === 0}
                  className="px-4 py-2 bg-[#1F74F2] text-white rounded-lg hover:bg-[#1F74F2]/60 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUpdating ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}

      {/* AddRecipeModal */}
      <AddRecipeModal
        open={isAddRecipeModalOpen}
        onClose={handleAddRecipeModalClose}
        onSubmit={handleAddRecipeModalSubmit}
        activeRestaurantId={getMastermindRestaurantId()}
        apiCategories={[]} // Categories are removed, so pass an empty array
      />

    </div>
  );
}
