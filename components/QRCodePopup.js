import { useState, useEffect, useRef } from "react";
import { FiX, FiPrinter, FiCopy, FiDownload } from "react-icons/fi";
import QRCode from "react-qr-code";
import { supabase } from "../services/supabase";

export default function QRCodePopup({ isOpen, onClose }) {
  const [selectedLocation, setSelectedLocation] = useState("");
  const [qrCodeUrl, setQrCodeUrl] = useState("");
  const canvasRef = useRef(null);
  const [restaurants, setRestaurants] = useState([]);
  const [activeRestaurantId, setActiveRestaurantId] = useState(null);
  const [isLoadingRestaurants, setIsLoadingRestaurants] = useState(true);

  // QR code data - generated based on the selected restaurant
  const qrCodeData = useRef({}).current;

  const handlePrint = () => {
    // In a real app, this would open the print dialog
    window.print();
  };

  const handleCopyLink = async () => {
    try {
      if (selectedLocation && qrCodeData[selectedLocation]) {
        await navigator.clipboard.writeText(qrCodeData[selectedLocation]);
        // You could add a toast notification here
        alert("Link copied to clipboard!");
      } else {
        alert("No location selected or QR code not available");
      }
    } catch (err) {
      console.error("Failed to copy link:", err);
    }
  };

  const handleDownload = () => {
    // Download the QR code as an image
    if (qrCodeUrl && selectedLocation) {
      const selectedRestaurant = restaurants.find(r => r.id === selectedLocation);
      const locationName = selectedRestaurant ? selectedRestaurant.name : selectedLocation;
      const link = document.createElement("a");
      link.download = `qr-code-${locationName
        .toLowerCase()
        .replace(/\s+/g, "-")}.png`;
      link.href = qrCodeUrl;
      link.click();
    }
  };

  // Fetch restaurants from database
  const fetchRestaurants = async () => {
    try {
      setIsLoadingRestaurants(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: rest } = await supabase
        .from("restaurants")
        .select("*")
        .eq("owner_id", user.id)
        .order("name");
      setRestaurants(rest || []);

      const id = user.user_metadata?.active_restaurant_id || null;
      if (id && rest?.some((r) => r.id === id)) {
        setActiveRestaurantId(id);
        setSelectedLocation(id);
      } else if (rest && rest.length > 0) {
        // If no active restaurant, select the first one
        setSelectedLocation(rest[0].id);
      }
    } catch (error) {
      console.error("Error fetching restaurants:", error);
    } finally {
      setIsLoadingRestaurants(false);
    }
  };

  // Fetch restaurants when component mounts
  useEffect(() => {
    fetchRestaurants();
  }, []);

  // Refetch restaurants when modal is opened
  useEffect(() => {
    if (isOpen) {
      fetchRestaurants();
    }
  }, [isOpen]);

  // Update QR code data when restaurants change
  useEffect(() => {
    if (restaurants.length > 0) {
      const frontendUrl = process.env.NEXT_PUBLIC_FRONTEND_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://menumind.com';
      restaurants.forEach(restaurant => {
        // Generate QR code URL based on restaurant ID using environment variable
        qrCodeData[restaurant.id] = `${frontendUrl}/menu?restaurant_id=${restaurant.id}`;
      });
    }
  }, [restaurants, qrCodeData]);
 
  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-gray-600/50 z-[90]" onClick={onClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
        <div className="bg-[#F3F3F3] rounded-lg shadow-xl w-full max-w-xs sm:max-w-md md:max-w-lg lg:max-w-2xl relative px-4 sm:px-6 pb-6 sm:pb-8 max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between p-4 sm:p-6">
            {/* Location Dropdown */}
            <div className="flex-1 min-w-0 mr-4">
              {isLoadingRestaurants ? (
                <div className="w-full max-w-[200px] sm:max-w-[250px] px-3 py-2 border border-gray-300 rounded-lg text-gray-500 bg-gray-50 text-sm">
                  Loading restaurants...
                </div>
              ) : restaurants.length > 0 ? (
                <select
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="w-full max-w-[200px] sm:max-w-[250px] px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                >
                  {[...restaurants]
                    .sort((a, b) => {
                      // MASTER MIND restaurants (is_mastermind: true) should appear first
                      if (a.is_mastermind === true && b.is_mastermind !== true) return -1;
                      if (a.is_mastermind !== true && b.is_mastermind === true) return 1;
                      // If both have same mastermind status, sort alphabetically by name
                      return a.name.localeCompare(b.name);
                    })
                    .map(restaurant => (
                      <option key={restaurant.id} value={restaurant.id}>
                        {restaurant.name}
                      </option>
                    ))}
                </select>
              ) : (
                <div className="w-full max-w-[200px] sm:max-w-[250px] px-3 py-2 border border-gray-300 rounded-lg text-gray-500 bg-gray-50 text-sm">
                  No restaurants available
                </div>
              )}
            </div>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
            >
              <FiX className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </div>

          {/* Content */}
          <div className="px-4 sm:px-6 pb-4 sm:pb-6">
            <div className="flex flex-col md:flex-row gap-4 sm:gap-6">
              {/* Left Section - QR Code */}
              <div className="flex-1 flex justify-center">
                {/* QR Code */}
                <div className="bg-white p-3 sm:p-4 rounded-xl shadow-md">
                  <div className="w-48 h-48 sm:w-56 sm:h-56 md:w-60 md:h-60 flex items-center justify-center">
                    {selectedLocation && qrCodeData[selectedLocation] ? (
                      <QRCode 
                        value={qrCodeData[selectedLocation]} 
                        size={200}
                        style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                      />
                    ) : (
                      <div className="text-gray-500 text-center">
                        <p className="text-sm">Select a restaurant</p>
                        <p className="text-xs mt-1">to generate QR code</p>
                      </div>
                    )}
                  </div>
                </div>
              </div> 

              {/* Right Section - Action Buttons */}
              <div className="flex flex-col gap-3 sm:gap-4 md:w-48 justify-center">
                <button
                  onClick={handlePrint}
                  className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 bg-[#1F74F2] text-white rounded-md hover:bg-[#1F74F2]/60 transition-colors text-sm sm:text-base"
                >
                  <FiPrinter className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>Print poster</span>
                </button>

                <button
                  onClick={handleCopyLink}
                  className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 bg-[#1F74F2] text-white rounded-md hover:bg-[#1F74F2]/60 transition-colors text-sm sm:text-base"
                >
                  <FiCopy className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>Copy Link</span>
                </button>

                <button
                  onClick={handleDownload}
                  className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 bg-[#1F74F2] text-white rounded-md hover:bg-[#1F74F2]/60 transition-colors text-sm sm:text-base"
                >
                  <FiDownload className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>Download file</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
