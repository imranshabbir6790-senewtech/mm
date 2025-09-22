# Use official Node.js 20 image
FROM node:20

# Set the working directory in the container
WORKDIR /app

# Copy only package.json and package-lock.json for caching
COPY package*.json ./

# Install only production dependencies
RUN npm install

# Copy the rest of the application
COPY . .

# Expose the app's port
EXPOSE 3027

# Start the server
CMD ["npm", "start"]

