import { useEffect, useState } from "react";
import { supabase } from "../services/supabase";
import LoadingSpinner from "./LoadingSpinner";
import { MdOutlinePerson } from "react-icons/md";
import AddUserPopup from "./AddUserPopup";

export default function AdminPanel() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAddUserPopupOpen, setIsAddUserPopupOpen] = useState(false);

  // Notify parent about modal state changes

  useEffect(() => {
    async function fetchUsers() {
      setLoading(true);
      try {
        // Mock user data for demonstration - replace with actual API call
        const mockUsers = [
          {
            id: 1,
            name: "John Doe",
            email: "johndoe@restaurant.com",
            role: "Admin",
            locations: [],
          },
          {
            id: 2,
            name: "John Doe",
            email: "johndoe@restaurant.com",
            role: "Admin",
            locations: [],
          },
          {
            id: 3,
            name: "John Doe",
            email: "johndoe@restaurant.com",
            role: "Admin",
            locations: [],
          },
          {
            id: 4,
            name: "Johnny Doe",
            email: "johnnydoe@restaurant.com",
            role: "Manager",
            locations: ["Location 1", "+2"],
          },
          {
            id: 5,
            name: "Jane D.",
            email: "janed@restaurant.com",
            role: "Admin",
            locations: [],
          },
          {
            id: 6,
            name: "John Doe",
            email: "johndoe@restaurant.com",
            role: "Admin",
            locations: [],
          },
        ];
        setUsers(mockUsers);
      } catch (error) {
        console.error("Error fetching users:", error);
      }
      setLoading(false);
    }
    fetchUsers();
  }, []);

  const handleRemoveUser = (userId) => {
    // Add remove user functionality here
    console.log("Remove user:", userId);
  };

  const handleEditAccess = (userId) => {
    // Add edit access functionality here
    console.log("Edit access for user:", userId);
  };

  const handleAddUser = (newUser) => {
    setUsers((prev) => [...prev, newUser]);
  };

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-primary">Admin Dashboard</h1>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsAddUserPopupOpen(true)}
            className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] hover:bg-blue-700 text-white px-9 py-2 rounded-xl font-medium transition-colors duration-200"
          >
            Add User
          </button>
          {/* <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center">
            <span className="text-white text-xs font-medium">JD</span>
          </div> */}
        </div>
      </div>

      <div className="flex flex-col mb-4 bg-white/50 rounded-lg p-4">
        <h2 className="text-md font-semibold text-primary mb-6">
          Users & Roles
        </h2>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <LoadingSpinner size="lg" color="gray" text="Loading..." />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {users.map((user, index) => (
              <div
                key={user.id}
                className="bg-[#f8fafc] rounded-lg shadow-md p-6 flex flex-col justify-between h-[200px]"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex">
                    <MdOutlinePerson className="text-primary text-xl mr-3" />
                    <div className="flex flex-col gap-3">
                      <h3 className="font-semibold text-primary text-sm">
                        {user.name}
                      </h3>
                      <p className="text-xs text-primary">{user.email}</p>
                      <p className="text-xs text-primary">Role: {user.role}</p>
                    </div>
                  </div>
                </div>

                {user.locations && user.locations.length > 0 && (
                  <div className="mb-4">
                    <div className="flex items-center gap-2 mb-2 ml-7 rounded-full">
                      {user.locations.map((location, locIndex) => (
                        <span
                          key={locIndex}
                          className="bg-gray-200 text-gray-700 text-xs px-2 py-1 rounded-full"
                        >
                          {location}
                        </span>
                      ))}
                      <button
                        onClick={() => handleEditAccess(user.id)}
                        className="text-secondary text-xs hover:text-secondary/60 transition-colors"
                      >
                        Edit access
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex justify-end mt-auto">
                  <button
                    onClick={() => handleRemoveUser(user.id)}
                    className="text-secondary text-xs hover:text-secondary/60 transition-colors cursor-pointer"
                  >
                    Remove user
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add User Popup */}
      <AddUserPopup
        isOpen={isAddUserPopupOpen}
        onClose={() => setIsAddUserPopupOpen(false)}
        onAddUser={handleAddUser}
      />
    </div>
  );
}
