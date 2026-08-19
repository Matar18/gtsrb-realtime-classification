# Construction et exécution séparées : l'image finale ne contient ni Maven ni
# le code source, seulement le JRE et le jar.
FROM maven:3.9-eclipse-temurin-21 AS builder

WORKDIR /build
# Les dépendances sont résolues avant la copie des sources : tant que le pom
# ne change pas, cette couche est réutilisée telle quelle.
COPY pom.xml .
RUN mvn -B dependency:go-offline

COPY src ./src
RUN mvn -B clean package -DskipTests


FROM eclipse-temurin:21-jre-alpine

RUN addgroup -S service && adduser -S service -G service
WORKDIR /srv

COPY --from=builder /build/target/*.jar application.jar
RUN chown service:service application.jar

USER service
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
    CMD wget --quiet --tries=1 --spider http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-jar", "application.jar"]
