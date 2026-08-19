package sn.ism.gtsrb.web.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import sn.ism.gtsrb.service.PredictionService;
import sn.ism.gtsrb.web.dto.FrameRequest;
import sn.ism.gtsrb.web.dto.PredictionResponse;
import sn.ism.gtsrb.web.dto.PredictionStatsResponse;
import sn.ism.gtsrb.web.dto.TrafficSignClassResponse;

/**
 * API consommée par le front Angular.
 *
 * <p>Le contrôleur ne contient aucune logique : il valide l'entrée, délègue au
 * service et renvoie le résultat. Toute la gestion des erreurs est centralisée
 * dans {@link sn.ism.gtsrb.web.error.GlobalExceptionHandler}.
 */
@RestController
@RequestMapping("/api/v1/predictions")
@RequiredArgsConstructor
@Tag(name = "Prédictions", description = "Reconnaissance de panneaux et historique")
public class PredictionController {

    private final PredictionService predictionService;

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(
            summary = "Reconnaître un panneau sur une image téléversée",
            description = "Le résultat est conservé et apparaîtra dans l'historique.")
    public PredictionResponse predict(@RequestPart("file") MultipartFile file) {
        return predictionService.predictFromUpload(file);
    }

    @PostMapping(path = "/frame", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(
            summary = "Reconnaître un panneau sur une image de flux vidéo",
            description =
                    "Destiné à la démonstration webcam. Le résultat n'est pas conservé : "
                            + "un flux produit plusieurs prédictions par seconde.")
    public PredictionResponse predictFrame(@Valid @RequestBody FrameRequest request) {
        return predictionService.predictFromFrame(request.image());
    }

    @GetMapping
    @Operation(summary = "Consulter l'historique des prédictions")
    public Page<PredictionResponse> history(
            @RequestParam(required = false) Integer classId,
            @PageableDefault(size = 20, sort = "createdAt") Pageable pageable) {

        return classId == null
                ? predictionService.history(pageable)
                : predictionService.historyByClass(classId, pageable);
    }

    @GetMapping("/stats")
    @Operation(summary = "Statistiques agrégées sur les prédictions conservées")
    public PredictionStatsResponse stats() {
        return predictionService.stats();
    }
}
