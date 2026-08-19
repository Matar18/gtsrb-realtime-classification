import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';

import { Statistiques as ModeleStatistiques } from '../../core/models/prediction.model';
import { PredictionService } from '../../core/services/prediction.service';

/** Tableau de bord : volumétrie, calibration et répartition par classe. */
@Component({
  selector: 'app-statistiques',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="intro">
      <h2>Vision d'ensemble.</h2>
      <p>Les signaux clés de votre système de reconnaissance, réunis en temps réel.</p>
    </section>

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }

    @if (chargement()) {
      <p class="etat">Chargement…</p>
    } @else if (stats(); as s) {
      <dl class="indicateurs">
        <div><dt>Reconnaissances</dt><dd>{{ s.total }}</dd></div>
        <div><dt>Dernières 24 h</dt><dd>{{ s.last24h }}</dd></div>
        <div>
          <dt>Taux d'abstention</dt>
          <dd>{{ s.unreliableRate | percent: '1.1-1' }}</dd>
        </div>
        <div>
          <dt>Confiance moyenne</dt>
          <dd>{{ s.averageConfidence ? (s.averageConfidence | percent: '1.1-1') : '—' }}</dd>
        </div>
        <div>
          <dt>Inférence moyenne</dt>
          <dd>{{ s.averageInferenceMs ? (s.averageInferenceMs | number: '1.2-2') + ' ms' : '—' }}</dd>
        </div>
        <div>
          <dt>Aller-retour moyen</dt>
          <dd>{{ s.averageRoundTripMs ? (s.averageRoundTripMs | number: '1.0-0') + ' ms' : '—' }}</dd>
        </div>
      </dl>

      @if (s.byClass.length) {
        <h3>Répartition par panneau</h3>
        <ul class="repartition">
          @for (classe of s.byClass; track classe.classId) {
            <li>
              <span class="nom">{{ classe.label }}</span>
              <span class="barre">
                <span class="remplissage" [style.width.%]="part(classe.count, s.total)"></span>
              </span>
              <span class="valeur">{{ classe.count }}</span>
              <span class="petit">{{ classe.averageConfidence | percent: '1.0-0' }}</span>
            </li>
          }
        </ul>
      } @else {
        <p class="vide">Aucune donnée à agréger pour le moment.</p>
      }
    }
  `,
  styles: [
    `
      .intro h2 { margin: 0 0 0.4rem; }
      .intro p { margin: 0 0 1.4rem; color: #4b5563; }
      .indicateurs {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
        gap: 1rem;
        margin: 0 0 2rem;
      }
      .indicateurs div { background: #f7f9fb; border-radius: 10px; padding: 0.9rem 1.1rem; }
      dt { font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.04em; color: #6b7280; }
      dd { margin: 0.3rem 0 0; font-size: 1.5rem; font-weight: 600; }
      h3 { margin: 0 0 0.9rem; font-size: 1.05rem; }
      .repartition { list-style: none; margin: 0; padding: 0; }
      .repartition li {
        display: grid;
        grid-template-columns: 1fr 140px 48px 48px;
        align-items: center;
        gap: 0.8rem;
        padding: 0.35rem 0;
        font-size: 0.88rem;
      }
      .barre { background: #eef1f4; border-radius: 999px; height: 8px; overflow: hidden; }
      .remplissage { display: block; height: 100%; background: #1f6feb; }
      .valeur { text-align: right; font-variant-numeric: tabular-nums; }
      .petit { text-align: right; color: #6b7280; font-size: 0.8rem; }
      .vide, .etat { color: #6b7280; }
      .erreur {
        background: #fdf3f2;
        border-left: 4px solid #c0392b;
        padding: 0.8rem 1rem;
        border-radius: 6px;
        color: #922b21;
      }
      .indicateurs { grid-template-columns: repeat(3, 1fr); gap: 1px; padding: 1px; border-radius: 20px; background: var(--line); overflow: hidden; }
      .indicateurs div { position: relative; min-height: 138px; padding: 1.35rem 1.5rem; background: linear-gradient(145deg, rgba(19,34,28,.96), rgba(12,23,18,.96)); border-radius: 0; }
      .indicateurs div::after { content: ''; position: absolute; right: 1.3rem; bottom: 1.3rem; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 12px var(--accent); }
      dt { color: var(--muted); font-weight: 700; letter-spacing: .1em; }
      dd { margin-top: .85rem; color: var(--text); font-family: Manrope; font-size: 2rem; letter-spacing: -.05em; }
      h3 { margin-top: 3rem; color: var(--text); font-size: 1.25rem; }
      .repartition { padding: 1.25rem 1.5rem; border: 1px solid var(--line); border-radius: 18px; background: rgba(14,25,21,.68); }
      .repartition li { min-height: 44px; border-bottom: 1px solid var(--line); color: var(--text); }
      .repartition li:last-child { border: 0; }
      .barre { background: rgba(255,255,255,.06); height: 6px; }
      .remplissage { background: linear-gradient(90deg, var(--accent-2), var(--accent)); }
      .petit { color: var(--muted); }
      @media (max-width: 700px) { .indicateurs { grid-template-columns: repeat(2, 1fr); } .repartition li { grid-template-columns: 1fr 70px 30px 40px; gap: .5rem; } }
      @media (max-width: 440px) { .indicateurs { grid-template-columns: 1fr; } }
    `,
  ],
})
export class Statistiques implements OnInit {
  private readonly service = inject(PredictionService);

  protected readonly stats = signal<ModeleStatistiques | null>(null);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<string | null>(null);

  ngOnInit(): void {
    this.service.statistiques().subscribe({
      next: (donnees) => {
        this.stats.set(donnees);
        this.chargement.set(false);
      },
      error: (erreur: Error) => {
        this.erreur.set(erreur.message);
        this.chargement.set(false);
      },
    });
  }

  protected part(valeur: number, total: number): number {
    return total > 0 ? (valeur / total) * 100 : 0;
  }
}
