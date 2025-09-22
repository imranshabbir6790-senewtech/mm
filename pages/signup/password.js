import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';

export default function CreatePassword() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [organization, setOrganization] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({ password: '', confirmPassword: '' });
  const [touched, setTouched] = useState({ password: false, confirmPassword: false });
  const isError = message && /error|invalid|failed/i.test(message);

  // Validation functions
  const validatePassword = (password) => {
    if (!password) return 'Password is required';
    if (password.length < 8) return 'Password must be at least 8 characters';
    if (!/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter';
    if (!/[a-z]/.test(password)) return 'Password must contain at least one lowercase letter';
    if (!/\d/.test(password)) return 'Password must contain at least one number';
    return '';
  };

  const validateConfirmPassword = (confirmPassword) => {
    if (!confirmPassword) return 'Please confirm your password';
    if (confirmPassword !== password) return 'Passwords do not match';
    return '';
  };

  const validateForm = () => {
    const passwordError = validatePassword(password);
    const confirmPasswordError = validateConfirmPassword(confirmPassword);
    
    setErrors({
      password: passwordError,
      confirmPassword: confirmPasswordError
    });
    
    return !passwordError && !confirmPasswordError;
  };

  useEffect(() => {
    if (router.query.email) {
      setEmail(decodeURIComponent(router.query.email));
    }
    if (router.query.organization) {
      setOrganization(decodeURIComponent(router.query.organization));
    }
  }, [router.query.email, router.query.organization]);

  const handleCreatePassword = async (e) => {
    e.preventDefault();
    
    // Prevent multiple submissions
    if (loading) return;
    
    // Mark all fields as touched
    setTouched({ password: true, confirmPassword: true });
    
    // Validate form
    if (!validateForm()) {
      return;
    }
    
    setLoading(true);
    setMessage(''); // Clear any previous messages
    
    try {
      // Navigate to organization page with email parameter
      router.push(`/signup/organization?email=${encodeURIComponent(email)}`);
    } catch (error) {
      console.error('Error:', error);
      setMessage('An error occurred. Please try again.');
    }
    
    setLoading(false);
  };

  const handleBack = () => {
    // Check if user came from verify screen (existing user) or create screen (new user)
    const isExistingUser = router.query.from === 'verify';
    
    if (isExistingUser) {
      router.push(`/signup/verify?email=${encodeURIComponent(email)}`);
    } else {
      router.push(`/signup/organization?email=${encodeURIComponent(email)}`);
    }
  };

  const handlePasswordChange = (e) => {
    const value = e.target.value;
    setPassword(value);
    if (touched.password) {
      setErrors(prev => ({ ...prev, password: validatePassword(value) }));
    }
    // Also validate confirm password when password changes
    if (touched.confirmPassword) {
      setErrors(prev => ({ ...prev, confirmPassword: validateConfirmPassword(confirmPassword) }));
    }
  };

  const handleConfirmPasswordChange = (e) => {
    const value = e.target.value;
    setConfirmPassword(value);
    if (touched.confirmPassword) {
      setErrors(prev => ({ ...prev, confirmPassword: validateConfirmPassword(value) }));
    }
  };

  const handleBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    if (field === 'password') {
      setErrors(prev => ({ ...prev, password: validatePassword(password) }));
    } else if (field === 'confirmPassword') {
      setErrors(prev => ({ ...prev, confirmPassword: validateConfirmPassword(confirmPassword) }));
    }
  };

  return (
    <>
      <Head>
        <title>Menu Mind - Create Password</title>
        <meta name="description" content="Create your password for Menu Mind" />
      </Head>
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#B7EBFF] to-[#51A8FE]">
        {/* Logo and Brand Name */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-4">
            <img 
              src="/Menu-Mind-logo.png" 
              alt="MenuMind logo" 
              className="w-20 h-20 md:w-24 md:h-24"
            />
          </div>
          <h1 className="text-3xl md:text-[40px] font-bold text-gray-800 font-sans">
            MenuMind
          </h1>
        </div>

        {/* Password Creation Form */} 
        <div className="w-full max-w-sm bg-white rounded-xl shadow-2xl border border-white/30 p-8">
          <h2 className="text-gray-800 text-xl font-semibold text-center mb-2">
            Create a password.
          </h2>
          
          <p className="text-gray-600 text-sm text-center mb-6">
            Your password must contain at least 8 characters including a upper case letter, a lower case letter and a number
          </p>

          <form onSubmit={handleCreatePassword} className="space-y-4">
            <div>
              <input
                type="password"
                placeholder="password"
                value={password}
                onChange={handlePasswordChange}
                onBlur={() => handleBlur('password')}
                className={`w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  touched.password && errors.password 
                    ? 'border-red-500 focus:ring-red-500' 
                    : touched.password && !errors.password 
                    ? 'border-green-500 focus:ring-green-500' 
                    : ''
                }`}
              />
              {touched.password && errors.password && (
                <p className="mt-1 text-sm text-red-500 font-medium">
                  {errors.password}
                </p>
              )}
              {touched.password && !errors.password && password && (
                <p className="mt-1 text-sm text-green-500 font-medium">
                  ✓ Password meets requirements
                </p>
              )}
            </div>
            
            <div>
              <input
                type="password"
                placeholder="re-enter password"
                value={confirmPassword}
                onChange={handleConfirmPasswordChange}
                onBlur={() => handleBlur('confirmPassword')}
                className={`w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  touched.confirmPassword && errors.confirmPassword 
                    ? 'border-red-500 focus:ring-red-500' 
                    : touched.confirmPassword && !errors.confirmPassword 
                    ? 'border-green-500 focus:ring-green-500' 
                    : ''
                }`}
              />
              {touched.confirmPassword && errors.confirmPassword && (
                <p className="mt-1 text-sm text-red-500 font-medium">
                  {errors.confirmPassword}
                </p>
              )}
              {touched.confirmPassword && !errors.confirmPassword && confirmPassword && (
                <p className="mt-1 text-sm text-green-500 font-medium">
                  ✓ Passwords match
                </p>
              )}
            </div>

            {/* Go Button */}
            <button 
              type="submit"
              disabled={loading} 
              className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white border-none rounded-lg py-3 font-semibold text-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:from-blue-600 hover:to-purple-700 transition-all shadow-lg"
            >
              {loading ? 'Creating...' : 'Go'}
            </button>
          </form>

          {/* Error/Success Message */}
          {message && (
            <p className={`mt-4 text-center font-semibold ${isError ? 'text-red-600' : 'text-green-600'}`}>
              {message}
            </p>
          )}
        </div>

        {/* Footer Links */}
        <div className="absolute bottom-8 text-center">
          <div className="flex items-center justify-center space-x-4 text-gray-600 text-sm">
            <a 
              href="/terms" 
              className="hover:text-gray-800 transition-colors duration-200"
            >
              terms & conditions
            </a>
            <span className="text-gray-400">|</span>
            <a 
              href="/privacy" 
              className="hover:text-gray-800 transition-colors duration-200"
            >
              Privacy Policy
            </a>
          </div>
        </div>
      </div>
    </>
  );
} 