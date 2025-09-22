import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { FiAlertCircle } from 'react-icons/fi';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function BuildYourMind() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({ email: '' });
  const [touched, setTouched] = useState({ email: false });

  // Validation functions
  const validateEmail = (email) => {
    if (!email) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Please enter a valid email address';
    return '';
  };

  const validateForm = () => {
    const emailError = validateEmail(email);
    
    setErrors({
      email: emailError
    });
    
    return !emailError;
  };

  useEffect(() => {
    if (router.query.email) {
      setEmail(decodeURIComponent(router.query.email));
    }
  }, [router.query.email]);

  const handleBuildYourMind = () => {
    // Prevent multiple submissions
    if (loading) return;
    
    // Mark email as touched
    setTouched({ email: true });
    
    // Validate form
    if (!validateForm()) {
      return;
    }
    
    setLoading(true);
    router.push(`/signup/organization?email=${encodeURIComponent(email.trim())}`);
  };

  const handleBack = () => {
    router.push('/signup');
  };

  return (
    <>
      <Head>
        <title>Menu Mind - Build Your Mind</title>
        <meta name="description" content="Create your Menu Mind account" />
      </Head>
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#B7EBFF] to-[#51A8FE]">
        {/* Logo and Brand Name */}
        <div className="text-center mb-12">
          <div className="flex justify-center mb-4">
            <img 
              src="/Menu-Mind-logo.png" 
              alt="MenuMind logo" 
              className="w-20 h-20 md:w-24 md:h-24"
            />
          </div>
          <h1 className="text-3xl md:text-[40px] font-normal text-white font-sans">
            MenuMind
          </h1>
        </div>

        {/* Message Section */}
        <div className="w-full max-w-sm mb-8">
          <div className="flex items-center justify-center mb-6">
            <FiAlertCircle className="text-white text-2xl mr-3" />
            <p className="text-white text-lg">
              No organization is associated with this email address.
            </p>
          </div>
          {email && (
            <div className="bg-white/20 rounded-lg p-4 mb-4">
              <p className="text-white text-center">
                <strong>Email:</strong> {email}
              </p>
            </div>
          )}
        </div>

        {/* Build Your Mind Button */}
        <div className="w-full max-w-sm mb-8">
          <button 
            onClick={handleBuildYourMind}
            disabled={loading} 
            className="w-full bg-[#1F74F2] text-white border-none rounded-lg py-4 font-bold text-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#1F74F2]/60 transition-colors shadow-lg flex items-center justify-center"
          >
            {loading ? (
              <div className="flex items-center">
                <LoadingSpinner size="sm" color="white" />
                <span className="ml-2">Loading...</span>
              </div>
            ) : (
              'build your mind'
            )}
          </button>
        </div>

        {/* Error Message */}
        {touched.email && errors.email && (
          <p className="text-red-200 text-center font-semibold mb-4">
            {errors.email}
          </p>
        )}

        {/* Back Button */}
        {/* <button
          onClick={handleBack}
          className="text-white hover:text-blue-200 text-sm font-medium transition-colors underline cursor-pointer"
        >
          Back
        </button> */}

        {/* Footer Links */}
        <div className="absolute bottom-8 text-center">
          <div className="flex items-center justify-center space-x-4 text-white/80 text-sm">
            <a 
              href="/terms" 
              className="hover:text-white transition-colors duration-200"
            >
              terms & conditions
            </a>
            <span className="text-white/60">|</span>
            <a 
              href="/privacy" 
              className="hover:text-white transition-colors duration-200"
            >
              Privacy Policy
            </a>
          </div>
        </div>
      </div>
    </>
  );
} 