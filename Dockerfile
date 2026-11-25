# ============================================================
# CloudVault Backend - Multi-stage Docker Build
# ============================================================

# --- Stage 1: Build ---
FROM eclipse-temurin:21-jdk-jammy AS build

WORKDIR /build

# Install Maven
RUN apt-get update && apt-get install -y maven && rm -rf /var/lib/apt/lists/*

# Copy POM and pre-fetch dependencies (layer cache)
COPY backend/pom.xml pom.xml
RUN mvn dependency:go-offline -B || true

# Copy source and package
COPY backend/src src
RUN mvn clean package -DskipTests -B

# --- Stage 2: Runtime ---
FROM eclipse-temurin:21-jre-jammy

WORKDIR /app

# Create storage directory for local storage fallback
RUN mkdir -p /app/data/files

# Copy the built JAR from build stage
COPY --from=build /build/target/cloudvault-backend-*.jar app.jar

# Security: Non-root user
RUN addgroup --system cloudvault && adduser --system --ingroup cloudvault cloudvault \
    && chown -R cloudvault:cloudvault /app
USER cloudvault

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD curl -f http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["java", \
  "-Djava.security.egd=file:/dev/./urandom", \
  "-Dspring.profiles.active=${SPRING_PROFILES_ACTIVE:-docker}", \
  "-jar", "app.jar"]
