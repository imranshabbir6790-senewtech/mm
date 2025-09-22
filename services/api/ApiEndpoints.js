import { getCategories } from "../../utils/validateEnum"

export const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://mm.workbrink.com/api'
// export const BASE_URL = 'https://b0fd-139-135-36-92.ngrok-free.app'
export const BASE_URL_IMAGE = process.env.NEXT_PUBLIC_FILES_URL

const VERSION_API = "v1"

export const API_END_POINTS = {
  /////////////////////////////<===MUTATIONS===>//////////////////////////////
  signUp: "/auth/signUp",
  updateCompany: "/updateCompany",
  addMenuItem: "/menuItems",
  updateMenuItem: "/menuItems",
  deleteMenuItem: "/menuItems", 
  updateRecipe: "/recipes", 
  deleteRecipe: "/recipes",
  toggleMenu: "/toggleMenu",
  menuOverride: "/menu/override",
  bulkMenuAdd: "/bulkMenuAdd",
  
  // New separate endpoints for recipes component
  addRecipe: "/ingredients",
  updateRecipeNew: "/ingredients",
  deleteRecipeNew: "/ingredients",
  uploadRecipeDocument: "/uploadRecipeDocument",
  bulkAddIngredients: "/bulkAddIngredients",
  
  /////////////////////////////<===QUERIES===>////////////////////////////////
  getRecipesData: "/recipes",
  getRecipesDataNew: "/ingredients", // New endpoint for recipes component
  getCategories: "/categories",
  getRestaurantCategories: "/categories",
  getMenuItems: "/menuItems",
  getRestaurants: "/restaurant",
  getRestaurantsPublic: "/public/menu",

  updateActiveRestaurant: "/sessionUpdate",
  getCategoriesWithRecipes: "/getCategoriesWithRecipes",
  
  // New endpoints for Analytics
  getCredits: "/credits",
  getUsage: "/usage",
  
  // FAQs endpoints
  getFaqs: "/faqs",
  getFaqsCategories: "/faqsCategories",
  
  // Free trial endpoint
  freeTrial: "/freeTrial",
  
  // User management endpoints
  getUser: "/user",
  
  // Stripe payment endpoints
  addCredits: "/stripe/addCredits",
  verifyCredits: "/stripe/verifyCredits",
  addSubscriptionPlan: "/stripe/addSubscriptionPlan",
  verifySubscription: "/stripe/verifySubscription"
}