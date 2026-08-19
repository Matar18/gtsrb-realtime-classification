package sn.ism.gtsrb.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import jakarta.persistence.EntityListeners;

/**
 * Une reconnaissance effectuée, telle qu'on la conserve.
 *
 * <p>On ne stocke pas l'image : seulement le résultat et les mesures. Un flux
 * webcam produit plusieurs prédictions par seconde ; conserver les images
 * saturerait le disque en quelques minutes, pour une valeur analytique nulle.
 */
@Entity
@Table(
        name = "predictions",
        indexes = {
            @Index(name = "idx_predictions_created_at", columnList = "created_at"),
            @Index(name = "idx_predictions_class_id", columnList = "class_id")
        })
@EntityListeners(AuditingEntityListener.class)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Prediction {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** Numéro de classe GTSRB, de 0 à 42. */
    @Column(name = "class_id", nullable = false)
    private Integer classId;

    /** Libellé lisible du panneau, dupliqué volontairement : voir la note ci-dessous. */
    @Column(name = "label", nullable = false, length = 120)
    private String label;

    @Column(name = "confidence", nullable = false)
    private Double confidence;

    /** Faux lorsque la confiance est sous le seuil : le résultat ne doit pas être affiché tel quel. */
    @Column(name = "reliable", nullable = false)
    private Boolean reliable;

    @Enumerated(EnumType.STRING)
    @Column(name = "source", nullable = false, length = 16)
    private PredictionSource source;

    /** Temps d'inférence pur, mesuré par le service de prédiction. */
    @Column(name = "inference_ms", nullable = false)
    private Double inferenceMs;

    /** Temps total vu par le backend, transport compris. */
    @Column(name = "round_trip_ms", nullable = false)
    private Double roundTripMs;

    @Column(name = "image_name", length = 255)
    private String imageName;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
