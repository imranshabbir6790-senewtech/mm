import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { FiCheck } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { supabase } from '../../services/supabase';
import { TIERS } from '../../config/tiers';
import { useFreeTrialMutation } from '../../services/api/Api';

export default function SelectPlan() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organization, setOrganization] = useState('');
  const [selectedPlan, setSelectedPlan] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({ plan: '' });
  const [touched, setTouched] = useState({ plan: false });
  const [freeTrial, { isLoading: isFreeTrialLoading }] = useFreeTrialMutation();

  // Validation functions
  const validatePlan = (planId) => {
    if (!planId && planId !== 0) return 'Please select a plan to continue';
    return '';
  };

  const validateForm = () => {
    const planError = validatePlan(selectedPlan);
    
    setErrors({
      plan: planError
    });
    
    return !planError;
  };

  useEffect(() => {
    if (router.query.email) {
      setEmail(decodeURIComponent(router.query.email));
    }
    if (router.query.password) {
      setPassword(decodeURIComponent(router.query.password));
    }
    if (router.query.organization) {
      const orgName = decodeURIComponent(router.query.organization);
      setOrganization(orgName);
      // Save to localStorage to maintain consistency
      localStorage.setItem('organizationName', orgName);
    }
  }, [router.query.email, router.query.password, router.query.organization]);

  // Check authentication status - but be lenient for signup flow
  useEffect(() => {
    const checkAuth = async () => {
      const { data: { user }, error } = await supabase.auth.getUser();
      const accessToken = localStorage.getItem('accessToken');
      
      // If user has access token but not fully authenticated with Supabase yet,
      // allow them to proceed (they're in the middle of signup flow)
      if (!user && !accessToken) {
        // No user and no access token, redirect to signup
        router.push('/signup');
      }
      // If they have access token, they can proceed even if Supabase auth isn't complete yet
    };
    checkAuth();
  }, [router]);

  // Convert TIERS to the format needed for signup UI
  const plans = [
    {
      id: 0,
      name: 'Free Trial',
      price: '$0',
      billing: '14 days free',
      features: [
        '100 credits to get started',
        'Full access to all features',
        'Basic usage dashboard',
        '1 language support',
        '1 Admin Account'
      ],
      buttonText: 'Start Free Trial',
      tierNumber: 0
    },
    {
      id: 1, 
      name: 'Essential',
      price: `$${TIERS[1].pricePerMonth}`,
      billing: 'per month / per location',
      features: [
        `${TIERS[1].monthlyCredits} credits / month`,
        'Basic usage dashboard',
        '1 language',
        'Up to 3 Admin Accounts'
      ],
      buttonText: 'Select Plan',
      tierNumber: 1
    },
    {
      id: 2,
      name: 'Pro',
      price: `$${TIERS[2].pricePerMonth}`,
      billing: 'per month / per location',
      features: [
        `${TIERS[2].monthlyCredits} credits / month`,
        'Advance Analytics',
        'Multilingual Support (3)',
        'Team Roles & Permissions'
      ],
      buttonText: 'Select Plan',
      tierNumber: 2
    },
    {
      id: 3,
      name: 'Enterprise',
      price: 'Custom',
      billing: '',
      features: [
        `${TIERS[3].monthlyCredits}+ credits / month`,
        'Corporate-Wide Analytics Suite',
        'Multilingual Support',
        'Benchmarking Across Locations'
      ],
      buttonText: 'Contact Sales',
      tierNumber: 3
    }
  ];

  const handleSelectPlan = async (plan) => {
    // Prevent multiple submissions
    if (loading || isFreeTrialLoading) return;
    
    setSelectedPlan(plan.id);
    setTouched({ plan: true });
    
    // Validate the selection
    const planError = validatePlan(plan.id);
    setErrors({ plan: planError });
    
    if (planError) {
      return;
    }
    
    setLoading(true);
    
    try {
      // For free tier (tier 0), call free trial API and navigate to dashboard
      if (plan.tierNumber === 0) {
        try {
          // Get access token from localStorage
          const accessToken = localStorage.getItem('accessToken');
          
          if (!accessToken) {
            toast.error('Authentication token not found. Please sign up again.');
            router.push('/signup');
            return;
          }
          
          const result = await freeTrial({ accessToken }).unwrap();
          console.log('Free trial credits added:', result);
          
          // Show success message
          toast.success(`Free trial activated! You received ${result.credits} credits.`);
          
          // Check if user is authenticated with Supabase, if not, redirect to login
          const { data: { user }, error: authError } = await supabase.auth.getUser();
          
          if (authError || !user) {
            toast.info('Please sign in to access your dashboard.');
            setTimeout(() => {
              router.push('/login');
            }, 1500);
            return;
          }
          
          // Navigate to dashboard after a short delay to show the toast
          setTimeout(() => {
            router.push('/dashboard');
          }, 1500);
        } catch (error) {
          console.error('Free trial error:', error);
          toast.error('Failed to activate free trial. Please try again.');
        }
      } else {
        // For paid tiers, redirect to payment
        // Store signup data in localStorage to retrieve after payment
        localStorage.setItem('signupData', JSON.stringify({
          email,
          password,
          organization,
          plan: plan.tierNumber
        }));
        
        // Call the payment API to get checkout URL
        const res = await fetch('/api/createCheckoutSession', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ 
            tier: plan.tierNumber,
            email: email,
            isSignup: true
          }),
        });
        
        const data = await res.json();
        if (res.ok && data.url) {
          window.location.href = data.url;
        } else {
          alert(data.error || 'Could not start checkout');
        }
      }
    } catch (error) {
      console.error('Error:', error);
      alert('Network error starting checkout');
    }
    
    setLoading(false);
  };

  const handleComparePlans = () => {
    // Navigate to manage plans page
    router.push('/manage-plans');
  };

  const handleBack = () => {
    if (password) {
      // User has password, go back to password screen
      router.push(`/signup/password?email=${encodeURIComponent(email)}&from=verify`);
    } else {
      // New user, go back to organization screen
      router.push(`/signup/organization?email=${encodeURIComponent(email)}`);
    }
  };

  return (
    <> 
      <Head>
        <title>Menu Mind - Choose Your Plan</title>
        <meta name="description" content="Select your Menu Mind plan" />
      </Head>
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gray-50">
        {/* Back Button - Top Left */}
        <div className="absolute top-8 left-8">
          <button
            onClick={handleBack}
            className="text-gray-600 hover:text-gray-800 text-sm font-medium transition-colors underline cursor-pointer"
          >
            ← Back
          </button>
        </div>

        {/* Logo and Brand Name */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <img 
              src="/Menu-Mind-logo.png" 
              alt="MenuMind logo" 
              className="w-16 h-16"
            />
          </div>
          <h1 className="text-3xl font-bold text-gray-800">
            MenuMind
          </h1>
        </div>

        {/* Main Heading */}
        <div className="text-center mb-8">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">
            Choose Your Plan
          </h2>
          <p className="text-gray-600 text-lg">
            Find what option best fits your restaurant's needs
          </p>
        </div>

        {/* Plans Grid */}
        <div className="w-full max-w-6xl mb-8">
          {/* Desktop Grid */}
          <div className="hidden md:grid md:grid-cols-4 gap-4">
            {plans.map((plan) => (
              <div key={plan.id} className={`relative bg-white rounded-3xl shadow-lg p-6 flex flex-col h-full transition-all duration-200 ${
                plan.name === 'Pro' 
                  ? 'p-[2px] bg-gradient-to-r from-blue-500 to-purple-600' 
                  : plan.name === 'Free Trial'
                    ? 'p-[2px] bg-gradient-to-r from-green-500 to-emerald-600'
                    : selectedPlan === plan.id 
                      ? 'ring-4 ring-blue-500 scale-105 border border-gray-200' 
                      : 'hover:scale-105 border border-gray-200'
              }`}>
                {/* Most Popular Badge for Pro Plan */}
                {plan.name === 'Pro' && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-blue-500 to-purple-600 text-white px-3 py-1 rounded-full text-xs font-medium flex items-center space-x-1">
                    <span>✩</span>
                    <span>Most Popular</span>
                  </div>
                )}
                
                {/* Free Trial Badge */}
                {plan.name === 'Free Trial' && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-green-500 to-emerald-600 text-white px-3 py-1 rounded-full text-xs font-medium flex items-center space-x-1">
                    <span>🎉</span>
                    <span>Free Trial</span>
                  </div>
                )}
                
                <div className={`${plan.name === 'Pro' || plan.name === 'Free Trial' ? 'bg-white rounded-3xl p-6 flex flex-col h-full' : ''}`}>
                  <div className="text-center mb-6">
                    <h3 className="text-xl font-bold text-gray-800 mb-2">{plan.name}</h3>
                    <div className="mb-2">
                      <span className="text-3xl font-bold text-gray-800">
                        {plan.price}
                      </span>
                    </div>
                    {plan.billing && (
                      <p className="text-gray-600 text-sm">{plan.billing}</p>
                    )}
                  </div>

                  <div className="space-y-3 mb-6 flex-grow">
                    {plan.features.map((feature, index) => (
                      <div key={index} className="flex items-center">
                        <FiCheck className="text-green-500 mr-3 flex-shrink-0" />
                        <span className="text-gray-700 text-sm">{feature}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-auto">
                    <button
                      onClick={() => handleSelectPlan(plan)}
                      disabled={loading || isFreeTrialLoading}
                      className={`w-full border-none rounded-lg py-3 font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                        plan.name === 'Pro' 
                          ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700' 
                          : plan.name === 'Free Trial'
                            ? 'bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:from-green-600 hover:to-emerald-700'
                            : 'bg-gray-700 text-white hover:bg-gray-600'
                      }`}
                    >
                      {(loading || isFreeTrialLoading) && selectedPlan === plan.id ? 'Processing...' : plan.buttonText}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Mobile Carousel */}
          <div className="md:hidden">
            <div className="relative">
              <div className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide px-4">
                {plans.map((plan, index) => (
                  <div key={plan.id} className="flex-shrink-0 w-80 snap-center mx-2">
                    <div className={`relative bg-white rounded-3xl shadow-lg p-6 h-full transition-all duration-200 ${
                      plan.name === 'Pro' 
                        ? 'p-[2px] bg-gradient-to-r from-blue-500 to-purple-600' 
                        : plan.name === 'Free Trial'
                          ? 'p-[2px] bg-gradient-to-r from-green-500 to-emerald-600'
                          : selectedPlan === plan.id 
                            ? 'ring-4 ring-blue-500 scale-105 border border-gray-200' 
                            : 'hover:scale-105 border border-gray-200'
                    }`}>
                      {/* Most Popular Badge for Pro Plan */}
                      {plan.name === 'Pro' && (
                        <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-blue-500 to-purple-600 text-white px-3 py-1 rounded-full text-xs font-medium flex items-center space-x-1">
                          <span>✩</span>
                          <span>Most Popular</span>
                        </div>
                      )}
                      
                      {/* Free Trial Badge */}
                      {plan.name === 'Free Trial' && (
                        <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-green-500 to-emerald-600 text-white px-3 py-1 rounded-full text-xs font-medium flex items-center space-x-1">
                          <span>🎉</span>
                          <span>Free Trial</span>
                        </div>
                      )}
                      
                      <div className={`${plan.name === 'Pro' || plan.name === 'Free Trial' ? 'bg-white rounded-3xl p-6 h-full' : ''}`}>
                        <div className="text-center mb-6">
                          <h3 className="text-xl font-bold text-gray-800 mb-2">{plan.name}</h3>
                          <div className="mb-2">
                            <span className="text-3xl font-bold text-gray-800">
                              {plan.price}
                            </span>
                          </div>
                          {plan.billing && (
                            <p className="text-gray-600 text-sm">{plan.billing}</p>
                          )}
                        </div>

                        <div className="space-y-3 mb-6">
                          {plan.features.map((feature, index) => (
                            <div key={index} className="flex items-center">
                              <FiCheck className="text-green-500 mr-3 flex-shrink-0" />
                              <span className="text-gray-700 text-sm">{feature}</span>
                            </div>
                          ))}
                        </div>

                        <button
                          onClick={() => handleSelectPlan(plan)}
                          disabled={loading || isFreeTrialLoading}
                          className={`w-full border-none rounded-lg py-3 font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                            plan.name === 'Pro' 
                              ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700' 
                              : plan.name === 'Free Trial'
                                ? 'bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:from-green-600 hover:to-emerald-700'
                                : 'bg-gray-700 text-white hover:bg-gray-600'
                          }`}
                        >
                          {(loading || isFreeTrialLoading) && selectedPlan === plan.id ? 'Processing...' : plan.buttonText}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              {/* Carousel Indicators */}
              <div className="flex justify-center mt-6 space-x-2">
                {plans.map((_, index) => (
                  <div
                    key={index}
                    className="w-2 h-2 bg-gray-400 rounded-full cursor-pointer hover:bg-gray-600 transition-colors"
                    onClick={() => {
                      const container = document.querySelector('.overflow-x-auto');
                      if (container) {
                        container.scrollTo({
                          left: index * (320 + 16), // 320px card width + 16px margin
                          behavior: 'smooth'
                        });
                      }
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Need Help Choosing Section */}
        <div className="w-full max-w-2xl mb-8">
          <div className="bg-white rounded-3xl shadow-lg p-6 border border-gray-200">
            <h3 className="text-xl font-bold text-gray-800 mb-3 text-center">
              Need Help Choosing?
            </h3>
            <p className="text-gray-600 text-sm mb-4 text-center">
              Not sure which plan or credit package is right for you? Our team is here to help you make the best choice for your restaurant.
            </p>
            <div className="text-center">
              <button className="bg-gray-700 text-white border-none rounded-lg py-3 px-6 font-semibold text-sm cursor-pointer hover:bg-gray-600 transition-colors">
                Contact Support
              </button>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {touched.plan && errors.plan && (
          <p className="text-red-600 text-center font-semibold mb-4">
            {errors.plan}
          </p>
        )}

        {/* Compare Plans Link */}
        <div className="text-center mb-8">
          <button
            // onClick={handleComparePlans}
            className="text-blue-600 hover:text-blue-700 text-md font-semibold transition-colors cursor-pointer"
          >
            Manage Plans
          </button>
        </div>

        {/* Footer Links */}
        <div className="mt-auto pt-8 text-center">
          <div className="flex items-center justify-center space-x-4 text-gray-500 text-sm">
            <a 
              href="/terms" 
              className="hover:text-gray-700 transition-colors duration-200"
            >
              terms & conditions
            </a>
            <span className="text-gray-400">|</span>
            <a 
              href="/privacy" 
              className="hover:text-gray-700 transition-colors duration-200"
            >
              Privacy Policy
            </a>
          </div>
        </div>
      </div>

      {/* Custom styles for mobile carousel */}
      <style jsx>{`
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </>
  );
} 