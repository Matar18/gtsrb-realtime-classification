package sn.ism.gtsrb.domain.repository;

/**
 * Projection d'agrégation : combien de fois une classe a été prédite.
 *
 * @param classId numéro de la classe GTSRB
 * @param label libellé du panneau
 * @param count nombre de prédictions
 * @param averageConfidence confiance moyenne sur ces prédictions
 */
public record ClassCount(Integer classId, String label, Long count, Double averageConfidence) {}
