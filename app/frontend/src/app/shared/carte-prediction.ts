import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

import { Prediction } from '../core/models/prediction.model';

/**
 * Affichage d'un résultat de reconnaissance.
 *
 * Le drapeau `reliable` gouverne toute la présentation : sous le seuil, on
 * n'annonce pas la classe comme une certitude. C'est le comportement attendu
 * d'un système d'aide à la conduite, qui doit savoir rendre la main plutôt que
 * proposer une lecture douteuse.
 */
@Component({
  selector: 'app-carte-prediction',
  standalone: true,
  imports: [CommonModule],
  template: `
    <article class="carte" [class.incertain]="!prediction.reliable">
      <header>
        <span class="pastille">{{ prediction.reliable ? 'Reconnu' : 'Incertain' }}</span>
        <h3>{{ prediction.label }}</h3>
        <p class="classe">Classe {{ prediction.classId }}</p>
      </header>

      <div class="jauge" [attr.aria-label]="'Confiance ' + (prediction.confidence | percent)">
        <div class="remplissage" [style.width.%]="prediction.confidence * 100"></div>
      </div>
      <p class="confiance">{{ prediction.confidence | percent: '1.1-1' }} de confiance</p>

      @if (!prediction.reliable) {
        <p class="avertissement">
          Confiance insuffisante. Le système préfère s'abstenir plutôt que d'afficher
          une lecture qui pourrait être fausse.
        </p>
      }

      @if (prediction.candidates?.length) {
        <section class="candidats">
          <h4>Autres hypothèses</h4>
          <ul>
            @for (candidat of prediction.candidates.slice(1); track candidat.classId) {
              <li>
                <span>{{ candidat.label }}</span>
                <span class="petit">{{ candidat.confidence | percent: '1.1-1' }}</span>
              </li>
            }
          </ul>
        </section>
      }

      <footer>
        <span>Inférence {{ prediction.inferenceMs | number: '1.2-2' }} ms</span>
        @if (prediction.roundTripMs) {
          <span>Aller-retour {{ prediction.roundTripMs | number: '1.0-0' }} ms</span>
        }
      </footer>
    </article>
  `,
  styles: [
    `
      .carte {
        border: 1px solid #d8dde3;
        border-left: 5px solid #1f8a3b;
        border-radius: 10px;
        padding: 1.1rem 1.3rem;
        background: #fff;
      }
      .carte.incertain { border-left-color: #c0392b; }
      header { margin-bottom: 0.7rem; }
      .pastille {
        display: inline-block;
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        background: #1f8a3b;
        color: #fff;
        padding: 0.15rem 0.6rem;
        border-radius: 999px;
      }
      .incertain .pastille { background: #c0392b; }
      h3 { margin: 0.5rem 0 0.15rem; font-size: 1.25rem; }
      .classe { margin: 0; color: #6b7280; font-size: 0.85rem; }
      .jauge {
        height: 9px;
        background: #eceff3;
        border-radius: 999px;
        overflow: hidden;
        margin-bottom: 0.35rem;
      }
      .remplissage { height: 100%; background: #1f8a3b; transition: width 0.2s; }
      .incertain .remplissage { background: #c0392b; }
      .confiance { margin: 0 0 0.6rem; font-size: 0.9rem; color: #374151; }
      .avertissement {
        background: #fdf3f2;
        border-radius: 6px;
        padding: 0.6rem 0.8rem;
        font-size: 0.85rem;
        color: #922b21;
        margin: 0 0 0.8rem;
      }
      .candidats h4 {
        margin: 0 0 0.35rem;
        font-size: 0.78rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #6b7280;
      }
      .candidats ul { list-style: none; margin: 0 0 0.8rem; padding: 0; }
      .candidats li {
        display: flex;
        justify-content: space-between;
        font-size: 0.87rem;
        padding: 0.18rem 0;
        border-bottom: 1px solid #f2f4f7;
      }
      .petit { color: #6b7280; }
      footer {
        display: flex;
        gap: 1.2rem;
        font-size: 0.78rem;
        color: #6b7280;
        border-top: 1px solid #f2f4f7;
        padding-top: 0.6rem;
      }
      .carte { margin-top: 1.5rem; border: 1px solid var(--line); border-left: 1px solid var(--line); border-radius: 22px; padding: 1.5rem 1.7rem; background: linear-gradient(145deg, rgba(20,37,29,.96), rgba(12,23,18,.94)); box-shadow: var(--shadow); animation: reveal .45s ease both; }
      .carte.incertain { border-color: rgba(255,111,102,.3); }
      .pastille { background: var(--accent); color: #08100c; font-weight: 800; padding: .25rem .7rem; }
      .incertain .pastille { background: var(--danger); color: #160706; }
      h3 { color: var(--text); font-size: 1.55rem; letter-spacing: -.03em; }
      .classe, .petit, footer { color: var(--muted); }
      .jauge { height: 7px; background: rgba(255,255,255,.07); }
      .remplissage { background: linear-gradient(90deg, var(--accent-2), var(--accent)); box-shadow: 0 0 14px rgba(183,255,90,.4); }
      .confiance { color: var(--text); }
      .candidats h4 { color: var(--muted); }
      .candidats li { border-color: var(--line); }
      footer { border-color: var(--line); }
    `,
  ],
})
export class CartePrediction {
  @Input({ required: true }) prediction!: Prediction;
}
