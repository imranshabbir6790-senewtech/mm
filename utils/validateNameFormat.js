// utils/categoryValidation.js
export function validateAndFormatName(name) {
    if (!name || typeof name !== "string") {
        const err = new Error("name is required");
        err.status = 400;
        throw err;
    }

    const trimmed = name.trim();
    if (!trimmed) {
        const err = new Error("Name cannot be empty or only spaces");
        err.status = 400;
        throw err;
    }

    // Title Case -> Capitalize first letter of each word
    const formattedName = trimmed
        .split(/\s+/) 
        .map(word =>
            word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
        )
        .join(" ");

    return formattedName;
}
