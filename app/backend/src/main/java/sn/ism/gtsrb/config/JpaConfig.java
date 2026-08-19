package sn.ism.gtsrb.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

/**
 * Activation de l'audit JPA, qui renseigne automatiquement {@code createdAt}.
 *
 * <p>Cette annotation est volontairement placée ici et non sur la classe
 * principale. Portée par {@code @SpringBootApplication}, elle serait chargée
 * même par les tranches de test qui n'ont pas de couche JPA — un
 * {@code @WebMvcTest} échouerait alors sur « JPA metamodel must not be empty ».
 * Isolée dans sa propre configuration, elle n'est activée que lorsque le
 * contexte complet est démarré.
 */
@Configuration
@EnableJpaAuditing
public class JpaConfig {}
