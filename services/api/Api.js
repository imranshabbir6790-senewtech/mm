import { API_END_POINTS } from "./ApiEndpoints";
import { api as SplitApiSettings } from "./SplitApiSettings";

export const api = SplitApiSettings.injectEndpoints({
  reducerPath: "api",
  refetchOnMountOrArgChange: true,
  tagTypes: ["Recipes", "Categories", "MenuItems", "Restaurants", "Credits", "Usage", "Faqs", "Ingredients", "BulkIngredients", "User", "Subscription"],
  endpoints: (builder) => ({
    /////////////////////////////<===MUTATIONS===>//////////////////////////////
    signUp: builder.mutation({
      query: ({ name, email, password, companyName }) => ({
        url: API_END_POINTS.signUp,
        method: "POST",
        body: { name, email, password, companyName },
      }),
      // no tags
    }),

    updateCompany: builder.mutation({
      query: ({ companyName, accessToken }) => ({
        url: API_END_POINTS.updateCompany,
        method: "POST",
        body: { companyName },
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }),
      // no tags
    }),
    addMenuItem: builder.mutation({
      query: ({ data }) => ({
        url: API_END_POINTS.addMenuItem,
        method: "POST",
        body: data,
      }),
      invalidatesTags: [{ type: "Recipes" }],
    }),

    updateMenuItem: builder.mutation({
      query: ({ id, data }) => ({
        url: `${API_END_POINTS.updateMenuItem}/${id}`,
        method: "PUT",
        body: data,
      }),
      transformResponse: (response) => response?.ingredient ?? response,
      invalidatesTags: [{ type: "Recipes" }],
    }),

    updateRecipe: builder.mutation({
      query: ({ id, data }) => ({
        url: `${API_END_POINTS.updateRecipe}/${id}`,
        method: "PUT",
        body: data,
      }),
      transformResponse: (response) => response?.ingredient ?? response,
      invalidatesTags: [{ type: "Recipes" }],
    }),

    deleteMenuItem: builder.mutation({
      query: ({ id }) => {
        console.log('DeleteMenuItem API call with ID:', id);
        return {
          url: `${API_END_POINTS.deleteMenuItem}/${id}`,
          method: "DELETE",
        };
      },
      invalidatesTags: [
        { type: "Recipes" },
        { type: "Categories" }
      ],
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        try {
          console.log('DeleteMenuItem query started for ID:', id);
          await queryFulfilled;
          console.log('DeleteMenuItem query fulfilled for ID:', id);
        } catch (error) {
          console.error('DeleteMenuItem query failed for ID:', id, error);
        }
      },
    }),

    deleteRecipe: builder.mutation({
      query: ({ id }) => ({
        url: `${API_END_POINTS.deleteRecipe}/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "Recipes" }],
    }),

    // New separate mutations for recipes component
    addRecipe: builder.mutation({
      query: ({ data }) => ({
        url: API_END_POINTS.addRecipe,
        method: "POST",
        body: data,
      }),
      invalidatesTags: [{ type: "Recipes" }, { type: "Ingredients" }],
      // Don't invalidate BulkIngredients to avoid closing the bulk modal
    }),

    // Separate mutation for adding recipes from bulk modal
    addRecipeFromBulk: builder.mutation({
      query: ({ data }) => ({
        url: API_END_POINTS.addRecipe,
        method: "POST",
        body: data,
      }),
      invalidatesTags: [{ type: "BulkIngredients" }, { type: "Recipes" }, { type: "Ingredients" }], // Invalidate both caches
    }),

    updateRecipeNew: builder.mutation({
      query: ({ id, data }) => ({
        url: `${API_END_POINTS.updateRecipeNew}/${id}`,
        method: "PUT",
        body: data,
      }),
      transformResponse: (response) => response?.ingredient ?? response,
      invalidatesTags: [{ type: "Recipes" }],
    }),

    deleteRecipeNew: builder.mutation({
      query: ({ id }) => ({
        url: `${API_END_POINTS.deleteRecipeNew}/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "Recipes" }, { type: "Ingredients" }, { type: "BulkIngredients" }],
    }),

    toggleMenu: builder.mutation({
      query: ({ recipeId }) => ({
        url: API_END_POINTS.toggleMenu,
        method: "PATCH", 
        body: { recipeId },
      }),
      invalidatesTags: [{ type: "MenuItems" }, { type: "Recipes" }],
    }),

    menuOverride: builder.mutation({
      query: ({ restaurantId, overrides }) => ({
        url: API_END_POINTS.menuOverride,
        method: "PATCH",
        body: { restaurantId, overrides },
      }),
      invalidatesTags: [{ type: "MenuItems" }, { type: "Recipes" }],
    }),

    bulkMenuAdd: builder.mutation({
      query: ({ restaurantId, menuItems }) => ({
        url: API_END_POINTS.bulkMenuAdd,
        method: "POST",
        body: { restaurantId, menuItems },
      }),
      invalidatesTags: [{ type: "MenuItems" }, { type: "Categories" }],
    }),

    uploadRecipeDocument: builder.mutation({
      query: ({ file, user_id, restaurant_id }) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('user_id', user_id);
        formData.append('restaurant_id', restaurant_id);
        
        return {
          url: API_END_POINTS.uploadRecipeDocument,
          method: "POST",
          body: formData,
        };
      },
      invalidatesTags: [], // Don't invalidate any tags as this is just for parsing
    }),

    bulkAddIngredients: builder.mutation({
      query: ({ restaurantId, ingredients }) => ({
        url: API_END_POINTS.bulkAddIngredients,
        method: "POST",
        body: { restaurantId, ingredients },
      }),
      invalidatesTags: [{ type: "Recipes" }, { type: "Ingredients" }],
    }),
 

    /////////////////////////////<===QUERIES===>////////////////////////////////
getRecipesData: builder.query({
  query: (params) => {
    let url = API_END_POINTS.getRecipesData;
    const queryParams = new URLSearchParams();
    
    if (params?.category_id) {
      queryParams.append('category_id', params.category_id);
    }
    if (params?.search) {
      queryParams.append('search', params.search);
    }
    
    if (queryParams.toString()) {
      url += `?${queryParams.toString()}`;
    }
    
    return {
      url,
      method: "GET",
    };
  },
  transformResponse: (response) => response.recipes,
  providesTags: [{ type: "Recipes" }],
}),

// New separate query for recipes component
getRecipesDataNew: builder.query({
  query: (params) => {
    let url = API_END_POINTS.getRecipesDataNew;
    const queryParams = new URLSearchParams();
    
    if (params?.restaurantId) {
      queryParams.append('restaurantId', params.restaurantId);
    }
    if (params?.search) {
      queryParams.append('search', params.search);
    }
    
    if (queryParams.toString()) {
      url += `?${queryParams.toString()}`;
    }
    
    return {
      url,
      method: "GET",
    };
  },
  transformResponse: (response) => response, // Return full response to access ingredients array
  providesTags: [{ type: "Recipes" }, { type: "Ingredients" }],
}),

// Separate query for bulk modal to avoid cache conflicts
getRecipesDataForBulk: builder.query({
  query: (params) => {
    let url = API_END_POINTS.getRecipesDataNew;
    const queryParams = new URLSearchParams();
    
    if (params?.restaurantId) {
      queryParams.append('restaurantId', params.restaurantId);
    }
    if (params?.search) {
      queryParams.append('search', params.search);
    }
    
    if (queryParams.toString()) {
      url += `?${queryParams.toString()}`;
    }
    
    return {
      url,
      method: "GET",
    };
  },
  transformResponse: (response) => response,
  providesTags: [{ type: "BulkIngredients" }], // Use separate cache tag
}),


   getCategories: builder.query({
      query: () => ({
        url: API_END_POINTS.getCategories,
        method: "GET",
      }),
      transformResponse: (response) => response,
      providesTags: [{ type: "Categories" }],
    }),
    getRestaurantCategories: builder.query({
  query: (restaurantId) => ({
    url: `${API_END_POINTS.getRestaurantCategories}?restaurantId=${restaurantId}`,
    method: "GET",
  }),
  transformResponse: (response) => response,
  providesTags: [{ type: "Categories" }],
}),


getCategoriesWithRecipes: builder.query({
  query: (params) => {
    let url = API_END_POINTS.getCategoriesWithRecipes;
    const queryParams = new URLSearchParams();
    
    if (params?.restaurantId) {
      queryParams.append('restaurantId', params.restaurantId);
    }
    if (params?.search) {
      queryParams.append('search', params.search);
    }
    if (params?.type) {
      queryParams.append('type', params.type);
    }
    
    if (queryParams.toString()) {
      url += `?${queryParams.toString()}`;
    }
    
    return {
      url,
      method: "GET",
    };
  },
  transformResponse: (response) => response,
  providesTags: [{ type: "Categories" }, { type: "MenuItems" }],
}),

    // New queries for Analytics
    getCredits: builder.query({
      query: () => ({
        url: API_END_POINTS.getCredits,
        method: "GET",
      }),
      transformResponse: (response) => response,
      providesTags: [{ type: "Credits" }],
    }),

    getUsage: builder.query({
      query: (params) => {
        let url = API_END_POINTS.getUsage;
        const queryParams = new URLSearchParams();
        
        if (params?.from) {
          queryParams.append('from', params.from);
        }
        if (params?.to) {
          queryParams.append('to', params.to);
        }
        
        if (queryParams.toString()) {
          url += `?${queryParams.toString()}`;
        }
        
        return {
          url,
          method: "GET",
        };
      },
      transformResponse: (response) => response,
      providesTags: [{ type: "Usage" }],
    }),

    getFaqs: builder.query({
      query: (params) => {
        let url = API_END_POINTS.getFaqs;
        const queryParams = new URLSearchParams();
        
        if (params?.restaurant_id) {
          queryParams.append('restaurant_id', params.restaurant_id);
        }
        
        if (queryParams.toString()) {
          url += `?${queryParams.toString()}`;
        }
        
        return {
          url,
          method: "GET",
        };
      },
      transformResponse: (response) => response,
      providesTags: [{ type: "Faqs" }],
    }),

    getFaqsCategories: builder.query({
      query: (params) => {
        let url = API_END_POINTS.getFaqsCategories;
        const queryParams = new URLSearchParams();
        
        if (params?.restaurant_id) {
          queryParams.append('restaurant_id', params.restaurant_id);
        }
        
        if (queryParams.toString()) {
          url += `?${queryParams.toString()}`;
        }
        
        return {
          url,
          method: "GET",
        };
      },
      transformResponse: (response) => response,
      providesTags: [{ type: "Faqs" }],
    }),

    getUser: builder.query({
      query: ({ userId, accessToken }) => ({
        url: `${API_END_POINTS.getUser}/${userId}`,
        method: "GET",
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }),
      transformResponse: (response) => {
        console.log('getUser API response:', response);
        return response.success ? response.data : response;
      },
      providesTags: [{ type: "User" }],
    }),

    getMenuItems: builder.query({
      query: (params) => {
        let url = API_END_POINTS.getMenuItems;
        const queryParams = new URLSearchParams();
        
        if (params?.restaurantId) {
          queryParams.append('restaurantId', params.restaurantId);
        }
        if (params?.categoryId) {
          queryParams.append('categoryId', params.categoryId);
        }
        if (params?.search) {
          queryParams.append('search', params.search);
        }
        
        if (queryParams.toString()) {
          url += `?${queryParams.toString()}`;
        }
        
        return {
          url,
          method: "GET",
        };
      },
      transformResponse: (response) => response,
      providesTags: [{ type: "MenuItems" }],
    }),

    getRestaurants: builder.query({
      query: () => ({
        url: API_END_POINTS.getRestaurants,
        method: "GET",
      }),
      transformResponse: (response) => response.restaurants,
      providesTags: [{ type: "Restaurants" }],
    }),
    getRestaurantsPublic: builder.query({
      // query: () => ({
      //   url: API_END_POINTS.getRestaurantsPublic,
      //   method: "GET",
      // }),
      query: (params) => {
        let url = API_END_POINTS.getRestaurantsPublic;
        const queryParams = new URLSearchParams();
        
        if (params?.restaurantId) {
          queryParams.append('restaurantId', params.restaurantId);
        }
        if (params?.search) {
          queryParams.append('search', params.search);
        }
        
        if (queryParams.toString()) {
          url += `?${queryParams.toString()}`;
        }
        
        return {
          url,
          method: "GET",
        };
      },
      transformResponse: (response) => response,
      providesTags: [{ type: "Restaurants" }],
    }),

    updateActiveRestaurant: builder.mutation({
      query: (active_restaurant_id) => ({
        url: API_END_POINTS.updateActiveRestaurant,
        method: "POST",
        body: { active_restaurant_id },
      }),
      invalidatesTags: [{ type: "Restaurants" }],
    }),

    addCategory: builder.mutation({
      query: ({ name, type }) => ({ 
        url: API_END_POINTS.getCategories,
        method: "POST",
        body: { name, type },
      }),
      invalidatesTags: [{ type: "Categories" }],
    }),

    freeTrial: builder.mutation({
      query: ({ accessToken }) => ({
        url: API_END_POINTS.freeTrial,
        method: "POST",
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }),
      invalidatesTags: [{ type: "Credits" }],
    }),

    // User management mutations
    addCredits: builder.mutation({
      query: ({ pack, accessToken }) => ({
        url: API_END_POINTS.addCredits,
        method: "POST",
        body: { pack },
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }),
      invalidatesTags: [{ type: "User" }, { type: "Credits" }],
    }),

    verifyCredits: builder.mutation({
      query: ({ session_id, accessToken }) => ({
        url: `${API_END_POINTS.verifyCredits}?session_id=${session_id}`,
        method: "GET",
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }),
      invalidatesTags: [{ type: "User" }, { type: "Credits" }],
    }),

    addSubscriptionPlan: builder.mutation({
      query: ({ tier, accessToken }) => ({
        url: API_END_POINTS.addSubscriptionPlan,
        method: "POST",
        body: { tier },
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }),
      invalidatesTags: [{ type: "User" }, { type: "Subscription" }],
    }),

    verifySubscription: builder.mutation({
      query: ({ session_id, accessToken }) => ({
        url: `${API_END_POINTS.verifySubscription}?session_id=${session_id}`,
        method: "GET",
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }),
      invalidatesTags: [{ type: "User" }, { type: "Subscription" }],
    }),
  }),

  overrideExisting: true,
});
 
