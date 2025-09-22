import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { supabase } from '../../services/supabase';
import { FiMapPin } from 'react-icons/fi';

export default function VerifyUser() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({ verification: '' });
  const [touched, setTouched] = useState({ verification: false });

  // Validation functions
  const validateEmail = (email) => {
    if (!email) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Please enter a valid email address';
    return '';
  };

  const validateForm = () => {
    const emailError = validateEmail(email);
    
    setErrors({
      verification: emailError
    });
    
    return !emailError;
  };

  useEffect(() => {
    if (router.query.email) {
      setEmail(decodeURIComponent(router.query.email));
    }
  }, [router.query.email]);

  const handleThisIsMe = async () => {
    // Prevent multiple submissions
    if (loading) return;
    
    // Mark verification as touched
    setTouched({ verification: true });
    
    // Validate form
    if (!validateForm()) {
      return;
    }
    
    setLoading(true);
    setMessage(''); // Clear any previous messages
    
    try {
      // Redirect to password screen for existing users
      router.push(`/signup/password?email=${encodeURIComponent(email)}&from=verify`);
    } catch (error) {
      console.error('Error:', error);
      setMessage('An error occurred. Please try again.');
      setErrors({ verification: 'Verification failed. Please try again.' });
    }
    
    setLoading(false);
  };

  const handleBack = () => {
    router.push('/signup');
  };

  return (
    <>
      <Head>
        <title>Menu Mind - Verify Account</title>
        <meta name="description" content="Verify your Menu Mind account" />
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

        {/* User Info Section */}
        <div className="w-full max-w-sm mb-8">
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 text-center">
            <div className="flex items-center justify-center mb-4">
              <FiMapPin className="text-white text-2xl mr-3" />
              <div className="text-left">
                <p className="text-white font-medium">Restaurant name</p>
                <p className="text-white/80 text-sm">Location name</p>
              </div>
            </div>
            {email && (
              <div className="mt-4 p-3 bg-white/20 rounded-lg">
                <p className="text-white text-sm">
                  <strong>Email:</strong> {email}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* This is Me Button */}
        <div className="w-full max-w-sm mb-8">
          <button 
            onClick={handleThisIsMe}
            disabled={loading} 
            className="w-full bg-black text-white border-none rounded-lg py-4 font-bold text-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-800 transition-colors shadow-lg"
          >
            {loading ? 'Verifying...' : 'this is me'}
          </button>
        </div>

        {/* Error Message */}
        {touched.verification && errors.verification && (
          <p className="text-red-200 text-center font-semibold mb-4">
            {errors.verification}
          </p>
        )}
        {message && (
          <p className="text-red-200 text-center font-semibold mb-4">
            {message}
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