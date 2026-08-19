package sn.ism.gtsrb.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Documentation de l'API, exposée sur /swagger-ui.html. */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI gtsrbOpenApi() {
        return new OpenAPI()
                .info(
                        new Info()
                                .title("API de reconnaissance de panneaux de signalisation")
                                .version("1.0.0")
                                .description(
                                        """
                                        Backend de l'application GTSRB. Il appelle le service \
                                        d'inférence FastAPI via OpenFeign, conserve l'historique \
                                        des prédictions et expose des statistiques au front Angular.

                                        Projet de Deep Learning — M1 IA & Data Science, ISM.
                                        """)
                                .license(new License().name("Usage pédagogique")));
    }
}
