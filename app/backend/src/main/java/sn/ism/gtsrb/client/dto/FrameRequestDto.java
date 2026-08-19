package sn.ism.gtsrb.client.dto;

/**
 * Image d'un flux vidéo transmise au service de prédiction.
 *
 * @param image image encodée en base64 ; le préfixe data-URL est accepté
 */
public record FrameRequestDto(String image) {}
