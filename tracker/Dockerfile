# Build stage
FROM maven:3.9.6-eclipse-temurin-17 AS build
WORKDIR /app

# Copy the pom.xml file to download dependencies (caches this layer)
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Copy the rest of the project source code
COPY src ./src

# Build the application package
RUN mvn clean package -DskipTests

# Run stage
FROM eclipse-temurin:17-jre-jammy
WORKDIR /app

# Copy the compiled jar from the build stage
COPY --from=build /app/target/*.jar app.jar

# Expose port (Render overrides this with PORT env var, but good practice)
EXPOSE 8081

# Start the application
ENTRYPOINT ["java", "-jar", "app.jar"]
