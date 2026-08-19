package sn.ism.gtsrb.client;

import java.util.List;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.multipart.MultipartFile;
import sn.ism.gtsrb.client.dto.FrameRequestDto;
import sn.ism.gtsrb.client.dto.PredictionResponseDto;
import sn.ism.gtsrb.client.dto.TrafficSignClassDto;

/**
 * Client OpenFeign vers le service d'inférence FastAPI.
 *
 * <p>Feign engendre l'implémentation à partir de cette interface : le backend
 * appelle une méthode Java, sans écrire une ligne de code HTTP. L'URL et les
 * délais viennent de la configuration ; la clé d'API est ajoutée par
 * {@link sn.ism.gtsrb.config.FeignConfig}.
 *
 * <p>Le décodeur d'erreurs traduit les réponses 4xx et 5xx en exceptions
 * métier, de sorte que le service appelant n'ait jamais à inspecter un code
 * HTTP.
 */
@FeignClient(
        name = "prediction-api",
        url = "${prediction-api.url}",
        configuration = sn.ism.gtsrb.config.FeignConfig.class)
public interface PredictionClient {

    /** Reconnaît le panneau d'une image téléversée. */
    @PostMapping(value = "/api/v1/predict", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    PredictionResponseDto predict(@RequestPart("file") MultipartFile file);

    /** Reconnaît le panneau d'une image de flux vidéo transmise en base64. */
    @PostMapping(value = "/api/v1/predict/frame", consumes = MediaType.APPLICATION_JSON_VALUE)
    PredictionResponseDto predictFrame(@RequestBody FrameRequestDto request);

    /** Référentiel des 43 classes de panneaux. */
    @GetMapping("/api/v1/classes")
    List<TrafficSignClassDto> listClasses();
}
