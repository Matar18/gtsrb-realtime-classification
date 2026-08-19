package sn.ism.gtsrb.web.error;

import feign.RetryableException;
import jakarta.validation.ConstraintViolationException;
import org.springframework.cloud.client.circuitbreaker.NoFallbackAvailableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import java.util.HashMap;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import sn.ism.gtsrb.client.error.PredictionServiceException;

/**
 * Traduction centralisée des exceptions en réponses HTTP.
 *
 * <p>Aucun contrôleur n'attrape d'exception : tout remonte ici. Le format de
 * réponse est donc uniforme, et une nouvelle erreur métier se traite en un seul
 * endroit.
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    /**
     * Erreur remontée par le service de prédiction.
     *
     * <p>Le statut dépend de la responsabilité : une image illisible est une
     * faute de l'appelant (422), une panne du service en est une autre (503).
     * Renvoyer 500 dans les deux cas priverait le front de toute possibilité de
     * réagir intelligemment.
     */
    @ExceptionHandler(PredictionServiceException.class)
    public ResponseEntity<Map<String, ApiError>> handlePredictionService(
            PredictionServiceException exception) {

        HttpStatus statut =
                exception.isClientFault()
                        ? HttpStatus.UNPROCESSABLE_ENTITY
                        : HttpStatus.SERVICE_UNAVAILABLE;

        return ResponseEntity.status(statut)
                .body(ApiError.of(exception.getCode(), exception.getMessage()).wrapped());
    }

    /** Le service de prédiction est injoignable : délai dépassé, connexion refusée. */
    @ExceptionHandler(RetryableException.class)
    public ResponseEntity<Map<String, ApiError>> handleUnreachable(RetryableException exception) {
        log.error("Service de prédiction injoignable : {}", exception.getMessage());

        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(
                        ApiError.of(
                                        "prediction_service_unreachable",
                                        "Le service de prédiction ne répond pas. Réessayez dans un instant.")
                                .wrapped());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, ApiError>> handleValidation(
            MethodArgumentNotValidException exception) {

        Map<String, String> champs = new HashMap<>();
        exception.getBindingResult()
                .getFieldErrors()
                .forEach(erreur -> champs.put(erreur.getField(), erreur.getDefaultMessage()));

        return ResponseEntity.badRequest()
                .body(
                        ApiError.of("validation_error", "Requête invalide.", champs)
                                .wrapped());
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<Map<String, ApiError>> handleConstraint(
            ConstraintViolationException exception) {

        return ResponseEntity.badRequest()
                .body(ApiError.of("validation_error", exception.getMessage()).wrapped());
    }

    @ExceptionHandler(MissingServletRequestPartException.class)
    public ResponseEntity<Map<String, ApiError>> handleMissingPart(
            MissingServletRequestPartException exception) {

        return ResponseEntity.badRequest()
                .body(
                        ApiError.of(
                                        "missing_file",
                                        "Aucun fichier reçu. Le champ attendu est « file ».")
                                .wrapped());
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<Map<String, ApiError>> handleMissingParam(
            MissingServletRequestParameterException exception) {

        return ResponseEntity.badRequest()
                .body(
                        ApiError.of(
                                        "missing_parameter",
                                        "Paramètre obligatoire absent : " + exception.getParameterName())
                                .wrapped());
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, ApiError>> handleTooLarge(
            MaxUploadSizeExceededException exception) {

        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(
                        ApiError.of("image_too_large", "L'image dépasse la taille autorisée.")
                                .wrapped());
    }

    /**
     * Le coupe-circuit enveloppe toute exception dans {@code NoFallbackAvailableException}.
     *
     * <p>Sans ce déballage, une image illisible — une simple faute de saisie —
     * remonterait au front en 500. On récupère donc la cause réelle et on la
     * traite comme si le coupe-circuit n'était pas là. C'est le prix à payer
     * pour la protection qu'il apporte, et il est facile de l'oublier : les
     * tests unitaires, qui simulent le service, ne le voient pas.
     */
    @ExceptionHandler(NoFallbackAvailableException.class)
    public ResponseEntity<Map<String, ApiError>> handleCircuitBreaker(
            NoFallbackAvailableException exception) {

        Throwable cause = exception.getCause();

        if (cause instanceof PredictionServiceException metier) {
            return handlePredictionService(metier);
        }

        if (cause instanceof RetryableException injoignable) {
            return handleUnreachable(injoignable);
        }

        log.error("Appel au service de prédiction interrompu par le coupe-circuit", exception);

        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(
                        ApiError.of(
                                        "prediction_service_unavailable",
                                        "Le service de prédiction est momentanément indisponible.")
                                .wrapped());
    }

    /** Requête sans corps multipart : le type de contenu attendu n'est pas fourni. */
    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<Map<String, ApiError>> handleUnsupportedMediaType(
            HttpMediaTypeNotSupportedException exception) {

        return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
                .body(
                        ApiError.of(
                                        "unsupported_media_type",
                                        "Type de contenu absent ou non pris en charge. "
                                                + "Envoyez l'image en multipart/form-data, champ « file ».")
                                .wrapped());
    }

    /** Filet de sécurité : rien ne doit remonter au client sous forme de trace Java. */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, ApiError>> handleUnexpected(Exception exception) {
        log.error("Erreur inattendue", exception);

        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(
                        ApiError.of("internal_error", "Une erreur interne est survenue.")
                                .wrapped());
    }
}
