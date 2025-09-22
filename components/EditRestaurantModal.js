import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import Modal from './Modal';
import LoadingSpinner from './LoadingSpinner';

export default function EditRestaurantModal({ open, onClose, restaurant, onSaved }) {
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  // Update form data when restaurant prop changes
  useEffect(() => {
    if (restaurant) {
      setForm({
        id: restaurant.id,
        name: restaurant.name || '',
        street: restaurant.street || restaurant.address || '',
        city: restaurant.city || '',
        country: restaurant.country || '',
        email: restaurant.email || '', // No fallback, just the real value or empty
      });
    }
  }, [restaurant]);

  if (!restaurant) return null;

  const handleChange = e => {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  };
  const handleSave = async e => {
    e.preventDefault();
    
    // Validate required fields are not empty or whitespace-only
    const requiredFields = ['name', 'street', 'city', 'country'];
    const emptyFields = requiredFields.filter(field => {
      const value = form[field];
      return !value || typeof value !== 'string' || value.trim().length === 0;
    });
    
    if (emptyFields.length > 0) {
      toast.error('Please fill in all required fields'); 
      return;
    }
 
    setSaving(true);
    
    try {
      // Trim all form values before sending and validate again
      const trimmedForm = Object.keys(form).reduce((acc, key) => {
        const value = form[key];
        if (typeof value === 'string') {
          acc[key] = value.trim();
        } else {
          acc[key] = value;
        }
        return acc;
      }, {});
      
      // Double-check that trimmed required fields are not empty
      const trimmedEmptyFields = requiredFields.filter(field => {
        const value = trimmedForm[field];
        return !value || value.length === 0;
      });
      
      if (trimmedEmptyFields.length > 0) {
        toast.error('Please fill in all required fields with valid content');
        setSaving(false);
        return;
      }
      
      const res = await fetch('/api/editRestaurant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(trimmedForm)
      });
      
      const data = await res.json();
      
      if (res.ok) {
        toast.success('Restaurant updated successfully!');
        onSaved();
        onClose();
      } else {
        const errorMessage = data.error || 'Error updating restaurant';
        toast.error(errorMessage);
        console.error('Error updating restaurant:', data.error);
      }
    } catch (error) {
      const errorMessage = 'Network error. Please try again.';
      toast.error(errorMessage);
      console.error('Error updating restaurant:', error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose}>
      <form onSubmit={handleSave} className="w-full max-w-md mx-auto p-6 rounded-2xl shadow-2xl bg-white">
        <div className="space-y-5">
          {/* Header */}
          <div className="text-center mb-6">
            <h3 className="text-xl font-bold text-gray-800 font-sans">
              Edit Restaurant
            </h3>
            <p className="text-gray-600 mt-1 text-sm">
              Update restaurant information
            </p>
          </div>

          {/* Form Fields */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Restaurant Name *
              </label>
              <input 
                name="name" 
                value={form.name || ''} 
                onChange={handleChange} 
                placeholder="Enter restaurant name"
                required 
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email Address
              </label>
              <input 
                name="email" 
                type="email"
                value={form.email || ''} 
                onChange={handleChange} 
                placeholder="Enter email address"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Street Address *
              </label>
              <input 
                name="street" 
                value={form.street || ''} 
                onChange={handleChange} 
                placeholder="Enter street address"
                required 
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  City *
                </label>
                <input 
                  name="city" 
                  value={form.city || ''} 
                  onChange={handleChange} 
                  placeholder="Enter city"
                  required 
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Country *
                </label>
                <input 
                  name="country" 
                  value={form.country || ''} 
                  onChange={handleChange} 
                  placeholder="Enter country"
                  required 
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors text-sm"
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4">
            <button 
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-lg bg-gray-100 text-gray-700 font-medium text-sm border-none shadow-md cursor-pointer hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              disabled={saving} 
              className="flex-1 py-2.5 rounded-lg bg-[#1F74F2] hover:bg-[#1F74F2]/60 text-white font-medium text-sm border-none shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
            >
              {saving ? (
                <div className="flex items-center">
                  <LoadingSpinner size="sm" color="white" />
                  <span className="ml-2">Saving...</span>
                </div>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
