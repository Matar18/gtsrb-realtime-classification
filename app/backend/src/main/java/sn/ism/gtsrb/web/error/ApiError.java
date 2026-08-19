package sn.ism.gtsrb.web.error;

import java.time.Instant;
import java.util.Map;

/**
 * Format unique des erreurs renvoyées par le backend.
 *
 * <p>Il reprend celui du service FastAPI : le front n'a ainsi qu'une seule
 * forme d'erreur à savoir interpréter, quelle que soit la couche qui a échoué.
 *
 * @param code identifiant stable de l'erreur
 * @param message message lisible
 * @param timestamp instant de l'erreur
 * @param details précisions optionnelles, par exemple les champs invalides
 */
public record ApiError(String code, String message, Instant timestamp, Map<String, String> details) {

    public static ApiError of(String code, String message) {
        return new ApiError(code, message, Instant.now(), null);
    }

    public static ApiError of(String code, String message, Map<String, String> details) {
        return new ApiError(code, message, Instant.now(), details);
    }

    /** Enveloppe attendue par le front : {@code {"error": {...}}}. */
    public Map<String, ApiError> wrapped() {
        return Map.of("error", this);
    }
}
