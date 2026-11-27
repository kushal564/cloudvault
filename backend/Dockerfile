
# ============================================================
# CloudVault Backend - Multi-stage Docker Build
# ============================================================

# --- Stage 1: Build ---
FROM eclipse-temurin:21-jdk-jammy AS build

WORKDIR /build

# Install Maven
RUN apt-get update && apt-get install -y maven \
  && rm -rf /var/lib/apt/lists/*

# Copy POM and pre-fetch dependencies
COPY pom.xml pom.xml
RUN mvn dependency:go-offline -B || true

# Copy source and package
COPY src src
RUN mvn clean package -DskipTests -B


# --- Stage 2: Runtime ---
FROM eclipse-temurin:21-jre-jammy

# Install curl for Docker health checks
RUN apt-get update && apt-get install -y --no-install-recommends curl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Create storage directory
RUN mkdir -p /app/data/files

# Copy the built JAR
COPY --from=build /build/target/cloudvault-backend-*.jar app.jar

# Run as non-root user
RUN addgroup --system cloudvault \
  && adduser --system --ingroup cloudvault cloudvault \
  && chown -R cloudvault:cloudvault /app

USER cloudvault

EXPOSE 8080

# Health check
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD curl -f http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["sh", "-c", "exec java -Djava.security.egd=file:/dev/./urandom -Dspring.profiles.active=${SPRING_PROFILES_ACTIVE:-docker} -jar app.jar"]
