package sn.ism.gtsrb.web.dto;

/**
 * Une classe du référentiel GTSRB.
 *
 * @param classId numéro de la classe, de 0 à 42
 * @param label libellé du panneau en français
 */
public record TrafficSignClassResponse(Integer classId, String label) {}
