package sn.ism.gtsrb.service;

import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;
import sn.ism.gtsrb.client.dto.ClassScoreDto;
import sn.ism.gtsrb.client.dto.TrafficSignClassDto;
import sn.ism.gtsrb.domain.model.Prediction;
import sn.ism.gtsrb.domain.repository.ClassCount;
import sn.ism.gtsrb.web.dto.ClassScoreResponse;
import sn.ism.gtsrb.web.dto.ClassStatsResponse;
import sn.ism.gtsrb.web.dto.PredictionResponse;
import sn.ism.gtsrb.web.dto.TrafficSignClassResponse;

/**
 * Conversions entre les trois représentations d'une prédiction : le DTO du
 * service FastAPI, l'entité conservée, et le DTO renvoyé au front.
 *
 * <p>MapStruct engendre l'implémentation à la compilation. Aucune réflexion à
 * l'exécution, et une erreur de correspondance devient une erreur de
 * compilation plutôt qu'un champ silencieusement nul en production.
 */
@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface PredictionMapper {

    @Mapping(target = "candidates", ignore = true)
    @Mapping(target = "source", expression = "java(prediction.getSource().name())")
    PredictionResponse toResponse(Prediction prediction);

    ClassScoreResponse toClassScore(ClassScoreDto dto);

    List<ClassScoreResponse> toClassScores(List<ClassScoreDto> dtos);

    TrafficSignClassResponse toTrafficSignClass(TrafficSignClassDto dto);

    List<TrafficSignClassResponse> toTrafficSignClasses(List<TrafficSignClassDto> dtos);

    @Mapping(target = "count", source = "count")
    ClassStatsResponse toClassStats(ClassCount classCount);

    List<ClassStatsResponse> toClassStatsList(List<ClassCount> counts);
}
