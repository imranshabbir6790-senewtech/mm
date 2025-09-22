// Centralized credit cost configuration for MenuMind
// Adjust these values to change usage costs without modifying component logic.

export const CREDIT_COSTS = {
  fileUpload: 1,      // 1 credit per file uploaded
  websiteUpload: 5,   // 5 credits per website scrape
  chatInteraction: 1, // 1 credit per chat message
};

// Minimum starting credits a user should have available to ensure they can access chat easily
export const MIN_STARTING_CREDITS = 1000;