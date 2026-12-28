# Multi-stage Dockerfile for MoodGo Backend (Spring Boot 3.3 + Java 21)
# Works identically on Render Free Tier, Koyeb, Railway, and self-hosted VPS.

FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /workspace

# Copy Maven wrapper, mirror settings, and pom first for layer caching
COPY .mvn .mvn
COPY mvnw pom.xml maven-settings.xml ./
RUN chmod +x mvnw && ./mvnw -B -s maven-settings.xml -Dmaven.artifact.threads=2 dependency:go-offline

# Copy source and build fat JAR
COPY src src
RUN ./mvnw -B -s maven-settings.xml -Dmaven.artifact.threads=2 package -DskipTests

FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

# Run as non-root user for container security
RUN addgroup -S moodgo && adduser -S moodgo -G moodgo
COPY --from=build /workspace/target/moodgo-backend-*.jar /app/app.jar
RUN chown -R moodgo:moodgo /app
USER moodgo

EXPOSE 8080

# Tuned for 512MB cloud free tiers (Render/Koyeb); scales automatically on larger VPS RAM
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=70.0 -Djava.security.egd=file:/dev/./urandom"

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
