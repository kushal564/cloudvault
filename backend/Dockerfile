# ============================================================
# CloudVault Backend - Multi-stage Docker Build
# ============================================================

# --- Stage 1: Build ---
FROM eclipse-temurin:21-jdk AS build

WORKDIR /build

# Copy Maven wrapper and pom first (layer cache)
COPY .mvn/ .mvn/
COPY mvnw mvnw
COPY pom.xml pom.xml

# Copy source
COPY src/ src/

# Build (requires network — for Docker build only)
RUN chmod +x mvnw && ./mvnw package -DskipTests -q

# --- Stage 2: Runtime ---
FROM eclipse-temurin:21-jre

WORKDIR /app

# Create data directory for local storage fallback
RUN mkdir -p /app/data/files

# Copy the fat JAR (spring-boot repackaged)
COPY --from=build /build/target/cloudvault-backend-*.jar app.jar

# Non-root user for security
RUN addgroup --system cloudvault && adduser --system --ingroup cloudvault cloudvault
USER cloudvault

EXPOSE 8080

ENTRYPOINT ["java", \
  "-Djava.security.egd=file:/dev/./urandom", \
  "-Dspring.profiles.active=${SPRING_PROFILES_ACTIVE:-docker}", \
  "-jar", "app.jar"]
