package sn.ism.gtsrb.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Image d'un flux vidéo envoyée par le front.
 *
 * <p>La validation intervient ici, avant tout appel au service de prédiction :
 * inutile de solliciter le réseau pour une chaîne vide.
 *
 * @param image image encodée en base64, avec ou sans préfixe data-URL
 */
public record FrameRequest(
        @NotBlank(message = "L'image est obligatoire.")
                @Size(min = 16, max = 10_000_000, message = "Taille d'image invalide.")
                String image) {}
