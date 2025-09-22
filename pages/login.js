import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { toast } from "react-toastify";
import Head from "next/head";
import { supabase } from "../services/supabase";
import LoadingSpinner from "../components/LoadingSpinner";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [errors, setErrors] = useState({ email: "", password: "" });
  const [touched, setTouched] = useState({ email: false, password: false });
  const isError = message && /error|invalid|failed/i.test(message);

  // Validation functions
  const validateEmail = (email) => {
    if (!email) return "Email is required";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) return "Please enter a valid email address";
    return "";
  };

  const validatePassword = (password) => {
    if (!password) return "Password is required";
    if (password.length < 6) return "Password must be at least 6 characters";
    return "";
  };

  const validateForm = () => {
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);

    setErrors({
      email: emailError,
      password: passwordError,
    });

    return !emailError && !passwordError;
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

  const handleSignIn = async (e) => {
    e.preventDefault();

    // Prevent multiple submissions
    if (loading) return;

    // Mark all fields as touched
    setTouched({ email: true, password: true });

    // Validate form
    if (!validateForm()) {
      return;
    }

    // Set loading immediately to prevent multiple clicks
    setLoading(true);
    setMessage(""); // Clear any previous messages

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (!error) {
        setMessage("Signed in!");
        toast.success("Signed in successfully!");
        const {
          data: { user },
        } = await supabase.auth.getUser();
        console.log({ user });
        if (user) {
          // Store userId in localStorage for API calls
          localStorage.setItem('userId', user.id);
          // Always redirect to dashboard after successful login
          router.push("/dashboard");
        } else {
          router.push("/dashboard");
        }
      } else {
        setMessage(error.message);
        toast.error(error.message);
      }
    } catch (err) {
      setMessage("An unexpected error occurred. Please try again.");
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    // Add forgot password functionality here
    setMessage("Password reset functionality coming soon.");
  };

  const handleCreateAccount = () => {
    router.push("/signup");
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
  };

  const handleBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    if (field === "email") {
      setErrors((prev) => ({ ...prev, email: validateEmail(email) }));
    } else if (field === "password") {
      setErrors((prev) => ({ ...prev, password: validatePassword(password) }));
    }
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
        <title>Menu Mind - Login</title>
        <meta
          name="description"
          content="Sign in to Menu Mind - AI-powered restaurant menu management platform"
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
            <form onSubmit={handleSignIn} className="flex flex-col space-y-3">
              <div>
                <input
                  type="email"
                  placeholder="enter your email address"
                  value={email}
                  onChange={handleEmailChange}
                  onBlur={() => handleBlur("email")}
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
              <div>
                <input
                  type="password"
                  placeholder="enter your password"
                  value={password}
                  onChange={handlePasswordChange}
                  onBlur={() => handleBlur("password")}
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
                    ✓ Password is valid
                  </p>
                )}
              </div>

              {/* Forgot Password Link */}
              <div className="text-right">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-gray-600 hover:text-blue-600 text-xs transition-colors"
                >
                  I forgot my password
                </button>
              </div>

              {/* Go Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white border-none rounded-lg py-2.5 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:from-blue-600 hover:to-purple-700 transition-all shadow-lg mt-2"
              >
                {loading ? "Signing In..." : "Go"}
              </button>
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
                Don&apos;t have an account yet?
              </p>
              <button
                onClick={handleCreateAccount}
                className="text-gray-800 hover:text-blue-600 text-xs font-medium transition-colors underline cursor-pointer"
              >
                Create an account
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Links - Always at bottom */}
      <div className="fixed bottom-4 left-0 right-0 flex items-center justify-center space-x-4 text-gray-500 text-xs">
        <a href="/terms" className="hover:text-gray-700 transition-colors duration-200">
          terms & conditions
        </a>
        <span className="text-gray-400">|</span>
        <a href="/privacy" className="hover:text-gray-700 transition-colors duration-200">
          Privacy Policy
        </a>
      </div>
    </>
  );
}
