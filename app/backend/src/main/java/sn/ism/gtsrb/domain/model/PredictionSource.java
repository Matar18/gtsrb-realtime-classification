package sn.ism.gtsrb.domain.model;

/** Origine d'une prédiction, pour distinguer les usages dans les statistiques. */
public enum PredictionSource {

    /** Image téléversée par l'utilisateur. */
    UPLOAD,

    /** Image extraite d'un flux vidéo en direct. */
    WEBCAM
}
