package sn.ism.gtsrb.web.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import sn.ism.gtsrb.service.PredictionService;
import sn.ism.gtsrb.web.dto.TrafficSignClassResponse;

/** Référentiel des 43 classes de panneaux. */
@RestController
@RequestMapping("/api/v1/classes")
@RequiredArgsConstructor
@Tag(name = "Référentiel", description = "Classes de panneaux reconnues")
public class TrafficSignClassController {

    private final PredictionService predictionService;

    @GetMapping
    @Operation(summary = "Lister les 43 classes de panneaux")
    public List<TrafficSignClassResponse> listClasses() {
        return predictionService.listClasses();
    }
}
