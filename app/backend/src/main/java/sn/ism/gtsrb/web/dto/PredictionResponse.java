package sn.ism.gtsrb.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Résultat d'une reconnaissance, tel que le reçoit le front Angular.
 *
 * <p>Distinct du DTO du client Feign : il porte en plus l'identifiant en base,
 * l'horodatage et le temps aller-retour, dont FastAPI n'a pas connaissance.
 *
 * @param id identifiant de la prédiction conservée
 * @param classId numéro de la classe GTSRB
 * @param label libellé du panneau
 * @param confidence probabilité entre 0 et 1
 * @param reliable faux si la confiance est sous le seuil : ne pas afficher tel quel
 * @param candidates classes les plus probables
 * @param inferenceMs temps d'inférence pur, mesuré par le service de prédiction
 * @param roundTripMs temps total vu par le backend, transport compris
 * @param source origine de la prédiction
 * @param createdAt date d'enregistrement
 */
public record PredictionResponse(
        UUID id,
        Integer classId,
        String label,
        Double confidence,
        Boolean reliable,
        List<ClassScoreResponse> candidates,
        Double inferenceMs,
        Double roundTripMs,
        String source,
        Instant createdAt) {}
