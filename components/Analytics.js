import { useState, useEffect } from "react";
import { HiChevronDown, HiChevronUp } from "react-icons/hi";
import { useGetCreditsQuery, useGetUsageQuery, useGetFaqsQuery, useGetFaqsCategoriesQuery } from "../services/api/Api";
import { supabase } from "../services/supabase";

export default function Analytics() {
  const [selectedLocation, setSelectedLocation] = useState("All Locations");
  const [isSelectFocused, setIsSelectFocused] = useState(false);
  const [activeRestaurantId, setActiveRestaurantId] = useState(null);
  const [expandedFaqs, setExpandedFaqs] = useState(new Set());
  
  // Date range state for usage data
  const [dateRange, setDateRange] = useState({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days ago
    to: new Date().toISOString().split('T')[0] // Today
  });

  // Get active restaurant ID from user session
  useEffect(() => {
    const getActiveRestaurantId = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.user_metadata?.active_restaurant_id) {
        setActiveRestaurantId(user.user_metadata.active_restaurant_id);
      }
    };
    getActiveRestaurantId();
  }, []);

  // Fetch credits data
  const { data: creditsData, isLoading: creditsLoading, error: creditsError } = useGetCreditsQuery();
  
  // Fetch usage data with date range
  const { data: usageData, isLoading: usageLoading, error: usageError } = useGetUsageQuery({
    from: dateRange.from,
    to: dateRange.to
  });

  // Fetch FAQs data
  const { data: faqsData, isLoading: faqsLoading, error: faqsError } = useGetFaqsQuery();

  // Fetch FAQs categories data
  const { data: faqsCategoriesData, isLoading: faqsCategoriesLoading, error: faqsCategoriesError } = useGetFaqsCategoriesQuery();

  // Function to assign colors to categories
  const getCategoryColor = (categoryName) => {
    const colorMap = {
      "Allergens": "var(--secondary-color)",
      "Ingredients": "var(--accent-pink)", 
      "Pairing": "var(--accent-yellow)",
      "Upsell": "var(--accent-red)",
      "Other": "#6b7280" // gray for other categories
    };
    return colorMap[categoryName] || "#6b7280";
  };

  // Process FAQs data from API
  const frequentlyAskedQuestions = faqsData?.faqs || [];

  // Process FAQs categories data from API
  const categoryData = faqsCategoriesData?.categories?.map(category => ({
    name: category.name,
    percentage: parseFloat(category.percentage),
    color: getCategoryColor(category.name)
  })) || [];

  // Calculate SVG paths for donut chart dynamically
  const calculateDonutPaths = () => {
    if (!categoryData || categoryData.length === 0) return [];
    
    const radius = 17;
    const circumference = 2 * Math.PI * radius;
    let currentOffset = 0;

    return categoryData.map((category) => {
      const percentage = category.percentage;
      const strokeDasharray = (percentage / 100) * circumference;
      const remainingCircumference = circumference - strokeDasharray;

      const pathData = {
        strokeDasharray: `${strokeDasharray}, ${remainingCircumference}`,
        strokeDashoffset: -currentOffset,
        color: category.color,
      };

      // Update offset for next segment
      currentOffset += strokeDasharray;

      return pathData;
    });
  };

  const donutPaths = calculateDonutPaths();

  // Process usage data for chart display
  const processUsageData = () => {
    if (!usageData || !Array.isArray(usageData)) return [];
    
    return usageData.map(day => ({
      date: new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      usage: Math.abs(day.total_change), // Convert negative values to positive for display
      totalChange: day.total_change
    }));
  };

  const processedUsageData = processUsageData();

  // Calculate total credits used in the date range
  const totalCreditsUsed = processedUsageData.reduce((total, day) => total + Math.abs(day.totalChange), 0);

  // Format credit numbers with commas
  const formatCredits = (num) => {
    return num?.toLocaleString() || '0';
  };

  // Handle date range changes
  const handleDateRangeChange = (field, value) => {
    setDateRange(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Handle FAQ expansion toggle
  const toggleFaqExpansion = (faqId) => {
    setExpandedFaqs(prev => {
      const newSet = new Set(prev);
      if (newSet.has(faqId)) {
        newSet.delete(faqId);
      } else {
        newSet.add(faqId);
      }
      return newSet;
    });
  };

  // Get current tier information
  const currentTier = creditsData?.user?.tier || 'Unknown';
  const remainingCredits = creditsData?.credits?.remaining || 0;
  const totalCredits = creditsData?.credits?.total || 0;
  const monthlyCredits = creditsData?.credits?.monthly || 0;
  const pricePerMonth = creditsData?.tierDetails?.pricePerMonth || 0;
  const extraBundlePrice = creditsData?.tierDetails?.extraBundlePrice || 0;
  const extraCreditsBundle = creditsData?.tierDetails?.extraCreditsBundle || 0;

  return ( 
    <>
      <div className="w-full">
        <h1 className="text-2xl font-semibold text-slate-900 mb-2">
          Analytics
        </h1>
        <h2 className="text-sm text-slate-600 mb-8">Restaurant Overview</h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column - Two panels stacked */}
          <div className="space-y-6">
            {/* Top Left - Most Frequently Asked Questions */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <h3 className="text-sm font-semibold text-slate-800 mb-4">
                Most Frequently Asked Questions
              </h3>
              <div className="max-h-56 overflow-y-auto pr-2 custom-scrollbar">
                {faqsLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="animate-pulse">
                        <div className="h-4 bg-gray-200 rounded w-full mb-2"></div>
                        <div className="h-3 bg-gray-100 rounded w-3/4"></div>
                        {i < 4 && <div className="border-t border-gray-200 mt-3"></div>}
                      </div>
                    ))}
                  </div>
                ) : faqsError ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="text-sm text-red-500">Error loading FAQs</div>
                  </div>
                                 ) : frequentlyAskedQuestions.length > 0 ? (
                   <div className="space-y-0">
                     {frequentlyAskedQuestions.map((faq, index) => {
                       const isExpanded = expandedFaqs.has(faq.id || index);
                       return (
                         <div key={index}>
                           <div 
                             className="flex items-center justify-between py-3 cursor-pointer hover:bg-gray-50 rounded px-2 -mx-2"
                             onClick={() => toggleFaqExpansion(faq.id || index)}
                           >
                             <p className="text-slate-700 text-sm font-semibold flex-1 pr-2">{faq.question}</p>
                             {faq.answer && (
                               <div className="flex-shrink-0">
                                 {isExpanded ? (
                                   <HiChevronUp className="w-4 h-4 text-slate-500" />
                                 ) : (
                                   <HiChevronDown className="w-4 h-4 text-slate-500" />
                                 )}
                               </div>
                             )}
                           </div>
                           {faq.answer && isExpanded && (
                             <div className="px-2 -mx-2 pb-3">
                               <p className="text-slate-600 text-sm font-medium">{faq.answer}</p>
                             </div>
                           )}
                           {index < frequentlyAskedQuestions.length - 1 && (
                             <div className="border-t border-slate-200"></div>
                           )}
                         </div>
                       );
                     })}
                   </div>
                 ) : (
                  <div className="flex items-center justify-center py-8">
                    <div className="text-sm text-gray-500">No FAQs available for this restaurant</div>
                  </div>
                )}
              </div>
              <style jsx>{`
                .custom-scrollbar::-webkit-scrollbar {
                  width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                  background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                  background: #e5e7eb;
                  border-radius: 3px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                  background: #d1d5db;
                }
                .custom-scrollbar::-webkit-scrollbar-button {
                  display: none;
                }
              `}</style>
            </div>

            {/* Bottom Left - Category Donut */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <h3 className="text-sm font-semibold text-slate-800 mb-6">
                Most Frequently Asked Questions - by category
              </h3>
              <div className="flex items-center justify-center">
                {/* Donut Chart - Center Left */}
                <div className="relative w-44 h-44 mr-8">
                  {faqsCategoriesLoading ? (
                    <div className="w-48 h-48 flex items-center justify-center">
                      <div className="animate-pulse">
                        <div className="w-32 h-32 bg-gray-200 rounded-full"></div>
                      </div>
                    </div>
                  ) : faqsCategoriesError ? (
                    <div className="w-48 h-48 flex items-center justify-center">
                      <div className="text-sm text-red-500">Error loading data</div>
                    </div>
                  ) : categoryData.length > 0 ? (
                    <svg className="w-48 h-48 transform -rotate-90" viewBox="0 0 42 42">
                      {donutPaths.map((pathData, index) => (
                        <circle
                          key={index}
                          cx="21"
                          cy="21"
                          r="15.915"
                          fill="transparent"
                          stroke={pathData.color}
                          strokeWidth="3"
                          strokeDasharray={pathData.strokeDasharray}
                          strokeDashoffset={pathData.strokeDashoffset}
                        />
                      ))}
                    </svg>
                  ) : (
                    <div className="w-48 h-48 flex items-center justify-center">
                      <div className="text-sm text-gray-500">No data available</div>
                    </div>
                  )}
                </div>

                {/* Legend - Right side */}
                <div className="space-y-3">
                  {faqsCategoriesLoading ? (
                    <div className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="flex items-center animate-pulse">
                          <div className="w-3 h-3 bg-gray-200 rounded-full mr-3"></div>
                          <div className="h-3 bg-gray-200 rounded w-20"></div>
                        </div>
                      ))}
                    </div>
                  ) : faqsCategoriesError ? (
                    <div className="text-sm text-red-500">Error loading categories</div>
                  ) : categoryData.length > 0 ? (
                    categoryData.map((category, index) => (
                      <div key={index} className="flex items-center">
                        <div
                          className="w-3 h-3 rounded-full mr-3"
                          style={{ backgroundColor: category.color }}
                        />
                        <span className="text-xs text-slate-700">
                          {category.percentage}% - {category.name}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-sm text-gray-500">No category data available</div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Credit Usage */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-sm font-semibold text-slate-800">
                Credit Usage
              </h3>
              <button className="bg-gradient-to-r from-[#4F7DFF] to-[#6C4DFF] text-white px-5 py-2 rounded-lg text-sm font-semibold shadow-md hover:shadow-lg transition cursor-pointer">
                Add Credits
              </button>
            </div>

            {/* Tier Information */}
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-blue-900">Current Tier: {currentTier}</p>
                  {pricePerMonth > 0 && (
                    <p className="text-xs text-blue-700">${pricePerMonth}/month</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-xs text-blue-700">Extra Bundle</p>
                  <p className="text-sm font-medium text-blue-900">${extraBundlePrice} for {extraCreditsBundle} credits</p>
                </div>
              </div>
            </div>

            <div className="mb-4">
              <div className="relative">
                <select
                  value={selectedLocation}
                  onChange={(e) => {
                    setSelectedLocation(e.target.value);
                    setTimeout(() => setIsSelectFocused(false), 100);
                  }}
                  onFocus={() => setIsSelectFocused(true)}
                  onBlur={() => setIsSelectFocused(false)}
                  className="w-full p-2 border border-slate-300 rounded-md text-xs text-slate-700 appearance-none pr-10"
                >
                  <option>Select location</option>
                  <option>All Locations</option>
                  <option>Location 1</option>
                  <option>Location 2</option>
                </select>
                <HiChevronDown
                  className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none transition-transform duration-200 ${
                    isSelectFocused ? "rotate-180" : ""
                  }`}
                />
              </div>
            </div>

            {/* Credit Display */}
            <div className="flex items-center justify-center mt-8">
              {creditsLoading ? (
                <div className="flex items-center">
                  <div className="relative w-32 h-32 mr-6">
                    <div className="animate-pulse">
                      <div className="w-32 h-32 bg-gray-200 rounded-full"></div>
                    </div>
                  </div>
                  <div className="animate-pulse">
                    <div className="h-4 bg-gray-200 rounded w-32 mb-2"></div>
                    <div className="h-3 bg-gray-100 rounded w-24"></div>
                  </div>
                </div>
              ) : creditsError ? (
                <div className="text-center">
                  <div className="w-32 h-32 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-red-500 text-2xl">⚠️</span>
                  </div>
                  <p className="text-sm text-red-500">Error loading credits</p>
                </div>
              ) : (
                <>
                  {/* Donut Chart */}
                  <div className="relative w-32 h-32 mr-6">
                    <svg
                      className="w-32 h-32 transform -rotate-90"
                      viewBox="0 0 36 36"
                    >
                      <path
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        fill="none"
                        stroke="#e5e7eb"
                        strokeWidth="3"
                      />
                      <path
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        fill="none"
                        stroke="#3b82f6"
                        strokeWidth="3"
                        strokeDasharray={`${(remainingCredits / totalCredits) * 100}, 100`}
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-bold text-slate-800">{formatCredits(remainingCredits)}</span>
                    </div>
                  </div>
                  <div className="text-sm font-medium text-slate-700">
                    {formatCredits(remainingCredits)} credits left out of {formatCredits(totalCredits)}
                    {monthlyCredits > 0 && (
                      <div className="text-xs text-slate-500 mt-1">
                        +{formatCredits(monthlyCredits)} monthly
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Date Range Selection */}
            <div className="mt-8">
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                Credit usage in time
              </h3>
              <div className="flex gap-2 mb-4">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">From</label>
                  <input
                    type="date"
                    value={dateRange.from}
                    onChange={(e) => handleDateRangeChange('from', e.target.value)}
                    className="px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">To</label>
                  <input
                    type="date"
                    value={dateRange.to}
                    onChange={(e) => handleDateRangeChange('to', e.target.value)}
                    className="px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
              
              {/* Usage Summary */}
              {usageLoading ? (
                <div className="mb-3 p-2 bg-gray-50 rounded">
                  <div className="animate-pulse">
                    <div className="h-3 bg-gray-200 rounded w-48"></div>
                  </div>
                </div>
              ) : (
                <div className="mb-3 p-2 bg-gray-50 rounded text-xs text-gray-600">
                  Total credits used in this period: <span className="font-medium">{formatCredits(totalCreditsUsed)}</span>
                </div>
              )}

              {/* Usage Chart */}
              {usageLoading ? (
                <div className="h-48 bg-gradient-to-r from-gray-100 to-gray-50 rounded-lg flex items-end justify-between p-2">
                  {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <div
                      key={i}
                      className="bg-gray-200 rounded-t w-2 animate-pulse"
                      style={{ height: `${Math.random() * 120 + 20}px` }}
                    ></div>
                  ))}
                </div>
              ) : usageError ? (
                <div className="h-48 flex items-center justify-center">
                  <div className="text-sm text-red-500">Error loading usage data</div>
                </div>
              ) : processedUsageData.length > 0 ? (
                <div className="h-48 bg-gradient-to-r from-blue-100 to-blue-50 rounded-lg flex items-end justify-between p-2 overflow-hidden">
                  {processedUsageData.map((day, index) => {
                    // Calculate max height to prevent bars from going outside container
                    const maxHeight = 180; // 48 * 3.75 (h-48 = 12rem = 192px, minus padding)
                    const barHeight = Math.min(Math.max(day.usage * 4, 4), maxHeight);
                    
                    return (
                      <div
                        key={index}
                        className="bg-blue-500 rounded-t w-2 relative group"
                        style={{ height: `${barHeight}px` }}
                        title={`${day.date}: ${day.usage} credits used`}
                      >
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1 px-2 py-1 bg-gray-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
                          {day.date}: {day.usage}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="h-48 flex items-center justify-center">
                  <div className="text-sm text-gray-500">No usage data for this period</div>
                </div>
              )}
              
              {/* X-axis labels */}
              {processedUsageData.length > 0 && (
                <div className="flex justify-between text-xs text-gray-500 mt-2">
                  <span>{processedUsageData[0]?.date}</span>
                  <span>{processedUsageData[Math.floor(processedUsageData.length / 2)]?.date}</span>
                  <span>{processedUsageData[processedUsageData.length - 1]?.date}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
