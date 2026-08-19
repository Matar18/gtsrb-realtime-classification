package sn.ism.gtsrb.service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import sn.ism.gtsrb.client.PredictionClient;
import sn.ism.gtsrb.client.dto.FrameRequestDto;
import sn.ism.gtsrb.client.dto.PredictionResponseDto;
import sn.ism.gtsrb.client.error.PredictionServiceException;
import sn.ism.gtsrb.domain.model.Prediction;
import sn.ism.gtsrb.domain.model.PredictionSource;
import sn.ism.gtsrb.domain.repository.PredictionRepository;
import sn.ism.gtsrb.web.dto.ClassStatsResponse;
import sn.ism.gtsrb.web.dto.PredictionResponse;
import sn.ism.gtsrb.web.dto.PredictionStatsResponse;
import sn.ism.gtsrb.web.dto.TrafficSignClassResponse;

/**
 * Orchestration métier : appeler le service de prédiction, conserver le
 * résultat, et répondre au front.
 *
 * <p>C'est ici que se prend la décision de conception la plus importante du
 * backend : les prédictions issues du flux webcam **ne sont pas conservées**.
 * Un flux produit plusieurs prédictions par seconde ; les écrire toutes ferait
 * de la base le goulot d'étranglement d'une fonctionnalité dont l'intérêt est
 * précisément la vitesse. Seules les images téléversées sont historisées.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PredictionService {

    private final PredictionClient predictionClient;
    private final PredictionRepository predictionRepository;
    private final PredictionMapper mapper;

    /** Reconnaît un panneau sur une image téléversée, et conserve le résultat. */
    @Transactional
    public PredictionResponse predictFromUpload(MultipartFile file) {
        long debut = System.nanoTime();
        PredictionResponseDto resultat = predictionClient.predict(file);
        double allerRetourMs = (System.nanoTime() - debut) / 1_000_000.0;

        Prediction conservee =
                predictionRepository.save(
                        construire(
                                resultat,
                                PredictionSource.UPLOAD,
                                allerRetourMs,
                                file.getOriginalFilename()));

        log.info(
                "Prédiction conservée — classe {} ({}), confiance {}, aller-retour {} ms",
                conservee.getClassId(),
                conservee.getLabel(),
                String.format("%.4f", conservee.getConfidence()),
                String.format("%.1f", allerRetourMs));

        return enrichir(mapper.toResponse(conservee), resultat);
    }

    /**
     * Reconnaît un panneau sur une image de flux vidéo.
     *
     * <p>Aucune écriture en base : voir la note de classe. La méthode est en
     * lecture seule pour rendre cette intention explicite et empêcher qu'une
     * évolution future y glisse un enregistrement par inadvertance.
     */
    @Transactional(readOnly = true)
    public PredictionResponse predictFromFrame(String imageBase64) {
        long debut = System.nanoTime();
        PredictionResponseDto resultat = predictionClient.predictFrame(new FrameRequestDto(imageBase64));
        double allerRetourMs = (System.nanoTime() - debut) / 1_000_000.0;

        Prediction ephemere = construire(resultat, PredictionSource.WEBCAM, allerRetourMs, null);
        ephemere.setCreatedAt(Instant.now());

        return enrichir(mapper.toResponse(ephemere), resultat);
    }

    @Transactional(readOnly = true)
    public Page<PredictionResponse> history(Pageable pageable) {
        return predictionRepository.findAll(pageable).map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<PredictionResponse> historyByClass(Integer classId, Pageable pageable) {
        return predictionRepository.findByClassId(classId, pageable).map(mapper::toResponse);
    }

    /** Statistiques agrégées, calculées par la base et non en mémoire. */
    @Transactional(readOnly = true)
    public PredictionStatsResponse stats() {
        long total = predictionRepository.count();
        long nonFiables = predictionRepository.countByReliableIsFalse();
        List<ClassStatsResponse> parClasse =
                mapper.toClassStatsList(predictionRepository.countByClass());

        return new PredictionStatsResponse(
                total,
                predictionRepository.countByCreatedAtAfter(
                        Instant.now().minus(24, ChronoUnit.HOURS)),
                nonFiables,
                total == 0 ? 0.0 : (double) nonFiables / total,
                predictionRepository.averageConfidence(),
                predictionRepository.averageInferenceMs(),
                predictionRepository.averageRoundTripMs(),
                parClasse);
    }

    /** Référentiel des classes, obtenu du service de prédiction. */
    public List<TrafficSignClassResponse> listClasses() {
        return mapper.toTrafficSignClasses(predictionClient.listClasses());
    }

    // -- Interne ---------------------------------------------------------

    private Prediction construire(
            PredictionResponseDto dto,
            PredictionSource source,
            double allerRetourMs,
            String nomImage) {

        if (dto == null || dto.classId() == null) {
            throw new PredictionServiceException(
                    "invalid_prediction_response",
                    "Le service de prédiction a renvoyé une réponse incomplète.",
                    false);
        }

        return Prediction.builder()
                .classId(dto.classId())
                .label(dto.label())
                .confidence(dto.confidence())
                .reliable(Boolean.TRUE.equals(dto.reliable()))
                .source(source)
                .inferenceMs(dto.inferenceMs())
                .roundTripMs(allerRetourMs)
                .imageName(nomImage)
                .build();
    }

    /** Recopie les candidats, que l'entité conservée ne porte pas. */
    private PredictionResponse enrichir(PredictionResponse reponse, PredictionResponseDto dto) {
        return new PredictionResponse(
                reponse.id(),
                reponse.classId(),
                reponse.label(),
                reponse.confidence(),
                reponse.reliable(),
                mapper.toClassScores(dto.candidates()),
                reponse.inferenceMs(),
                reponse.roundTripMs(),
                reponse.source(),
                reponse.createdAt());
    }
}
