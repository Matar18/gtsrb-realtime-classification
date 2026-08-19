package sn.ism.gtsrb.client.dto;

/**
 * Score d'une classe, tel que le renvoie le service FastAPI.
 *
 * @param classId numéro de la classe, de 0 à 42
 * @param label libellé du panneau en français
 * @param confidence probabilité entre 0 et 1
 */
public record ClassScoreDto(Integer classId, String label, Double confidence) {}
