export default function ConfirmDialog({ open, onConfirm, onCancel, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-4 sm:p-8 w-full max-w-sm sm:min-w-80 text-center">
        <div className="mb-4 sm:mb-6">{children}</div>
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-0 sm:justify-center">
          <button
            onClick={onConfirm}
            className="bg-red-600 text-white border-none rounded-lg px-4 sm:px-6 py-2.5 font-semibold text-sm sm:text-base cursor-pointer hover:bg-red-700 transition-colors w-full sm:w-auto sm:mr-3"
          >
            Delete
          </button>
          <button
            onClick={onCancel}
            className="bg-blue-100 text-gray-800 border-none rounded-lg px-4 sm:px-6 py-2.5 font-semibold text-sm sm:text-base cursor-pointer hover:bg-blue-200 transition-colors w-full sm:w-auto"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
