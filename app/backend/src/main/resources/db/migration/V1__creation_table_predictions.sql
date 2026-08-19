-- Historique des reconnaissances de panneaux.
--
-- L'image n'est pas conservée : seul le résultat et les mesures de temps le
-- sont. Conserver les images d'un flux vidéo saturerait le disque en quelques
-- minutes pour une valeur analytique nulle.

CREATE TABLE predictions (
    id            UUID         PRIMARY KEY,
    class_id      INTEGER      NOT NULL,
    label         VARCHAR(120) NOT NULL,
    confidence    DOUBLE PRECISION NOT NULL,
    reliable      BOOLEAN      NOT NULL,
    source        VARCHAR(16)  NOT NULL,
    inference_ms  DOUBLE PRECISION NOT NULL,
    round_trip_ms DOUBLE PRECISION NOT NULL,
    image_name    VARCHAR(255),
    created_at    TIMESTAMP    NOT NULL,

    CONSTRAINT chk_predictions_class_id   CHECK (class_id BETWEEN 0 AND 42),
    CONSTRAINT chk_predictions_confidence CHECK (confidence BETWEEN 0 AND 1),
    CONSTRAINT chk_predictions_source     CHECK (source IN ('UPLOAD', 'WEBCAM'))
);

-- L'historique est toujours trié par date décroissante.
CREATE INDEX idx_predictions_created_at ON predictions (created_at DESC);

-- Les statistiques agrègent par classe.
CREATE INDEX idx_predictions_class_id ON predictions (class_id);
