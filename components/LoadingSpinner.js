import React from 'react';

export default function LoadingSpinner({ 
  size = 'md', 
  color = 'blue', 
  className = '',
  text = null 
}) {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16'
  };

  const colorClasses = {
    blue: 'text-[#51A8FE]',
    white: 'text-white',
    gray: 'text-gray-600',
    green: 'text-green-600',
    red: 'text-red-600'
  };

  const spinnerSize = sizeClasses[size] || sizeClasses.md;
  const spinnerColor = colorClasses[color] || colorClasses.blue;

  return (
    <div className={`flex flex-col items-center justify-center space-y-3 ${className}`}>
      <div className={`animate-spin rounded-full border-2 border-gray-300 border-t-current ${spinnerSize} ${spinnerColor}`}></div>
      {text && (
        <div className={`text-sm font-medium ${spinnerColor} text-center`}>
          {text}
        </div>
      )}
    </div>
  );
}

// Convenience components for common use cases
export function LoadingSpinnerSmall({ color = 'blue', className = '', text = null }) {
  return <LoadingSpinner size="sm" color={color} className={className} text={text} />;
}

export function LoadingSpinnerMedium({ color = 'blue', className = '', text = null }) {
  return <LoadingSpinner size="md" color={color} className={className} text={text} />;
}

export function LoadingSpinnerLarge({ color = 'blue', className = '', text = null }) {
  return <LoadingSpinner size="lg" color={color} className={className} text={text} />;
}

export function LoadingSpinnerExtraLarge({ color = 'blue', className = '', text = null }) {
  return <LoadingSpinner size="xl" color={color} className={className} text={text} />;
} 