package sn.ism.gtsrb.web.dto;

/**
 * Score d'une classe candidate.
 *
 * @param classId numéro de la classe
 * @param label libellé du panneau
 * @param confidence probabilité entre 0 et 1
 */
public record ClassScoreResponse(Integer classId, String label, Double confidence) {}
