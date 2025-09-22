// Subscription tier definitions for MenuMind
// Each tier defines the base monthly credits included in the plan,
// the monthly subscription cost, and how many extra credits the user
// receives when they purchase an "extra credits" add-on at the plan's rate.
//
export const TIERS = {
  0: {
    name: 'Tier 0',
    monthlyCredits: 0,
    pricePerMonth: 0, // USD
    extraCreditsBundle: 100,
    extraBundlePrice: 15, // USD
  },
  1: {
    name: 'Tier 1',
    monthlyCredits: 250,
    pricePerMonth: 15, // USD
    extraCreditsBundle: 125,
    extraBundlePrice: 15, // USD
  },
  2: {
    name: 'Tier 2',
    monthlyCredits: 500,
    pricePerMonth: 30, // USD
    extraCreditsBundle: 250,
    extraBundlePrice: 15, // USD
  },
  3: {
    name: 'Tier 3',
    monthlyCredits: 1000,
    pricePerMonth: 50, // USD
    extraCreditsBundle: 500,
    extraBundlePrice: 15, // USD
  },
};

// Helper: get tier data safely
export function getTier(tierNumber) {
  return TIERS[tierNumber] || null;
}
