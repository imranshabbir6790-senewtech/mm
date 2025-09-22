import { toast } from 'react-toastify';

// Custom toast configurations
export const toastConfig = {
  position: "top-right",
  autoClose: 5000,
  hideProgressBar: false,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  progress: undefined,
  theme: "light",
};

// Custom toast functions with consistent styling
export const showSuccessToast = (message) => {
  toast.success(message, {
    ...toastConfig,
    style: {
      background: '#f0fdf4',
      color: '#166534',
      border: '1px solid #22c55e',
    },
  });
};

export const showErrorToast = (message) => {
  toast.error(message, {
    ...toastConfig,
    style: {
      background: '#fef2f2',
      color: '#dc2626',
      border: '1px solid #ef4444',
    },
  });
};

export const showInfoToast = (message) => {
  toast.info(message, {
    ...toastConfig,
    style: {
      background: '#f0f9ff',
      color: '#0369a1',
      border: '1px solid #0ea5e9',
    },
  });
};

export const showWarningToast = (message) => {
  toast.warning(message, {
    ...toastConfig,
    style: {
      background: '#fffbeb',
      color: '#d97706',
      border: '1px solid #f59e0b',
    },
  });
};

// Default export for convenience
export default {
  success: showSuccessToast,
  error: showErrorToast,
  info: showInfoToast,
  warning: showWarningToast,
}; 