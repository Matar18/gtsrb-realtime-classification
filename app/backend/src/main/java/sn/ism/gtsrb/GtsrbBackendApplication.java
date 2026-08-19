package sn.ism.gtsrb;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

/**
 * Backend de l'application de reconnaissance de panneaux de signalisation.
 *
 * <p>Il orchestre trois responsabilités : appeler le service d'inférence FastAPI
 * via OpenFeign, conserver l'historique des prédictions, et exposer des
 * statistiques au front Angular. Il ne contient aucune logique d'apprentissage
 * automatique — c'est délibéré : le modèle évolue à son rythme, derrière un
 * contrat HTTP stable.
 */
@SpringBootApplication
@EnableFeignClients
public class GtsrbBackendApplication {

    public static void main(String[] args) {
        SpringApplication.run(GtsrbBackendApplication.class, args);
    }
}
