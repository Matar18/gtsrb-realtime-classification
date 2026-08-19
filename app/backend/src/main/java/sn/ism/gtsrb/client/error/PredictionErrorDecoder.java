package sn.ism.gtsrb.client.error;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import feign.Response;
import feign.codec.ErrorDecoder;
import java.io.IOException;
import java.io.InputStream;
import lombok.extern.slf4j.Slf4j;

/**
 * Traduit les erreurs HTTP du service FastAPI en exceptions métier.
 *
 * <p>FastAPI renvoie toujours le même format : {@code {"error": {"code": "...",
 * "message": "..."}}}. On récupère ce code plutôt que d'inventer un message à
 * partir du statut : le service sait mieux que nous ce qui s'est passé.
 *
 * <p>Le drapeau {@code clientFault} distingue ce que l'utilisateur peut
 * corriger — une image illisible — de ce qui relève d'une panne. Cette
 * distinction détermine le code HTTP renvoyé au front : 422 dans le premier
 * cas, 503 dans le second.
 *
 * <p><strong>Note de version.</strong> Ce décodeur construit son propre
 * {@link ObjectMapper} au lieu de se faire injecter celui de l'application.
 * Spring Boot 4 s'appuie sur Jackson 3, dont les classes vivent dans le paquet
 * {@code tools.jackson}, et n'expose donc plus de bean
 * {@code com.fasterxml.jackson.databind.ObjectMapper}. Feign, lui, utilise
 * encore Jackson 2. Une instance locale évite ce conflit de versions — le coût
 * est négligeable pour analyser un corps d'erreur de quelques dizaines
 * d'octets.
 */
@Slf4j
public class PredictionErrorDecoder implements ErrorDecoder {

    private final ObjectMapper objectMapper =
            new ObjectMapper().configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);

    @Override
    public Exception decode(String methodKey, Response response) {
        String code = "prediction_service_error";
        String message = "Le service de prédiction a renvoyé une erreur.";

        if (response.body() != null) {
            try (InputStream corps = response.body().asInputStream()) {
                JsonNode erreur = objectMapper.readTree(corps).path("error");

                if (!erreur.isMissingNode()) {
                    code = erreur.path("code").asText(code);
                    message = erreur.path("message").asText(message);
                }
            } catch (IOException e) {
                log.warn("Corps d'erreur illisible depuis {} : {}", methodKey, e.getMessage());
            }
        }

        boolean fauteClient = response.status() >= 400 && response.status() < 500;

        log.warn(
                "Appel {} en échec — statut {}, code {} : {}",
                methodKey,
                response.status(),
                code,
                message);

        return new PredictionServiceException(code, message, fauteClient);
    }
}
