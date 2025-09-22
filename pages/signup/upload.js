import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import Head from 'next/head';
import LoadingSpinner from '../../components/LoadingSpinner';
import { FiCamera } from 'react-icons/fi';
import { supabase } from '../../services/supabase';

export default function UploadMenu() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organization, setOrganization] = useState('');
  const [plan, setPlan] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({ file: '' });
  const [touched, setTouched] = useState({ file: false });

  // File validation constants
  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  const ALLOWED_FILE_TYPES = [
    'application/pdf',
    'image/jpeg',
    'image/jpg', 
    'image/png',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];
  const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.docx'];

  // Validation functions
  const validateFile = (file) => {
    if (!file) return 'Please select a file to upload';
    
    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      return `File size must be less than ${MAX_FILE_SIZE / (1024 * 1024)}MB`;
    }
    
    // Check file type
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      return `File type not supported. Please upload: ${ALLOWED_EXTENSIONS.join(', ')}`;
    }
    
    // Check file extension
    const fileExtension = '.' + file.name.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(fileExtension)) {
      return `File extension not supported. Please upload: ${ALLOWED_EXTENSIONS.join(', ')}`;
    }
    
    return '';
  };

  const validateForm = () => {
    const fileError = validateFile(selectedFile);
    
    setErrors({
      file: fileError
    });
    
    return !fileError;
  };

  useEffect(() => {
    // Check if redirected from successful payment
    if (router.query.payment === 'success') {
      // Get the saved signup data from localStorage
      const savedData = JSON.parse(localStorage.getItem('signupData') || '{}');
      if (savedData.email) setEmail(savedData.email);
      if (savedData.password) setPassword(savedData.password);
      if (savedData.organization) {
        setOrganization(savedData.organization);
        // Save to localStorage to maintain consistency
        localStorage.setItem('organizationName', savedData.organization);
      }
      if (savedData.plan) setPlan(savedData.plan);
      
      // Show success message
      toast.success('Payment successful! Please continue with your registration.');
      
      // Update URL to remove the payment parameter but keep the other params
      const newQuery = { ...router.query };
      delete newQuery.payment;
      router.replace({
        pathname: router.pathname,
        query: newQuery
      }, undefined, { shallow: true });
    } else {
      // Normal URL parameters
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
      if (router.query.plan) {
        setPlan(decodeURIComponent(router.query.plan));
      }
    }
  }, [router.query.email, router.query.password, router.query.organization, router.query.plan, router.query.payment, router]);

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setTouched({ file: true });
      
      // Validate the file immediately
      const fileError = validateFile(file);
      setErrors({ file: fileError });
      
      if (fileError) {
        toast.error(fileError);
        setSelectedFile(null);
        // Reset the file input
        e.target.value = '';
      } else {
        toast.success('File selected successfully!');
      }
    }
  };

  const handleFileUpload = async () => {
    // Prevent multiple submissions
    if (loading) return;
    
    // Mark file as touched
    setTouched({ file: true });
    
    // Validate form
    if (!validateForm()) {
      toast.error(errors.file);
      return;
    }

    setLoading(true);
    setMessage(''); // Clear any previous messages
    
    try {
      // Save organization name to user metadata if we have one
      if (organization) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.access_token) {
            await fetch('/api/updateUserMetadata', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`
              },
              body: JSON.stringify({
                organization_name: organization
              })
            });
          }
        } catch (metadataError) {
          console.error('Error updating user metadata:', metadataError);
          // Don't fail the upload if metadata update fails
        }
      }

      // Check if user has a password (existing user) or not (new user)
      if (password) {
        // User has password, redirect to dashboard
        toast.success('File uploaded successfully!');
        router.push('/dashboard');
      } else {
        // New user without password, redirect to dashboard
        toast.success('File uploaded successfully!');
        router.push('/dashboard');
      }
    } catch (error) {
      console.error('Error:', error);
      const errorMessage = 'An error occurred. Please try again.';
      setMessage(errorMessage);
      toast.error(errorMessage);
    }
    
    setLoading(false);
  };

  const handleCameraCapture = () => {
    // Add camera capture functionality
    console.log('Camera capture clicked');
    toast.info('Camera capture feature coming soon!');
  };

  const handleBack = () => {
    if (password) {
      // User has password, go back to plans
      router.push(`/signup/plans?email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}&organization=${encodeURIComponent(organization)}`);
    } else {
      // New user, go back to plans
      router.push(`/signup/plans?email=${encodeURIComponent(email)}&organization=${encodeURIComponent(organization)}`);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <>
      <Head>
        <title>Menu Mind - Upload Menu</title>
        <meta name="description" content="Upload your menu to Menu Mind" />
      </Head>
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#B7EBFF] to-[#51A8FE]">
        {/* Logo and Brand Name */}
        <div className="text-center mb-4">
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

        {/* Upload Section */}
        <div className="w-full max-w-sm">
          <h2 className="text-white/80 text-lg text-center mb-6">
            Upload your menu
          </h2>

          {/* File Input Display */}
          <div className="mb-6">
            <input
              type="text"
              placeholder="No file selected"
              value={selectedFile ? selectedFile.name : ''}
              readOnly
              className={`w-full px-4 py-3 bg-white border-none rounded-lg text-gray-800 placeholder-gray-500 focus:outline-none shadow-lg ${
                touched.file && errors.file 
                  ? 'border-2 border-red-500' 
                  : touched.file && !errors.file && selectedFile
                  ? 'border-2 border-green-500' 
                  : ''
              }`}
            />
            {selectedFile && (
              <div className="mt-2 text-sm text-white/80">
                <p>Size: {formatFileSize(selectedFile.size)}</p>
                <p>Type: {selectedFile.type}</p>
              </div>
            )}
            {touched.file && errors.file && (
              <p className="mt-1 text-sm text-red-500 font-medium">
                {errors.file}
              </p>
            )}
            {touched.file && !errors.file && selectedFile && (
              <p className="mt-1 text-sm text-green-500 font-medium">
                ✓ File is valid and ready to upload
              </p>
            )}
          </div>

          {/* Upload Buttons */}
          <div className="flex gap-4 mb-6">
            <button
              onClick={() => document.getElementById('fileInput').click()}
              className="flex-1 bg-[#1F74F2] text-white border-none rounded-lg py-3 font-semibold cursor-pointer hover:bg-[#1F74F2]/60 transition-colors"
            >
              Select file to upload
            </button>
            <button
              onClick={handleCameraCapture}
              className="bg-[#1F74F2] text-white border-none rounded-lg p-3 cursor-pointer hover:bg-[#1F74F2]/60 transition-colors"
            >
              <FiCamera className="text-xl" />
            </button>
          </div>

          {/* Hidden File Input */}
          <input
            id="fileInput"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.docx"
            onChange={handleFileSelect}
            className="hidden"
          />

          {/* Upload Button */}
          <button
            onClick={handleFileUpload}
            disabled={loading || !selectedFile || (touched.file && errors.file)}
            className="w-full bg-[#1F74F2] text-white border-none rounded-lg py-3 font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#1F74F2]/60 transition-colors shadow-lg flex items-center justify-center"
          >
            {loading ? (
              <div className="flex items-center">
                <LoadingSpinner size="sm" color="white" />
                <span className="ml-2">Uploading...</span>
              </div>
            ) : (
              'Upload Menu'
            )}
          </button>

          {/* Supported Files Info */}
          <p className="text-white/60 text-sm text-center mt-4">
            supported files: .PDF, .JPG, .JPEG, .PNG, .DOCX (Max: 10MB)
          </p>

          {/* Error/Success Message */}
          {message && (
            <p className="mt-4 text-center font-semibold text-red-200">
              {message}
            </p>
          )}
        </div>

        {/* Back Button */}
        {/* <div className="mt-8">
          <button
            onClick={handleBack}
            className="text-white hover:text-blue-200 text-sm font-medium transition-colors underline cursor-pointer"
          >
            Back
          </button>
        </div> */}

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