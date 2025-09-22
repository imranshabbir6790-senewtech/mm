import { useState } from 'react';
import { toast } from 'react-toastify';
import { supabase } from '../services/supabase';
import LoadingSpinner from './LoadingSpinner';

export default function RestaurantForm({ onCreated }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [street, setStreet] = useState('');
  const [country, setCountry] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    
    // Validate required fields are not empty or whitespace-only
    const requiredFields = { name, street, city, country };
    const emptyFields = Object.entries(requiredFields).filter(([key, value]) => {
      return !value || typeof value !== 'string' || value.trim().length === 0;
    });
    
    if (emptyFields.length > 0) {
      const fieldNames = emptyFields.map(([key]) => key).join(', ');
      const errorMessage = `Required fields cannot be empty: ${fieldNames}`;
      setMessage(errorMessage);
      toast.error(errorMessage);
      setLoading(false);
      return;
    }
    
    try {
      const identifier = crypto.randomUUID ? crypto.randomUUID() : `id_${Date.now()}`;
      
      // Trim all values before sending
      const trimmedData = {
        name: name.trim(),
        email: email ? email.trim() : '',
        city: city.trim(),
        street: street.trim(),
        country: country.trim(),
        identifier,
        user_id: (await supabase.auth.getUser()).data.user.id
      };
      
      const res = await fetch('/api/createRestaurant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(trimmedData)
      });
      const data = await res.json();
      
      if (res.ok) {
        setName(''); setEmail(''); setCity(''); setStreet(''); setCountry('');
        toast.success('Restaurant created successfully!');
        if (typeof onCreated === 'function') onCreated();
      } else {
        const errorMessage = data.error || 'Error creating restaurant';
        setMessage(errorMessage);
        toast.error(errorMessage);
      }
    } catch (error) {
      const errorMessage = 'Network error. Please try again.';
      setMessage(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-md mx-auto p-6 rounded-2xl shadow-2xl bg-white">
      <div className="space-y-4">
        {/* Header */}
        <div className="text-center mb-4">
          <h2 className="text-2xl font-bold text-gray-800 font-sans">
            Add New Restaurant
          </h2>
          <p className="text-gray-600 mt-1">
            Create a new restaurant location
          </p>
        </div>

        {/* Form Fields */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Restaurant Name *
            </label>
            <input
              type="text"
              placeholder="Enter restaurant name"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Email Address
            </label>
            <input
              type="email"
              placeholder="Enter email address"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Street Address *
            </label>
            <input
              type="text"
              placeholder="Enter street address"
              value={street}
              onChange={e => setStreet(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                City *
              </label>
              <input
                type="text"
                placeholder="Enter city"
                value={city}
                onChange={e => setCity(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-gray-300 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Country *
              </label>
              <input
                type="text"
                placeholder="Enter country"
                value={country}
                onChange={e => setCountry(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-gray-300 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                required
              />
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="pt-4">
          <button 
            type="submit" 
            className="w-full py-3.5 rounded-lg bg-[#1F74F2] text-white font-semibold text-base border-none shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#1F74F2]/60 transition-colors flex items-center justify-center"
            disabled={loading}
          >
            {loading ? (
              <div className="flex items-center">
                <LoadingSpinner size="sm" color="white" />
                <span className="ml-2">Creating...</span>
              </div>
            ) : (
              'Create Restaurant'
            )}
          </button>
        </div>

        {/* Error/Success Message */}
        {message && (
          <div className={`mt-4 p-3 rounded-lg text-center text-sm font-medium ${
            message.includes('error') 
              ? 'bg-red-50 text-red-700 border border-red-200' 
              : 'bg-green-50 text-green-700 border border-green-200'
          }`}>
            {message}
          </div>
        )}
      </div>
    </form>
  );
}
