import { useState, useEffect } from "react";
import { supabase } from "../services/supabase";
import RestaurantForm from "./RestaurantForm";
import Modal from "./Modal";
import ConfirmDialog from "./ConfirmDialog";
import EditRestaurantModal from "./EditRestaurantModal";
import LoadingSpinner from "./LoadingSpinner";
import { LuPencilLine } from "react-icons/lu";
import { FiSearch, FiX } from "react-icons/fi";
import { RxCross2 } from "react-icons/rx";
import { FiTrash2 } from "react-icons/fi";
import { showSuccessToast, showErrorToast } from "../utils/toastConfig";

export default function Locations() {
  const [restaurants, setRestaurants] = useState([]);
  const [editRestaurant, setEditRestaurant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeRestaurantId, setActiveRestaurantId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [deleteName, setDeleteName] = useState("");
  const [cascadeId, setCascadeId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [showMobileSearch, setShowMobileSearch] = useState(false);

  // Notify parent about modal state changes

  const fetchRestaurants = async () => {
    setLoading(true);
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();
    if (!currentUser) {
      setRestaurants([]);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from("restaurants")
      .select("*")
      .eq("owner_id", currentUser?.id)
      .order("name");
    if (!error) {
      setRestaurants(data || []);
      if (!activeRestaurantId && (data?.length ?? 0) > 0) {
        const firstId = data[0].id;
        setActiveRestaurantId(firstId);
        // await supabase.auth.updateUser({ data: { active_restaurant_id: firstId } });
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRestaurants();
    supabase.auth.getUser().then(({ data }) => {
      setActiveRestaurantId(
        data?.user?.user_metadata?.active_restaurant_id || null
      );
    });
  }, []);

  const filteredRestaurants = restaurants.filter(
    (restaurant) =>
      restaurant.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (restaurant.address &&
        restaurant.address.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (restaurant.email &&
        restaurant.email.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const getTimeAgo = (dateString) => {
    if (!dateString) return "2 days ago";
    const date = new Date(dateString);
    const now = new Date();
    const diffInMs = now - date;
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

    if (diffInMinutes < 60) {
      return `${diffInMinutes} minutes ago`;
    } else if (diffInHours < 24) {
      return `${diffInHours} hours ago`;
    } else {
      return `${diffInDays} days ago`;
    }
  };

  return (
    <>
      <style jsx>{`
        .overflow-x-auto::-webkit-scrollbar {
          height: 6px;
        }
        .overflow-x-auto::-webkit-scrollbar-track {
          background: transparent;
        }
        .overflow-x-auto::-webkit-scrollbar-thumb {
          background: #d1d5db;
          border-radius: 3px;
        }
        .overflow-x-auto::-webkit-scrollbar-thumb:hover {
          background: #9ca3af;
        }

        .overflow-y-auto::-webkit-scrollbar {
          width: 8px;
        }
        .overflow-y-auto::-webkit-scrollbar-track {
          background: transparent;
          border-radius: 4px;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb {
          background: #d1d5db;
          border-radius: 4px;
          border: 2px solid #ffffff;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb:hover {
          background: #9ca3af;
        }
        .overflow-y-auto::-webkit-scrollbar-corner {
          background: transparent;
        }

        /* Add spacing between table rows */
        .table-row-spacing tr {
          height: 3.5rem; /* Increased row height */
        }
      `}</style>
      <Modal open={showForm} onClose={() => setShowForm(false)}>
        <RestaurantForm
          onCreated={() => {
            setShowForm(false);
            fetchRestaurants();
          }} 
        />
      </Modal>
      <div className="rounded-2xl">
        <div className="flex items-center justify-between mb-6">
          <div className="flex flex-col">
            <h1 className="font-bold text-xl md:text-2xl text-primary mb-2 font-sans">
              My locations
            </h1>
            <p className="text-sm text-primary font-medium">
              {filteredRestaurants.length} locations
            </p>
          </div>
          <div className="flex items-center gap-4">
            {/* Desktop Search Bar */}
            <div className="relative hidden md:block">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-3 pr-8 py-2 border border-gray-300 rounded-full text-sm w-48 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-400"
                />
                {searchTerm ? (
                  <button
                    onClick={() => setSearchTerm("")}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <FiX className="w-4 h-4" />
                  </button>
                ) : (
                  <FiSearch className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                )}
              </div>
            </div>

            {/* Mobile Search Icon */}
            <div className="relative md:hidden">
              {!showMobileSearch ? (
                <button
                  onClick={() => setShowMobileSearch(true)}
                  className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white border-none rounded-full w-10 h-10 text-xl font-semibold shadow-lg cursor-pointer flex items-center justify-center transition-all duration-200 hover:scale-105"
                >
                  <FiSearch className="w-4 h-4" />
                </button>
              ) : (
                <>
                  {/* Overlay */}
                  <div
                    className="fixed inset-0 bg-secondary/20 z-40"
                    onClick={() => {
                      setSearchTerm("");
                      setShowMobileSearch(false);
                    }}
                  />
                  {/* Search Popup */}
                  <div className="fixed top-20 left-4 right-4 z-50 bg-white rounded-lg shadow-xl border border-gray-200 p-4">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          placeholder="Search"
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="pl-3 pr-8 py-2 border border-gray-300 rounded-full text-sm w-full bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          autoFocus
                        />
                        {searchTerm ? (
                          <button
                            onClick={() => setSearchTerm("")}
                            className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                          >
                            <FiX className="w-4 h-4" />
                          </button>
                        ) : (
                          <FiSearch className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                        )}
                      </div>
                      <button
                        onClick={() => {
                          setSearchTerm("");
                          setShowMobileSearch(false);
                        }}
                        className="text-gray-600 font-medium text-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => setShowForm(true)}
              className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] hover:bg-blue-700 text-white border-none rounded-full w-10 h-10 text-xl font-semibold shadow-lg cursor-pointer flex items-center justify-center transition-all duration-200 hover:scale-105"
            >
              +
            </button>
          </div>
        </div>
        <div>
          {loading ? (
            <div className="flex items-center justify-center">
              <LoadingSpinner size="lg" color="blue" text="Loading..." />
            </div>
          ) : filteredRestaurants.length === 0 ? (
            <div className="text-gray-500 text-center py-10">
              {searchTerm
                ? "No locations found matching your search."
                : "No locations yet."}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden w-full">
              {/* Table Container with Horizontal Scroll */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px]">
                  {/* Table Header */}
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Location name
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Address
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Last Activity
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Email
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  {/* Table Rows */}
                  <tbody className="bg-white divide-y divide-gray-200 table-row-spacing">
                    {filteredRestaurants.map((restaurant, index) => (
                      <tr key={restaurant.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <div className="text-sm font-medium text-gray-900">
                              {restaurant.name || `Location ${index + 1}`}
                            </div>
                            {restaurant.is_mastermind === true && (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gradient-to-r from-[#1F74F2] to-[#7C3AED] text-white">
                                MASTERMIND
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-900">
                            {restaurant.address || `Address ${index + 1}`}
                            {restaurant.city && `, ${restaurant.city}`}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {getTimeAgo(restaurant.last_activity)}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-900">
                            {restaurant.email || ""}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center space-x-4">
                            <button
                              onClick={() => setEditRestaurant({ ...restaurant, index })}
                              disabled={restaurant.is_mastermind === true}
                              className={`${
                                restaurant.is_mastermind === true
                                  ? 'text-gray-400 cursor-not-allowed'
                                  : 'text-blue-600 hover:text-blue-800'
                              }`}
                              title={
                                restaurant.is_mastermind === true
                                  ? "MASTERMIND locations cannot be edited"
                                  : "Edit location"
                              }
                            >
                              <LuPencilLine className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                if (restaurant.is_mastermind === true) {
                                  showErrorToast("MASTERMIND locations cannot be deleted");
                                  return;
                                }
                                setDeleteId(restaurant.id);
                                setDeleteName(
                                  restaurant.name || `Location ${index + 1}`
                                );
                              }}
                              disabled={restaurant.is_mastermind === true}
                              className={`${
                                restaurant.is_mastermind === true
                                  ? 'text-gray-400 cursor-not-allowed'
                                  : 'text-red-600 hover:text-red-800'
                              }`}
                              title={
                                restaurant.is_mastermind === true
                                  ? "MASTERMIND locations cannot be deleted"
                                  : "Delete location"
                              }
                            >
                              <FiTrash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={!!deleteId}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) {
            setCascadeId(deleteId);
            setDeleteId(null);
          }
        }}
      >
        Are you sure you want to delete <b>{deleteName}</b>?
      </ConfirmDialog>

      <ConfirmDialog
        open={!!cascadeId}
        onCancel={() => setCascadeId(null)}
        onConfirm={async () => {
          const id = cascadeId;
          if (id) {
            try {
              // delete recipes first
              const { error: recipesError } = await supabase
                .from("recipes")
                .delete()
                .eq("restaurant_id", id);
              if (recipesError) throw recipesError;

              // delete restaurant
              const { error: restaurantError } = await supabase
                .from("restaurants")
                .delete()
                .eq("id", id);
              if (restaurantError) throw restaurantError;

              if (id === activeRestaurantId) {
                setActiveRestaurantId(null);
                // await supabase.auth.updateUser({ data: { active_restaurant_id: null } });
              }

              setCascadeId(null);
              setTimeout(fetchRestaurants, 300);
              showSuccessToast("Location deleted successfully!");
            } catch (error) {
              console.error("Error deleting location:", error);
              showErrorToast("Failed to delete location. Please try again.");
            }
          }
        }}
      >
        Deleting this restaurant will also delete <b>ALL</b> its recipes.
        Continue?
      </ConfirmDialog>
      <EditRestaurantModal
        open={!!editRestaurant}
        onClose={() => setEditRestaurant(null)}
        restaurant={editRestaurant}
        onSaved={fetchRestaurants}
      />
    </>
  );
}
