package sn.ism.gtsrb.web.dto;

import java.util.List;

/**
 * Statistiques agrégées sur l'ensemble des prédictions conservées.
 *
 * @param total nombre total de prédictions
 * @param last24h nombre de prédictions des dernières 24 heures
 * @param unreliableCount prédictions dont la confiance était sous le seuil
 * @param unreliableRate part de ces prédictions, entre 0 et 1
 * @param averageConfidence confiance moyenne
 * @param averageInferenceMs temps d'inférence moyen
 * @param averageRoundTripMs temps aller-retour moyen
 * @param byClass répartition par classe, de la plus fréquente à la plus rare
 */
public record PredictionStatsResponse(
        long total,
        long last24h,
        long unreliableCount,
        double unreliableRate,
        Double averageConfidence,
        Double averageInferenceMs,
        Double averageRoundTripMs,
        List<ClassStatsResponse> byClass) {}
