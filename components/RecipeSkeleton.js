import React from 'react';

const SkeletonLoader = () => {
  return (
    <div className="w-full">
      {/* Header Skeleton */}
      <div className="flex flex-row justify-between items-center mb-4">
        <div className="h-8 bg-gray-200 rounded w-1/4 animate-pulse"></div>
        <div className="flex items-center gap-4">
          <div className="h-10 bg-gray-200 rounded-full w-48 animate-pulse hidden md:block"></div>
          <div className="h-10 bg-gray-200 rounded-lg w-24 animate-pulse"></div>
        </div>
      </div>

      {/* Categories Skeleton */}
      <div className="flex flex-col bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden px-5">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="border-b border-gray-200 last:border-b-0 py-3">
            <div className="flex items-center justify-between">
              <div className="h-5 bg-gray-200 rounded w-1/3 animate-pulse"></div>
              <div className="h-6 w-6 bg-gray-200 rounded-full animate-pulse"></div>
            </div>
            <div className="mt-4 mb-4">
              <div className="bg-gray-50 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr>
                        <th className="px-4 py-2 w-1/4"><div className="h-4 bg-gray-200 rounded animate-pulse"></div></th>
                        <th className="px-4 py-2 w-1/2"><div className="h-4 bg-gray-200 rounded animate-pulse"></div></th>
                        <th className="px-4 py-2 w-1/4"><div className="h-4 bg-gray-200 rounded animate-pulse"></div></th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...Array(2)].map((_, j) => (
                        <tr key={j} className="border-t border-gray-200">
                          <td className="px-4 py-3"><div className="h-4 bg-gray-200 rounded animate-pulse"></div></td>
                          <td className="px-4 py-3"><div className="h-4 bg-gray-200 rounded animate-pulse"></div></td>
                          <td className="px-4 py-3"><div className="h-4 bg-gray-200 rounded animate-pulse"></div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SkeletonLoader;