export const {
  /////////////////////////////<===MUTATIONS===>//////////////////////////////
  useSignUpMutation,
  useUpdateCompanyMutation,
  useAddMenuItemMutation,
  useUpdateMenuItemMutation,
  useUpdateRecipeMutation,
  useDeleteMenuItemMutation,
  useDeleteRecipeMutation,
  useToggleMenuMutation,
  useMenuOverrideMutation,
  useAddCategoryMutation,
  useBulkMenuAddMutation,
  
  // New separate hooks for recipes component
  useAddRecipeMutation,
  useAddRecipeFromBulkMutation, // Separate hook for bulk modal
  useUpdateRecipeNewMutation,
  useDeleteRecipeNewMutation,
  useUploadRecipeDocumentMutation,
  useBulkAddIngredientsMutation,

  /////////////////////////////<===QUERIES===>////////////////////////////////
  useGetRecipesDataQuery,
  useGetRecipesDataNewQuery, // New query for recipes component
  useGetRecipesDataForBulkQuery, // Separate query for bulk modal
  useGetCategoriesQuery,
  useGetRestaurantCategoriesQuery,
  useGetMenuItemsQuery,
  useGetRestaurantsQuery,
  useGetRestaurantsPublicQuery,
  useUpdateActiveRestaurantMutation,
  useGetCategoriesWithRecipesQuery,
  useGetCreditsQuery,
  useGetUsageQuery,
  useGetFaqsQuery,
  useGetFaqsCategoriesQuery,
  useFreeTrialMutation,
  useGetUserQuery,
  useAddCreditsMutation,
  useVerifyCreditsMutation,
  useAddSubscriptionPlanMutation,
  useVerifySubscriptionMutation,
} = api;