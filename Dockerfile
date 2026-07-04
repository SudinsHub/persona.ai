FROM node:18-alpine

WORKDIR /app

# Install dependencies first (leverage Docker layer caching)
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source code
COPY . .

# Build Next.js app
RUN npm run build

# Set environment variables for production
ENV NODE_ENV=production
ENV PORT=9000
ENV HOSTNAME="0.0.0.0"

# Expose port 9000
EXPOSE 9000

# Start the Next.js production server
CMD ["npm", "run", "start"]
