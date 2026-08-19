package sn.ism.gtsrb.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import sn.ism.gtsrb.client.PredictionClient;
import sn.ism.gtsrb.client.dto.ClassScoreDto;
import sn.ism.gtsrb.client.dto.FrameRequestDto;
import sn.ism.gtsrb.client.dto.PredictionResponseDto;
import sn.ism.gtsrb.client.error.PredictionServiceException;
import sn.ism.gtsrb.domain.model.Prediction;
import sn.ism.gtsrb.domain.model.PredictionSource;
import sn.ism.gtsrb.domain.repository.PredictionRepository;
import sn.ism.gtsrb.web.dto.PredictionResponse;

@ExtendWith(MockitoExtension.class)
@DisplayName("Service de prédiction")
class PredictionServiceTest {

    @Mock private PredictionClient predictionClient;
    @Mock private PredictionRepository predictionRepository;

    private PredictionService predictionService;

    private static final PredictionResponseDto REPONSE_FASTAPI =
            new PredictionResponseDto(
                    14,
                    "Stop",
                    0.9871,
                    true,
                    0.70,
                    List.of(
                            new ClassScoreDto(14, "Stop", 0.9871),
                            new ClassScoreDto(17, "Sens interdit", 0.0074)),
                    0.326);

    @BeforeEach
    void setUp() {
        predictionService =
                new PredictionService(
                        predictionClient, predictionRepository, new PredictionMapperImpl());
    }

    @Test
    @DisplayName("conserve la prédiction issue d'un téléversement")
    void conserveUnTeleversement() {
        when(predictionClient.predict(any())).thenReturn(REPONSE_FASTAPI);
        when(predictionRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        MockMultipartFile fichier =
                new MockMultipartFile("file", "stop.png", "image/png", new byte[] {1, 2, 3});

        PredictionResponse reponse = predictionService.predictFromUpload(fichier);

        ArgumentCaptor<Prediction> capture = ArgumentCaptor.forClass(Prediction.class);
        verify(predictionRepository).save(capture.capture());

        assertThat(capture.getValue().getClassId()).isEqualTo(14);
        assertThat(capture.getValue().getSource()).isEqualTo(PredictionSource.UPLOAD);
        assertThat(capture.getValue().getImageName()).isEqualTo("stop.png");
        assertThat(capture.getValue().getRoundTripMs()).isPositive();

        assertThat(reponse.label()).isEqualTo("Stop");
        assertThat(reponse.candidates()).hasSize(2);
    }

    @Test
    @DisplayName("ne conserve pas les prédictions issues du flux webcam")
    void neConservePasLeFluxWebcam() {
        when(predictionClient.predictFrame(any(FrameRequestDto.class))).thenReturn(REPONSE_FASTAPI);

        PredictionResponse reponse = predictionService.predictFromFrame("aW1hZ2ViYXNlNjQ=");

        verify(predictionRepository, never()).save(any());
        assertThat(reponse.classId()).isEqualTo(14);
        assertThat(reponse.source()).isEqualTo("WEBCAM");
    }

    @Test
    @DisplayName("refuse une réponse incomplète du service de prédiction")
    void refuseUneReponseIncomplete() {
        when(predictionClient.predict(any()))
                .thenReturn(new PredictionResponseDto(null, null, null, null, null, List.of(), null));

        MockMultipartFile fichier =
                new MockMultipartFile("file", "vide.png", "image/png", new byte[] {1});

        assertThatThrownBy(() -> predictionService.predictFromUpload(fichier))
                .isInstanceOf(PredictionServiceException.class)
                .hasMessageContaining("incomplète");

        verify(predictionRepository, never()).save(any());
    }

    @Test
    @DisplayName("marque comme non fiable une prédiction sous le seuil")
    void marqueNonFiable() {
        PredictionResponseDto sousLeSeuil =
                new PredictionResponseDto(
                        19,
                        "Virage dangereux à gauche",
                        0.5774,
                        false,
                        0.70,
                        List.of(new ClassScoreDto(19, "Virage dangereux à gauche", 0.5774)),
                        0.307);

        when(predictionClient.predict(any())).thenReturn(sousLeSeuil);
        when(predictionRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        PredictionResponse reponse =
                predictionService.predictFromUpload(
                        new MockMultipartFile("file", "flou.png", "image/png", new byte[] {1}));

        assertThat(reponse.reliable()).isFalse();
    }

    @Test
    @DisplayName("calcule un taux d'abstention nul quand il n'y a aucune prédiction")
    void statistiquesSurBaseVide() {
        when(predictionRepository.count()).thenReturn(0L);
        when(predictionRepository.countByReliableIsFalse()).thenReturn(0L);
        when(predictionRepository.countByClass()).thenReturn(List.of());

        assertThat(predictionService.stats().unreliableRate()).isZero();
    }
}
