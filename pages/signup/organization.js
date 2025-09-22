import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { useUpdateCompanyMutation } from '../../services/api/Api';

export default function CreateOrganization() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({ organizationName: '' });
  const [touched, setTouched] = useState({ organizationName: false });
  const isError = message && /error|invalid|failed/i.test(message);
  
  // API mutation hook
  const [updateCompany, { isLoading: isUpdateCompanyLoading }] = useUpdateCompanyMutation();

  // Validation functions
  const validateOrganizationName = (name) => {
    if (!name.trim()) return 'Organization name is required';
    if (name.trim().length < 2) return 'Organization name must be at least 2 characters';
    if (name.trim().length > 50) return 'Organization name must be less than 50 characters';
    if (!/^[a-zA-Z0-9\s\-&.()]+$/.test(name.trim())) {
      return 'Organization name can only contain letters, numbers, spaces, hyphens, ampersands, and periods';
    }
    return '';
  };

  const validateForm = () => {
    const organizationNameError = validateOrganizationName(organizationName);
    
    setErrors({
      organizationName: organizationNameError
    });
    
    return !organizationNameError;
  };

  useEffect(() => {
    if (router.query.email) {
      setEmail(decodeURIComponent(router.query.email));
    }
    if (router.query.password) {
      setPassword(decodeURIComponent(router.query.password));
    }
  }, [router.query.email, router.query.password]);

  const handleNext = async (e) => {
    e.preventDefault();
    
    // Prevent multiple submissions
    if (loading || isUpdateCompanyLoading) return;
    
    // Mark all fields as touched
    setTouched({ organizationName: true });
    
    // Validate form
    if (!validateForm()) {
      return;
    }
    
    setLoading(true);
    setMessage(''); // Clear any previous messages
    
    try {
      // Get accessToken from localStorage
      const accessToken = localStorage.getItem('accessToken');
      
      if (!accessToken) {
        setMessage('Access token not found. Please try signing up again.');
        setLoading(false);
        return;
      }
      
      // Call updateCompany API with bearer token
      const result = await updateCompany({
        companyName: organizationName.trim(),
        accessToken: accessToken
      }).unwrap();
      
      // Handle successful response
      if (result.message && result.companyName) {
        setMessage('Organization created successfully!');
        
        // Save organization name to localStorage
        localStorage.setItem('organizationName', result.companyName);
        
        // Navigate to plans page with email and organization parameters
        setTimeout(() => {
          router.push(`/signup/plans?email=${encodeURIComponent(email)}&organization=${encodeURIComponent(result.companyName)}`);
        }, 1500);
      }
    } catch (error) {
      console.error('Error updating company:', error);
      const errorMessage = error?.data?.message || error?.message || 'Failed to create organization. Please try again.';
      setMessage(errorMessage);
    }
    
    setLoading(false);
  };

  const handleBack = () => {
    // Go back to create screen for new users
    router.push(`/signup/create?email=${encodeURIComponent(email)}`);
  };

  const handleOrganizationNameChange = (e) => {
    const value = e.target.value;
    setOrganizationName(value);
    if (touched.organizationName) {
      setErrors(prev => ({ ...prev, organizationName: validateOrganizationName(value) }));
    }
  };

  const handleBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    if (field === 'organizationName') {
      setErrors(prev => ({ ...prev, organizationName: validateOrganizationName(organizationName) }));
    }
  };

return (
    <>
      <Head>
        <title>Menu Mind - Create Organization</title>
        <meta name="description" content="Create your organization for Menu Mind" />
      </Head>
      <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50">
        <div className="w-full max-w-md">
          {/* Logo and Brand Name */}
          <div className="text-center pt-8 pb-6">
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

          {/* Organization Creation Form */}
          <div className="px-8 pb-6">
            <form onSubmit={handleNext} className="space-y-4">
              <div>
                <h2 className="text-gray-800 text-xl font-bold mb-2 text-center">
                  Build Your Organization
                </h2>
                <p className="text-gray-600 text-sm mb-4 text-center">
                  Let's start by setting up your restaurant organization
                </p>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Organization Name
                </label>
                <input
                  type="text"
                  placeholder="organization name"
                  value={organizationName}
                  onChange={handleOrganizationNameChange}
                  onBlur={() => handleBlur('organizationName')}
                  className={`w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    touched.organizationName && errors.organizationName 
                      ? 'border-red-500 focus:ring-red-500' 
                      : touched.organizationName && !errors.organizationName 
                      ? 'border-green-500 focus:ring-green-500' 
                      : ''
                  }`}
                />
                {touched.organizationName && errors.organizationName && (
                  <p className="mt-1 text-sm text-red-500 font-medium">
                    {errors.organizationName}
                  </p>
                )}
                {touched.organizationName && !errors.organizationName && organizationName && (
                  <p className="mt-1 text-sm text-green-500 font-medium">
                    ✓ Valid organization name
                  </p>
                )}
              </div>

              {/* Next Button */}
              <div className="pt-4">
                <button 
                  type="submit"
                  disabled={loading || isUpdateCompanyLoading} 
                  className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white border-none rounded-lg py-3 font-semibold text-base cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:from-blue-600 hover:to-purple-700 transition-all shadow-lg flex items-center justify-center space-x-2"
                >
                  <span>{loading || isUpdateCompanyLoading ? 'Creating...' : 'Next'}</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </form>

            {/* Error/Success Message */}
            {message && (
              <p className={`mt-4 text-center font-semibold text-sm ${isError ? 'text-red-600' : 'text-green-600'}`}>
                {message}
              </p>
            )}
          </div>

          {/* Footer Links */}
          <div className="px-8 pb-6">
            <hr className="border-gray-200 mb-4" />
            <div className="text-center">
              <p className="text-gray-600 text-sm mb-1">
                Need to create an account? 
              </p>
              <button
                onClick={handleBack}
                className="text-gray-800 hover:text-blue-600 text-sm font-medium transition-colors underline cursor-pointer"
              >
                Sign up here
              </button>
            </div>
            <div className="text-center mt-4">
              <div className="flex items-center justify-center space-x-4 text-gray-500 text-xs">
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
        </div>
      </div>
    </>
  );
}
