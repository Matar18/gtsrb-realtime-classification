package sn.ism.gtsrb.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import sn.ism.gtsrb.config.JpaConfig;
import sn.ism.gtsrb.domain.model.Prediction;
import sn.ism.gtsrb.domain.model.PredictionSource;
import sn.ism.gtsrb.domain.repository.ClassCount;
import sn.ism.gtsrb.domain.repository.PredictionRepository;

/**
 * Vérifie les requêtes d'agrégation sur une vraie base.
 *
 * <p>{@code @Import(JpaConfig.class)} est nécessaire : la tranche
 * {@code @DataJpaTest} ne charge pas les configurations applicatives, or c'est
 * {@code JpaConfig} qui active l'audit renseignant {@code createdAt}. Sans cet
 * import, toutes les insertions échoueraient sur une contrainte NOT NULL.
 */
@DataJpaTest
@Import(JpaConfig.class)
@ActiveProfiles("test")
@DisplayName("Requêtes d'agrégation")
class PredictionRepositoryTest {

    @Autowired private PredictionRepository repository;

    @BeforeEach
    void setUp() {
        repository.deleteAll();
        repository.saveAll(
                List.of(
                        prediction(14, "Stop", 0.99, true),
                        prediction(14, "Stop", 0.95, true),
                        prediction(1, "Limitation à 30 km/h", 0.55, false)));
    }

    @Test
    @DisplayName("comptent les prédictions par classe, de la plus fréquente à la plus rare")
    void comptentParClasse() {
        List<ClassCount> resultat = repository.countByClass();

        assertThat(resultat).hasSize(2);
        assertThat(resultat.getFirst().classId()).isEqualTo(14);
        assertThat(resultat.getFirst().label()).isEqualTo("Stop");
        assertThat(resultat.getFirst().count()).isEqualTo(2);
        assertThat(resultat.getFirst().averageConfidence()).isCloseTo(0.97, within(0.001));
    }

    @Test
    @DisplayName("comptent les prédictions non fiables")
    void comptentLesNonFiables() {
        assertThat(repository.countByReliableIsFalse()).isEqualTo(1);
    }

    @Test
    @DisplayName("calculent les moyennes de latence et de confiance")
    void calculentLesMoyennes() {
        assertThat(repository.averageInferenceMs()).isCloseTo(0.3, within(0.001));
        assertThat(repository.averageRoundTripMs()).isCloseTo(4.0, within(0.001));
        assertThat(repository.averageConfidence()).isCloseTo(0.83, within(0.01));
    }

    @Test
    @DisplayName("comptent les prédictions des dernières 24 heures")
    void comptentLesRecentes() {
        Instant hier = Instant.now().minus(24, ChronoUnit.HOURS);

        assertThat(repository.countByCreatedAtAfter(hier)).isEqualTo(3);
    }

    @Test
    @DisplayName("renseignent automatiquement la date de création")
    void renseignentLaDateDeCreation() {
        assertThat(repository.findAll()).allSatisfy(p -> assertThat(p.getCreatedAt()).isNotNull());
    }

    private static Prediction prediction(
            int classId, String label, double confiance, boolean fiable) {
        return Prediction.builder()
                .classId(classId)
                .label(label)
                .confidence(confiance)
                .reliable(fiable)
                .source(PredictionSource.UPLOAD)
                .inferenceMs(0.3)
                .roundTripMs(4.0)
                .build();
    }
}
