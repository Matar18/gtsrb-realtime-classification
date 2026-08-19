package sn.ism.gtsrb.web.dto;

/**
 * Statistiques d'une classe de panneau.
 *
 * @param classId numéro de la classe
 * @param label libellé du panneau
 * @param count nombre de fois où elle a été prédite
 * @param averageConfidence confiance moyenne sur ces prédictions
 */
public record ClassStatsResponse(
        Integer classId, String label, long count, Double averageConfidence) {}
