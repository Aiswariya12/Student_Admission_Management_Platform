# Stage 1: Build TypeScript + React + TanStack + Framer Motion frontend
FROM node:22-alpine AS frontend-build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY shared ./shared
COPY src ./src
RUN npx vite build

# Stage 2: Package Java 17 Spring Boot 3.3 backend with static frontend assets
FROM maven:3.9.6-eclipse-temurin-17 AS backend-build
WORKDIR /app/backend
COPY backend/pom.xml ./
RUN mvn -B dependency:go-offline
COPY backend/src ./src
COPY --from=frontend-build /app/dist ./src/main/resources/static
RUN mvn -B -DskipTests package

# Stage 3: Minimal JRE 17 runtime
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN apk add --no-cache ca-certificates
COPY --from=backend-build /app/backend/target/eduadmit-platform-2.4.0.jar app.jar
ENV PORT=8081
EXPOSE 8081
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
