
# ============================================================
# CloudVault Backend - Multi-stage Docker Build
# ============================================================

# --- Stage 1: Build ---
FROM eclipse-temurin:21-jdk-jammy AS build

WORKDIR /build

RUN apt-get update && apt-get install -y maven \
  && rm -rf /var/lib/apt/lists/*

COPY pom.xml pom.xml
RUN mvn dependency:go-offline -B || true

COPY src src
RUN mvn clean package -DskipTests -B

# --- Stage 2: Runtime ---
FROM eclipse-temurin:21-jre-jammy

RUN apt-get update && apt-get install -y --no-install-recommends curl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

RUN mkdir -p /app/data/files

COPY --from=build /build/target/cloudvault-backend-*.jar app.jar

RUN addgroup --system cloudvault \
  && adduser --system --ingroup cloudvault cloudvault \
  && chown -R cloudvault:cloudvault /app

USER cloudvault

# Default port; Render supplies PORT at runtime
EXPOSE 8080

# Dynamic health check port
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=5 \
  CMD curl -f http://localhost:${PORT:-8080}/actuator/health || exit 1
ENTRYPOINT ["sh", "-c", "exec java -Xms128m -Xmx320m -XX:MaxMetaspaceSize=128m -XX:+UseSerialGC -Djava.security.egd=file:/dev/./urandom -Dserver.port=${PORT:-8080} -Dspring.profiles.active=${SPRING_PROFILES_ACTIVE:-docker} -jar app.jar"]
