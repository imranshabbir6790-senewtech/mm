import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { FiCheck, FiAward } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { supabase } from '../services/supabase';
import { TIERS } from '../config/tiers';
import {
  useGetUserQuery,
  useAddCreditsMutation,
  useVerifyCreditsMutation,
  useAddSubscriptionPlanMutation,
  useVerifySubscriptionMutation
} from '../services/api/Api';

export default function ManagePlans() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState(null);
  const [accessToken, setAccessToken] = useState(null);

  // API hooks
  const { data: userData, isLoading: userLoading, refetch: refetchUser, error: userError } = useGetUserQuery(
    { userId, accessToken },
    {
      skip: !userId || !accessToken
    }
  );

  const [addCredits] = useAddCreditsMutation();
  const [verifyCredits] = useVerifyCreditsMutation();
  const [addSubscriptionPlan] = useAddSubscriptionPlanMutation();
  const [verifySubscription] = useVerifySubscriptionMutation();

  // Check authentication status and get user ID
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        const token = localStorage.getItem('accessToken');
        const storedUserId = localStorage.getItem('userId');

        console.log('Auth check:', {
          user,
          token: token ? 'Present' : 'Missing',
          storedUserId: storedUserId ? 'Present' : 'Missing',
          error
        });

        // If user has access token but not fully authenticated with Supabase yet,
        // allow them to proceed (they're in the middle of signup flow)
        if (!user && !token && !storedUserId) {
          // No user, no access token, and no stored userId, redirect to signup
          console.log('No user, token, or stored userId, redirecting to signup');
          router.push('/signup');
          return;
        }

        // Set user ID and access token for API calls
        // Priority: Supabase user ID > stored userId
        if (user?.id) {
          console.log('Setting user ID from Supabase:', user.id);
          setUserId(user.id);
          // Also store it in localStorage for consistency
          localStorage.setItem('userId', user.id);
        } else if (storedUserId) {
          console.log('Setting user ID from localStorage:', storedUserId);
          setUserId(storedUserId);
        }

        if (token) {
          console.log('Setting access token');
          setAccessToken(token);
        }
      } catch (error) {
        console.error('Auth check error:', error);
        // Fallback: try to get userId from localStorage
        const storedUserId = localStorage.getItem('userId');
        const token = localStorage.getItem('accessToken');

        if (storedUserId && token) {
          console.log('Fallback: Setting user ID from localStorage:', storedUserId);
          setUserId(storedUserId);
          setAccessToken(token);
        }
      }
    };
    checkAuth();
  }, [router]);

  // Handle Stripe session verification when returning from checkout
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const sessionId = urlParams.get('session_id');
    const type = urlParams.get('type'); // 'credits' or 'subscription'

    if (sessionId && type) {
      const verifySession = async () => {
        try {
          if (type === 'credits') {
            await verifyCredits({ session_id: sessionId, accessToken }).unwrap();
            toast.success('Credits purchased successfully!');
          } else if (type === 'subscription') {
            await verifySubscription({ session_id: sessionId, accessToken }).unwrap();
            toast.success('Subscription updated successfully!');
          }

          // Refetch user data to get updated information
          refetchUser();

          // Clean up URL parameters
          window.history.replaceState({}, document.title, window.location.pathname);
        } catch (error) {
          console.error('Verification error:', error);
          toast.error('Failed to verify payment. Please contact support.');
        }
      };

      verifySession();
    }
  }, [verifyCredits, verifySubscription, refetchUser, accessToken]);

  // Debug logging
  useEffect(() => {
    console.log('Manage Plans Debug:', {
      userId,
      accessToken: accessToken ? 'Present' : 'Missing',
      userData,
      userLoading,
      userError
    });

    // Additional debugging for API call
    if (userId && accessToken) {
      console.log('Making getUser API call with:', {
        userId,
        accessToken: accessToken.substring(0, 20) + '...',
        url: `/api/user/${userId}`
      });
    }
  }, [userId, accessToken, userData, userLoading, userError]);

  // Helper function to get current plan info from user data
  const getCurrentPlanInfo = () => {
    if (!userData) return null;

    const tier = userData.tier;
    const tierNumber = parseInt(tier.replace('Tier ', ''));

    return {
      name: tierNumber === 0 ? 'Free Plan' : tierNumber === 1 ? 'Essential' : tierNumber === 2 ? 'Pro' : tierNumber === 3 ? 'Enterprise' : 'Unknown',
      price: tierNumber === 0 ? 'Free' : `$${TIERS[tierNumber]?.pricePerMonth || 0}`,
      billing: tierNumber === 0 ? '' : 'per month / per location',
      nextBilling: userData.subscription_status ? 'Next billing date' : 'No active subscription',
      questionsRemaining: userData.credits_remaining || 0,
      totalQuestions: tierNumber === 0 ? 0 : tierNumber === 1 ? 250 : tierNumber === 2 ? 500 : tierNumber === 3 ? 1000 : 'Unknown',
      status: userData.subscription_status || 'Active'
    };
  };

  const getSubscriptionPlans = () => {
    // Always show plans, but determine current tier from user data if available
    const currentTier = userData ? parseInt(userData.tier.replace('Tier ', '')) : 0;

    return [
      {
        id: 1,
        name: 'Essential',
        price: `$${TIERS[1].pricePerMonth}`,
        billing: 'per month / per location',
        description: 'Best for small cafés or single-location restaurants',
        features: [
          `Answer up to ${TIERS[1].monthlyCredits} staff questions/month`,
          'Simple dashboard for quick updates',
          'Menu upload & instant setup',
          'Boost staff confidence in days, not weeks'
        ],
        buttonText: currentTier === 1 ? 'Current Plan' : currentTier > 1 ? 'Downgrade to Essential' : 'Upgrade to Essential',
        isCurrent: currentTier === 1,
        tier: 0
      },
      {
        id: 2,
        name: 'Pro',
        price: `$${TIERS[2].pricePerMonth}`,
        billing: 'per month / per location',
        description: 'Best for busy restaurants with complex menus',
        features: [
          `${TIERS[2].monthlyCredits} staff questions/month`,
          'Advanced stats & trends',
          'Multilingual support (3 languages)',
          'Team notes for specials & promotions',
          'Increase upsells & reduce training time by up to 50%'
        ],
        buttonText: currentTier === 2 ? 'Current Plan' : currentTier > 2 ? 'Downgrade to Pro' : 'Upgrade to Pro',
        isCurrent: currentTier === 2,
        tier: 1
      },
      {
        id: 3,
        name: 'Enterprise',
        price: `$${TIERS[3].pricePerMonth}`,
        billing: 'per month / per location',
        description: 'Best for multi-location chains',
        features: [
          `${TIERS[3].monthlyCredits} staff questions/month`,
          'POS & ordering system integration',
          'Multi-language coverage',
          'Centralized analytics dashboard',
          'Consistent guest experience across all locations'
        ],
        buttonText: currentTier === 3 ? 'Current Plan' : currentTier > 3 ? 'Downgrade to Enterprise' : 'Upgrade to Enterprise',
        isCurrent: currentTier === 3,
        tier: 2
      }
    ];
  };

  const creditPackages = [
    {
      id: 1,
      name: '100 Credits',
      price: '$9.99',
      description: 'Perfect for trying out premium features',
      totalCredits: 100,
      bonusCredits: 0,
      savings: 0,
      isPopular: false,
      packSize: '100' // Base pack size for API
    },
    {
      id: 2,
      name: '500 Credits',
      price: '$39.99',
      description: 'Most popular choice for active users',
      totalCredits: 550,
      bonusCredits: 50,
      savings: 5.00,
      isPopular: true,
      packSize: '500' // Base pack size for API
    },
    {
      id: 3,
      name: '1,000 Credits',
      price: '$69.99',
      description: 'Best value for heavy usage',
      totalCredits: 1150,
      bonusCredits: 150,
      savings: 15.00,
      isPopular: false,
      packSize: '1000' // Base pack size for API
    },
    {
      id: 4,
      name: '2,500 Credits',
      price: '$149.99',
      description: 'Maximum credits for large operations',
      totalCredits: 3000,
      bonusCredits: 500,
      savings: 50.00,
      isPopular: false,
      packSize: '2500' // Base pack size for API
    }
  ];

  const handlePlanAction = async (plan) => {
    setLoading(true);

    try {
      if (plan.isCurrent) {
        toast.info('This is your current plan');
        setLoading(false);
        return;
      }


      // Check if user is authenticated
      if (!accessToken) {
        toast.error('Please log in to change your subscription plan');
        setLoading(false);
        return;
      }

      // Handle plan changes with Stripe
      toast.info(`Processing ${plan.buttonText}...`);

      console.log('Sending subscription plan request:', { tier: plan.tier, accessToken: accessToken ? 'Present' : 'Missing' });

      const result = await addSubscriptionPlan({ tier: plan.tier, accessToken }).unwrap();

      if (result.success && result.url) {
        // Add type parameter to the redirect URL for verification
        const url = new URL(result.url);
        const returnUrl = new URL(window.location.href);
        returnUrl.searchParams.set('type', 'subscription');
        url.searchParams.set('return_url', returnUrl.toString());

        // Redirect to Stripe checkout
        window.location.href = url.toString();
      } else {
        toast.error('Failed to initiate subscription change');
      }

    } catch (error) {
      console.error('Subscription plan error:', error);
      console.error('Error details:', error?.data || error?.message);
      toast.error(`Failed to process plan change: ${error?.data?.error || error?.message || 'Unknown error'}`);
    }

    setLoading(false);
  };

  const handleCreditPurchase = async (creditPackage) => {
    setLoading(true);

    try {
      // Check if user is authenticated
      if (!accessToken) {
        toast.error('Please log in to purchase credits');
        setLoading(false);
        return;
      }

      // Handle credit purchase with Stripe
      toast.info(`Processing purchase of ${creditPackage.name}...`);

      const result = await addCredits({ pack: creditPackage.packSize, accessToken }).unwrap();

      if (result.success && result.url) {
        // Add type parameter to the redirect URL for verification
        const url = new URL(result.url);
        const returnUrl = new URL(window.location.href);
        returnUrl.searchParams.set('type', 'credits');
        url.searchParams.set('return_url', returnUrl.toString());

        // Redirect to Stripe checkout
        window.location.href = url.toString();
      } else {
        toast.error('Failed to initiate credit purchase');
      }

    } catch (error) {
      console.error('Error:', error);
      toast.error('Failed to purchase credits');
    }

    setLoading(false);
  };

  const handleBack = () => {
    router.back();
  };

  const handleContactSupport = () => {
    toast.info('Opening support contact...');
  };

  return (
    <>
      <Head>
        <title>MenuMind - Manage Your Plan & Credits</title>
        <meta name="description" content="Manage your MenuMind subscription and credits" />
      </Head>

      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-white shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-6">
              {/* Logo */}
              <div className="flex items-center">
                <img
                  src="/Menu-Mind-logo.png"
                  alt="MenuMind logo"
                  className="w-8 h-8 mr-3"
                />
                <span className="text-xl font-bold text-gray-800">MenuMind</span>
              </div>

              {/* Back Button */}
              <button
                onClick={handleBack}
                className="text-gray-600 hover:text-gray-800 text-sm font-medium transition-colors"
              >
                ← Back
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Page Title */}
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-800 mb-4">
              Manage Your Plan & Credits
            </h1>
            <p className="text-xl text-gray-600">
              Upgrade, downgrade, or add credits to your account to get the most out of MenuMind
            </p>
          </div>

          {/* Current Plan Section */}
          <div className="mb-16">
            {userLoading ? (
              <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl p-8 text-white relative overflow-hidden">
                <div className="animate-pulse">
                  <div className="h-4 bg-white/20 rounded w-32 mb-4"></div>
                  <div className="h-8 bg-white/20 rounded w-48 mb-2"></div>
                  <div className="h-4 bg-white/20 rounded w-64 mb-6"></div>
                  <div className="flex justify-between items-center">
                    <div className="h-4 bg-white/20 rounded w-48"></div>
                    <div className="h-8 bg-white/20 rounded w-20"></div>
                  </div>
                </div>
              </div>
            ) : userError ? (
              <div className="bg-red-100 border border-red-400 rounded-2xl p-8 text-center">
                <p className="text-red-600 mb-2">Error loading plan information</p>
                <p className="text-red-500 text-sm">
                  {userError?.data?.error || userError?.message || 'Please try refreshing the page'}
                </p>
                <button
                  onClick={() => refetchUser()}
                  className="mt-4 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors"
                >
                  Retry
                </button>
              </div>
            ) : userData ? (
              <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl p-8 text-white relative overflow-hidden">
                <div className="relative z-10">
                  <div className="flex items-center mb-4">
                    <FiAward className="w-5 h-5 mr-2" />
                    <span className="text-2xl font-medium">Your Current Plan</span>
                  </div>

                  {(() => {
                    const currentPlan = getCurrentPlanInfo();
                    return (
                      <>
                        <h2 className="text-3xl font-bold mb-2">{currentPlan.name}</h2>
                        <p className="text-lg mb-6">
                          {currentPlan.price} {currentPlan.billing} • {currentPlan.nextBilling}
                        </p>

                        <div className="flex justify-between items-center">
                          <div>
                            <p className="text-sm opacity-90">
                              Credits remaining: {currentPlan.questionsRemaining}
                              {currentPlan.totalQuestions !== 'Unlimited' && `/${currentPlan.totalQuestions}`}
                            </p>
                          </div>
                          <div className="px-4 py-1 rounded-full bg-[#52357B] text-white">
                            <span className="text-sm font-normal">{currentPlan.status}</span>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            ) : (
              <div className="bg-gray-200 rounded-2xl p-8 text-center">
                <p className="text-gray-600 mb-2">Unable to load plan information</p>
                <p className="text-gray-500 text-sm">
                  {!userId ? 'User ID not found' : !accessToken ? 'Access token not found' : 'Unknown error'}
                </p>
                <button
                  onClick={() => window.location.reload()}
                  className="mt-4 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Refresh Page
                </button>
              </div>
            )}
          </div>

          {/* Subscription Plans Section */}
          <div className="mb-16">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-800 mb-4">Subscription Plans</h2>
              <p className="text-lg text-gray-600">
                Choose the plan that fits your restaurant's needs
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {getSubscriptionPlans().map((plan) => (
                <div key={plan.id} className={`relative bg-white rounded-2xl shadow-lg p-6 border-2 transition-all duration-200 ${plan.name === 'Pro'
                    ? 'border-green-500 shadow-green-100'
                    : plan.isCurrent
                      ? 'border-green-500 shadow-green-100'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}>
                  {/* Current Plan Badge */}
                  {plan.isCurrent && (
                    <div className="absolute -top-3 right-4 bg-green-500 text-white px-3 py-1 rounded-full text-xs font-medium">
                      ✓ Current Plan
                    </div>
                  )}

                  <div className="text-center mb-6">
                    <h3 className="text-2xl font-bold text-gray-800 mb-2">{plan.name}</h3>
                    <div className="mb-2">
                      <span className="text-4xl font-bold text-gray-800">{plan.price}</span>
                      {plan.billing && (
                        <span className="text-gray-600 ml-2">{plan.billing}</span>
                      )}
                    </div>
                    <p className="text-gray-600 text-sm">{plan.description}</p>
                  </div>

                  <div className="space-y-3 mb-6">
                    {plan.features.map((feature, index) => (
                      <div key={index} className="flex items-start">
                        <FiCheck className="text-green-500 mr-3 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-700 text-sm">{feature}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => handlePlanAction(plan)}
                    disabled={loading || plan.isCurrent}
                    className={`w-full py-3 px-4 rounded-lg font-semibold transition-colors ${plan.name === 'Pro'
                        ? plan.isCurrent
                          ? 'bg-green-500 text-white cursor-not-allowed'
                          : 'bg-green-500 text-white hover:bg-green-600'
                        : plan.isCurrent
                          ? 'bg-green-100 text-green-700 cursor-not-allowed'
                          : 'bg-gray-700 text-white hover:bg-gray-600'
                      }`}
                  >
                    {plan.buttonText}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Credit Packages Section */}
          <div className="mb-16">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-800 mb-4">Credit Packages</h2>
              <p className="text-lg text-gray-600">
                Add credits to your account for premium features
              </p>
            </div>

            <div className="grid md:grid-cols-4 gap-6">
              {creditPackages.map((pkg) => (
                <div key={pkg.id} className={`relative bg-white rounded-2xl shadow-lg p-6 border-2 transition-all duration-200 ${pkg.isPopular
                    ? 'border-purple-400'
                    : 'border-gray-200 hover:border-gray-300'
                  }`}>
                  {/* Popular Badge */}
                  {pkg.isPopular && (
                    <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-purple-500 text-white px-3 py-1 rounded-full text-xs font-medium">
                      ⚡ Popular
                    </div>
                  )}

                  <div className="text-center mb-6">
                    <h3 className="text-xl font-bold text-gray-800 mb-2">
                      ⚡ {pkg.name}
                    </h3>
                    {pkg.bonusCredits > 0 && (
                      <p className="text-green-600 text-sm font-medium mb-2">
                        +{pkg.bonusCredits} Bonus Credits
                      </p>
                    )}
                    <div className="mb-2">
                      <span className="text-3xl font-bold text-gray-800">{pkg.price}</span>
                    </div>
                    <p className="text-gray-600 text-sm mb-2">{pkg.description}</p>
                    <div className="text-sm text-gray-700">
                      <p>Total: {pkg.totalCredits} credits</p>
                      {pkg.savings > 0 && (
                        <p className="text-green-600 font-medium">
                          Save ${pkg.savings.toFixed(2)} with bonus credits!
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleCreditPurchase(pkg)}
                    disabled={loading}
                    className={`w-full py-3 px-4 rounded-lg font-semibold transition-colors ${pkg.isPopular
                        ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700'
                        : 'bg-gray-700 text-white hover:bg-gray-600'
                      }`}
                  >
                    Purchase Credits
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Need Help Choosing Section */}
          <div className="text-center">
            <div className="bg-white rounded-2xl shadow-lg p-8 border border-gray-200 max-w-2xl mx-auto">
              <h3 className="text-2xl font-bold text-gray-800 mb-4">
                Need Help Choosing?
              </h3>
              <p className="text-gray-600 mb-6">
                Not sure which plan or credit package is right for you? Our team is here to help you make the best choice for your restaurant.
              </p>
              <button
                onClick={handleContactSupport}
                className="bg-gray-700 text-white px-8 py-3 rounded-lg font-semibold hover:bg-gray-600 transition-colors"
              >
                Contact Support
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
