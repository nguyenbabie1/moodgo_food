# Multi-stage Dockerfile for MoodGo Backend (Spring Boot 3.3 + Java 21)
# Works identically on Render Free Tier, Koyeb, Railway, and self-hosted VPS.

FROM maven:3.9.9-eclipse-temurin-21-alpine AS build
WORKDIR /workspace

# Copy pom and Google Maven mirror settings first for layer caching (avoids repo.maven.apache.org 429)
COPY pom.xml maven-settings.xml ./
RUN mvn -B -s maven-settings.xml -Dmaven.artifact.threads=2 dependency:go-offline

# Copy source and build fat JAR
COPY src src
RUN mvn -B -s maven-settings.xml -Dmaven.artifact.threads=2 package -DskipTests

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
