package sn.ism.gtsrb.domain.repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import sn.ism.gtsrb.domain.model.Prediction;
import sn.ism.gtsrb.domain.model.PredictionSource;

/** Accès aux prédictions conservées. */
public interface PredictionRepository extends JpaRepository<Prediction, UUID> {

    Page<Prediction> findByClassId(Integer classId, Pageable pageable);

    Page<Prediction> findBySource(PredictionSource source, Pageable pageable);

    long countByReliableIsFalse();

    /**
     * Répartition des prédictions par classe.
     *
     * <p>L'agrégation est faite par la base plutôt qu'en mémoire : remonter des
     * milliers de lignes pour les compter côté application serait un
     * gaspillage caractérisé.
     */
    @Query("""
            SELECT new sn.ism.gtsrb.domain.repository.ClassCount(
                       p.classId, p.label, COUNT(p), AVG(p.confidence))
            FROM Prediction p
            GROUP BY p.classId, p.label
            ORDER BY COUNT(p) DESC
            """)
    List<ClassCount> countByClass();

    @Query("SELECT AVG(p.inferenceMs) FROM Prediction p")
    Double averageInferenceMs();

    @Query("SELECT AVG(p.roundTripMs) FROM Prediction p")
    Double averageRoundTripMs();

    @Query("SELECT AVG(p.confidence) FROM Prediction p")
    Double averageConfidence();

    long countByCreatedAtAfter(Instant seuil);
}
