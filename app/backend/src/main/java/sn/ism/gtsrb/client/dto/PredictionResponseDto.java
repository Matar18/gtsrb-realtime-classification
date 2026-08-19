package sn.ism.gtsrb.client.dto;

import java.util.List;

/**
 * Réponse du service de prédiction.
 *
 * <p>Ce type reflète le contrat de FastAPI et rien d'autre. Il n'est jamais
 * exposé au front : le backend le traduit en son propre DTO. Sans cette
 * séparation, une évolution de l'API du modèle se propagerait jusqu'à Angular.
 *
 * @param classId classe reconnue
 * @param label libellé du panneau
 * @param confidence probabilité de la classe reconnue
 * @param reliable faux si la confiance est sous le seuil du service
 * @param threshold seuil appliqué par le service
 * @param candidates classes les plus probables, par ordre décroissant
 * @param inferenceMs temps d'inférence pur, en millisecondes
 */
public record PredictionResponseDto(
        Integer classId,
        String label,
        Double confidence,
        Boolean reliable,
        Double threshold,
        List<ClassScoreDto> candidates,
        Double inferenceMs) {}
