export default function RestaurantTopList({ restaurants, onAddClick }) {
  return (
    <div className="flex flex-row gap-3.5 overflow-x-auto items-center mb-7 py-1 min-h-18">
      {restaurants.map(r => (
        <div key={r.id} className="bg-white rounded-lg shadow-sm px-4.5 py-2.5 min-w-30 font-medium text-gray-800 font-sans text-sm">
          {r.name}
        </div>
      ))}
      <button 
        onClick={onAddClick} 
        className="bg-blue-500 text-white border-none rounded-lg w-10 h-10 text-2xl font-semibold shadow-sm cursor-pointer flex items-center justify-center ml-2 hover:bg-secondary transition-colors"
      >
        +
      </button>
    </div>
  );
}
