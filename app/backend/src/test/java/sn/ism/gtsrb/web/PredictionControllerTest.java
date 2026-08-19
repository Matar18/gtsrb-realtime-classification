package sn.ism.gtsrb.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import sn.ism.gtsrb.service.PredictionService;
import sn.ism.gtsrb.web.controller.PredictionController;
import sn.ism.gtsrb.web.dto.ClassScoreResponse;
import sn.ism.gtsrb.web.dto.PredictionResponse;
import sn.ism.gtsrb.client.error.PredictionServiceException;

@WebMvcTest(PredictionController.class)
@ActiveProfiles("test")
@DisplayName("Contrôleur de prédiction")
class PredictionControllerTest {

    @Autowired private MockMvc mockMvc;

    @MockitoBean private PredictionService predictionService;

    private static final PredictionResponse REPONSE =
            new PredictionResponse(
                    UUID.randomUUID(),
                    14,
                    "Stop",
                    0.9871,
                    true,
                    List.of(new ClassScoreResponse(14, "Stop", 0.9871)),
                    0.326,
                    4.2,
                    "UPLOAD",
                    Instant.now());

    @Test
    @DisplayName("accepte une image téléversée")
    void accepteUnTeleversement() throws Exception {
        when(predictionService.predictFromUpload(any())).thenReturn(REPONSE);

        mockMvc.perform(
                        multipart("/api/v1/predictions")
                                .file(
                                        new MockMultipartFile(
                                                "file", "stop.png", "image/png", new byte[] {1, 2})))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.classId").value(14))
                .andExpect(jsonPath("$.label").value("Stop"))
                .andExpect(jsonPath("$.reliable").value(true));
    }

    @Test
    @DisplayName("refuse une requête sans fichier")
    void refuseSansFichier() throws Exception {
        mockMvc.perform(multipart("/api/v1/predictions"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("missing_file"));
    }

    @Test
    @DisplayName("accepte une image de flux vidéo en base64")
    void accepteUneImageDeFlux() throws Exception {
        when(predictionService.predictFromFrame(anyString())).thenReturn(REPONSE);

        mockMvc.perform(
                        post("/api/v1/predictions/frame")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"image\":\"aW1hZ2ViYXNlNjRkZXRlc3Q=\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.classId").value(14));
    }

    @Test
    @DisplayName("refuse une image de flux vide")
    void refuseUneImageVide() throws Exception {
        mockMvc.perform(
                        post("/api/v1/predictions/frame")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"image\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("validation_error"));
    }

    @Test
    @DisplayName("renvoie 422 lorsque l'image est refusée par le service de prédiction")
    void traduitUneFauteClient() throws Exception {
        when(predictionService.predictFromUpload(any()))
                .thenThrow(
                        new PredictionServiceException(
                                "invalid_image", "Image illisible.", true));

        mockMvc.perform(
                        multipart("/api/v1/predictions")
                                .file(
                                        new MockMultipartFile(
                                                "file", "faux.png", "image/png", new byte[] {1})))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error.code").value("invalid_image"));
    }

    @Test
    @DisplayName("renvoie 503 lorsque le service de prédiction est en panne")
    void traduitUnePanne() throws Exception {
        when(predictionService.predictFromUpload(any()))
                .thenThrow(
                        new PredictionServiceException(
                                "model_not_ready", "Modèle indisponible.", false));

        mockMvc.perform(
                        multipart("/api/v1/predictions")
                                .file(
                                        new MockMultipartFile(
                                                "file", "stop.png", "image/png", new byte[] {1})))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.error.code").value("model_not_ready"));
    }
}
