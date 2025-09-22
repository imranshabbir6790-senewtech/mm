import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { toast } from "react-toastify";
import Head from "next/head";
import { supabase } from "../services/supabase";
import LoadingSpinner from "../components/LoadingSpinner";
import { useSignUpMutation } from "../services/api/Api";

export default function Signup() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [errors, setErrors] = useState({ name: "", email: "", password: "", confirmPassword: "", companyName: "" });
  const [touched, setTouched] = useState({ name: false, email: false, password: false, confirmPassword: false, companyName: false });
  const isError = message && /error|invalid|failed/i.test(message);
  
  // API mutation hook
  const [signUp, { isLoading: isSignUpLoading }] = useSignUpMutation();

  // Validation functions
  const validateName = (name) => {
    if (!name) return "Name is required";
    if (name.trim().length < 2) return "Name must be at least 2 characters";
    if (name.trim().length > 50) return "Name must be less than 50 characters";
    if (!/^[a-zA-Z\s]+$/.test(name.trim())) return "Name can only contain letters and spaces";
    return "";
  };

  const validateEmail = (email) => {
    if (!email) return "Email address is required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return "Please enter a valid email address";
    if (email.length > 254) return "Email address is too long";
    return "";
  };

  const validatePassword = (password) => {
    if (!password) return "Password is required";
    if (password.length < 8) return "Password must be at least 8 characters";
    if (!/[A-Z]/.test(password)) return "Password must contain at least one uppercase letter";
    if (!/[a-z]/.test(password)) return "Password must contain at least one lowercase letter";
    if (!/\d/.test(password)) return "Password must contain at least one number";
    return "";
  };

  const validateConfirmPassword = (confirmPassword) => {
    if (!confirmPassword) return "Please confirm your password";
    if (confirmPassword !== password) return "Passwords do not match";
    return "";
  };

  const validateCompanyName = (companyName) => {
    if (companyName && companyName.trim().length > 0) {
      if (companyName.trim().length < 2) return "Company name must be at least 2 characters";
      if (companyName.trim().length > 50) return "Company name must be less than 50 characters";
      if (!/^[a-zA-Z0-9\s\-&.()]+$/.test(companyName.trim())) {
        return "Company name can only contain letters, numbers, spaces, hyphens, ampersands, and periods";
      }
    }
    return "";
  };

  const validateForm = () => {
    const nameError = validateName(name);
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    const confirmPasswordError = validateConfirmPassword(confirmPassword);
    const companyNameError = validateCompanyName(companyName);

    setErrors({
      name: nameError,
      email: emailError,
      password: passwordError,
      confirmPassword: confirmPasswordError,
      companyName: companyNameError
    });

    return !nameError && !emailError && !passwordError && !confirmPasswordError && !companyNameError;
  };

  // Check if user is already logged in
  useEffect(() => {
    const checkAuth = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        // User is already logged in, redirect to dashboard
        router.push("/dashboard");
      } else {
        setCheckingAuth(false);
      }
    };
    checkAuth();
  }, [router]);

  const handleNext = async (e) => {
    e.preventDefault();

    // Prevent multiple submissions
    if (loading || isSignUpLoading) return;

    // Mark all fields as touched
    setTouched({ name: true, email: true, password: true, confirmPassword: true, companyName: true });

    // Validate form
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setMessage(""); // Clear any previous messages

    try {
      // Call the signup API
      const result = await signUp({
        name: name.trim(),
        email: email.trim(),
        password: password,
        companyName: companyName.trim() || undefined
      }).unwrap();

      // Handle successful signup
      if (result.message && result.userId) {
        setMessage(result.message);
        toast.success(result.message);
        
        // Store user data in localStorage if needed
        if (result.credits) {
          localStorage.setItem('userCredits', result.credits);
        }
        
        // Store accessToken and userId for later use
        if (result.accessToken) {
          localStorage.setItem('accessToken', result.accessToken);
        }
        if (result.userId) {
          localStorage.setItem('userId', result.userId);
        }
        
        // Navigate to organization page after successful signup
        setTimeout(() => {
          router.push(`/signup/organization?email=${encodeURIComponent(email.trim())}`);
        }, 2000);
      }
    } catch (error) {
      console.error("Signup error:", error);
      console.log("Error data:", error?.data);
      console.log("Error message:", error?.message);
      console.log("Full error object:", error);
      
      // Check multiple possible locations for the error message
      let errorMessage = error?.data?.error || 
                        error?.data?.message || 
                        error?.message || 
                        "Signup failed. Please try again.";
      
      // Check if email already exists - look for specific backend message
      if (errorMessage === "This email already exists") {
        toast.error("This email already exists");
      } else {
        toast.error(errorMessage);
      }
      
      setMessage(errorMessage);
    }

    setLoading(false);
  };

  const handleNameChange = (e) => {
    const value = e.target.value;
    setName(value);
    if (touched.name) {
      setErrors((prev) => ({ ...prev, name: validateName(value) }));
    }
  };

  const handleEmailChange = (e) => {
    const value = e.target.value;
    setEmail(value);
    if (touched.email) {
      setErrors((prev) => ({ ...prev, email: validateEmail(value) }));
    }
  };

  const handlePasswordChange = (e) => {
    const value = e.target.value;
    setPassword(value);
    if (touched.password) {
      setErrors((prev) => ({ ...prev, password: validatePassword(value) }));
    }
    // Also validate confirm password when password changes
    if (touched.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: validateConfirmPassword(confirmPassword) }));
    }
  };

  const handleConfirmPasswordChange = (e) => {
    const value = e.target.value;
    setConfirmPassword(value);
    if (touched.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: validateConfirmPassword(value) }));
    }
  };

  const handleCompanyNameChange = (e) => {
    const value = e.target.value;
    setCompanyName(value);
    if (touched.companyName) {
      setErrors((prev) => ({ ...prev, companyName: validateCompanyName(value) }));
    }
  };

  const handleBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    if (field === 'name') {
      setErrors(prev => ({ ...prev, name: validateName(name) }));
    } else if (field === 'email') {
      setErrors(prev => ({ ...prev, email: validateEmail(email) }));
    } else if (field === 'password') {
      setErrors(prev => ({ ...prev, password: validatePassword(password) }));
    } else if (field === 'confirmPassword') {
      setErrors(prev => ({ ...prev, confirmPassword: validateConfirmPassword(confirmPassword) }));
    } else if (field === 'companyName') {
      setErrors(prev => ({ ...prev, companyName: validateCompanyName(companyName) }));
    }
  };

  const handleBackToLogin = () => {
    router.push("/login");
  };

  const handleGoogleConnect = () => {
    router.push("/signup/organization?email=xydu%40mailinator.com");
  };

  // Show loading while checking authentication
  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <LoadingSpinner size="lg" color="blue" text="Loading..." />
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Menu Mind - Sign Up</title>
        <meta
          name="description"
          content="Create your Menu Mind account - AI-powered restaurant menu management platform"
        />
      </Head>
      <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50">
        <div className="w-full max-w-md backdrop-blur-md">
          <div className="px-8 pt-6 pb-4 text-center">
            <div className="flex justify-center mb-3">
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

          <div className="px-8 pb-4">
            <form onSubmit={handleNext} className="flex flex-col space-y-3">
              {/* Name Input */}
              <div>
                <input
                  type="text"
                  placeholder="Enter your full name"
                  value={name}
                  onChange={handleNameChange}
                  onBlur={() => handleBlur('name')}
                  className={`w-full px-4 py-2.5 bg-white rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm shadow-sm ${
                    touched.name && errors.name
                      ? "border-red-500 focus:ring-red-500"
                      : touched.name && !errors.name
                      ? "border-green-500 focus:ring-green-500"
                      : ""
                  }`}
                />
                {touched.name && errors.name && (
                  <p className="mt-1 text-xs text-red-500 font-medium">
                    {errors.name}
                  </p>
                )}
                {touched.name && !errors.name && name && (
                  <p className="mt-1 text-xs text-green-500 font-medium">
                    ✓ Valid name
                  </p>
                )}
              </div>

              {/* Email Input */}
              <div>
                <input
                  type="email"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={handleEmailChange}
                  onBlur={() => handleBlur('email')}
                  className={`w-full px-4 py-2.5 bg-white rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm shadow-sm ${
                    touched.email && errors.email
                      ? "border-red-500 focus:ring-red-500"
                      : touched.email && !errors.email
                      ? "border-green-500 focus:ring-green-500"
                      : ""
                  }`}
                />
                {touched.email && errors.email && (
                  <p className="mt-1 text-xs text-red-500 font-medium">
                    {errors.email}
                  </p>
                )}
                {touched.email && !errors.email && email && (
                  <p className="mt-1 text-xs text-green-500 font-medium">
                    ✓ Valid email address
                  </p>
                )} 
              </div>

              {/* Password Input */}
              <div>
                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={handlePasswordChange}
                  onBlur={() => handleBlur('password')}
                  className={`w-full px-4 py-2.5 bg-white rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm shadow-sm ${
                    touched.password && errors.password
                      ? "border-red-500 focus:ring-red-500"
                      : touched.password && !errors.password
                      ? "border-green-500 focus:ring-green-500"
                      : ""
                  }`}
                />
                {touched.password && errors.password && (
                  <p className="mt-1 text-xs text-red-500 font-medium">
                    {errors.password}
                  </p>
                )}
                {touched.password && !errors.password && password && (
                  <p className="mt-1 text-xs text-green-500 font-medium">
                    ✓ Password meets requirements
                  </p>
                )}
              </div>

              {/* Confirm Password Input */}
              <div>
                <input
                  type="password"
                  placeholder="Confirm your password"
                  value={confirmPassword}
                  onChange={handleConfirmPasswordChange}
                  onBlur={() => handleBlur('confirmPassword')}
                  className={`w-full px-4 py-2.5 bg-white rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm shadow-sm ${
                    touched.confirmPassword && errors.confirmPassword
                      ? "border-red-500 focus:ring-red-500"
                      : touched.confirmPassword && !errors.confirmPassword
                      ? "border-green-500 focus:ring-green-500"
                      : ""
                  }`}
                />
                {touched.confirmPassword && errors.confirmPassword && (
                  <p className="mt-1 text-xs text-red-500 font-medium">
                    {errors.confirmPassword}
                  </p>
                )}
                {touched.confirmPassword && !errors.confirmPassword && confirmPassword && (
                  <p className="mt-1 text-xs text-green-500 font-medium">
                    ✓ Passwords match
                  </p>
                )}
              </div>

              {/* Company Name Input - Commented out for now */}
              {/* <div>
                <input
                  type="text"
                  placeholder="company name (optional)"
                  value={companyName}
                  onChange={handleCompanyNameChange}
                  onBlur={() => handleBlur('companyName')}
                  className={`w-full px-4 py-2.5 bg-white rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm shadow-sm ${
                    touched.companyName && errors.companyName
                      ? "border-red-500 focus:ring-red-500"
                      : touched.companyName && !errors.companyName && companyName
                      ? "border-green-500 focus:ring-green-500"
                      : ""
                  }`}
                />
                {touched.companyName && errors.companyName && (
                  <p className="mt-1 text-xs text-red-500 font-medium">
                    {errors.companyName}
                  </p>
                )}
                {touched.companyName && !errors.companyName && companyName && (
                  <p className="mt-1 text-xs text-green-500 font-medium">
                    ✓ Valid company name
                  </p>
                )}
              </div> */}

              {/* Next Button */}
              <button
                type="submit"
                disabled={loading || isSignUpLoading}
                className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white border-none rounded-lg py-2.5 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:from-blue-600 hover:to-purple-700 transition-all shadow-lg mt-2"
              >
                {loading || isSignUpLoading ? "Creating..." : "Next"}
              </button>

              {/* Connect with Google */}
              <div>
                <button
                  type="button"
                  onClick={handleGoogleConnect}
                  aria-label="Connect with Google"
                  className="w-full flex items-center justify-center space-x-2 bg-white rounded-lg py-2.5 px-4 text-sm text-gray-700 font-medium shadow-sm hover:bg-gray-50 transition-colors"
                >
                  <span>Connect with</span>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 533.5 544.3"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M533.5 278.4c0-18.5-1.7-36.4-5-53.6H272v101.5h147.3c-6.4 34.6-25.8 63.9-55 83.6v69.4h88.9c52 47.9 80.3 118.7 80.3 196.3 0 12.9-1 25.6-2.9 38H533.5V278.4z"
                      fill="#4285F4"
                    />
                    <path
                      d="M272 544.3c72.9 0 134.1-24.1 178.7-65.1l-88.9-69.4c-24.7 16.6-56.4 26.4-89.8 26.4-69.1 0-127.7-46.7-148.6-109.2H30.9v68.5C74.9 490.1 167.9 544.3 272 544.3z"
                      fill="#34A853"
                    />
                    <path
                      d="M123.4 327c-10.2-30.6-10.2-64 0-94.5v-68.5H30.9C-10.3 210.8-10.3 333.5 30.9 431.5l92.5-71.3z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M272 106.1c39.6-.6 77.6 14.5 106.6 42.3l79.3-79.3C421.5 26.4 351.3 0 272 0 167.9 0 74.9 54.2 30.9 153.9l92.5 68.5C144.3 152.8 202.9 106.1 272 106.1z"
                      fill="#EA4335"
                    />
                  </svg>
                </button>
              </div>

              {/* Connect with Apple */}
              <div>
                <button
                  type="button"
                  onClick={handleGoogleConnect}
                  aria-label="Connect with Apple"
                  className="w-full flex items-center justify-center space-x-2 bg-white rounded-lg py-2.5 px-4 text-sm text-gray-700 font-medium shadow-sm hover:bg-gray-50 transition-colors"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="text-gray-800"
                  >
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                  </svg>
                  <span>Connect with Apple</span>
                </button>
              </div>
            </form>

            {/* Error/Success Message */}
            {message && (
              <p
                className={`mt-3 text-center font-semibold text-sm ${
                  isError ? "text-red-600" : "text-green-700"
                }`}
              >
                {message}
              </p>
            )}
          </div>

          <div className="px-8 pb-4">
            <hr className="border-gray-200 mb-3" />
            <div className="text-center">
              <p className="text-gray-600 text-xs mb-1">
                Already have an account?
              </p>
              <button
                onClick={handleBackToLogin}
                className="text-gray-800 hover:text-blue-600 text-xs font-medium transition-colors underline cursor-pointer"
              >
                Log in
              </button>
            </div>
          </div>

          {/* Footer Links */}
          <div className="px-8 pb-4">
            <div className="text-center">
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
