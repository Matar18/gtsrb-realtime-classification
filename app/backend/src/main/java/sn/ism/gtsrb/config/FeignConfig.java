package sn.ism.gtsrb.config;

import feign.Logger;
import feign.RequestInterceptor;
import feign.codec.ErrorDecoder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.util.StringUtils;
import sn.ism.gtsrb.client.error.PredictionErrorDecoder;

/**
 * Configuration du client Feign vers le service de prédiction.
 *
 * <p>Cette classe n'est volontairement pas annotée {@code @Configuration} :
 * référencée depuis {@code @FeignClient(configuration = ...)}, elle ne
 * s'applique qu'à ce client. Si elle était détectée par le balayage de
 * composants, elle deviendrait la configuration par défaut de tous les clients
 * Feign de l'application — un piège classique.
 */
public class FeignConfig {

    @Value("${prediction-api.api-key:}")
    private String apiKey;

    /**
     * Ajoute la clé d'API à chaque appel, si elle est configurée.
     *
     * <p>Le service FastAPI n'est pas exposé publiquement : cette clé empêche
     * qu'on l'appelle en contournant le backend.
     */
    @Bean
    public RequestInterceptor apiKeyInterceptor() {
        return template -> {
            if (StringUtils.hasText(apiKey)) {
                template.header("X-API-Key", apiKey);
            }
        };
    }

    @Bean
    public ErrorDecoder predictionErrorDecoder() {
        return new PredictionErrorDecoder();
    }

    /**
     * Journalisation complète des échanges.
     *
     * <p>Effective seulement si le niveau DEBUG est activé pour le paquet du
     * client, ce que fait le profil de développement.
     */
    @Bean
    public Logger.Level feignLoggerLevel() {
        return Logger.Level.BASIC;
    }
}
