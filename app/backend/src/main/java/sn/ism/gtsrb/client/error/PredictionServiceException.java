package sn.ism.gtsrb.client.error;

import lombok.Getter;

/**
 * Le service de prédiction a refusé ou n'a pas pu traiter la demande.
 *
 * <p>Exception métier : elle porte un code stable, indépendant du protocole,
 * que la couche web traduira en réponse HTTP.
 */
@Getter
public class PredictionServiceException extends RuntimeException {

    /** Code stable, repris tel quel dans la réponse au front. */
    private final String code;

    /** Vrai si l'appelant peut corriger sa demande (image invalide, trop lourde). */
    private final boolean clientFault;

    public PredictionServiceException(String code, String message, boolean clientFault) {
        super(message);
        this.code = code;
        this.clientFault = clientFault;
    }

    public PredictionServiceException(String code, String message, Throwable cause) {
        super(message, cause);
        this.code = code;
        this.clientFault = false;
    }
}
