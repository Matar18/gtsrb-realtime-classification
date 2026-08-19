import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';

import { Page, Prediction } from '../../core/models/prediction.model';
import { PredictionService } from '../../core/services/prediction.service';

/** Historique paginé des reconnaissances conservées. */
@Component({
  selector: 'app-historique',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="intro">
      <h2>Mémoire de la route.</h2>
      <p>
        Les reconnaissances effectuées par téléversement. Les analyses issues du
        flux vidéo n'y figurent pas : elles ne sont pas conservées.
      </p>
    </section>

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }

    @if (chargement()) {
      <p class="etat">Chargement…</p>
    } @else if (page(); as donnees) {
      @if (donnees.content.length === 0) {
        <p class="vide">Aucune reconnaissance enregistrée pour le moment.</p>
      } @else {
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Panneau</th>
              <th class="droite">Confiance</th>
              <th>Fiable</th>
              <th class="droite">Inférence</th>
              <th class="droite">Aller-retour</th>
            </tr>
          </thead>
          <tbody>
            @for (prediction of donnees.content; track prediction.id) {
              <tr>
                <td class="petit">{{ prediction.createdAt | date: 'dd/MM/yy HH:mm:ss' }}</td>
                <td>{{ prediction.label }}</td>
                <td class="droite">{{ prediction.confidence | percent: '1.1-1' }}</td>
                <td>
                  <span class="pastille" [class.non]="!prediction.reliable">
                    {{ prediction.reliable ? 'oui' : 'non' }}
                  </span>
                </td>
                <td class="droite petit">{{ prediction.inferenceMs | number: '1.2-2' }} ms</td>
                <td class="droite petit">{{ prediction.roundTripMs | number: '1.0-0' }} ms</td>
              </tr>
            }
          </tbody>
        </table>

        <nav class="pagination">
          <button type="button" [disabled]="donnees.first" (click)="allerA(donnees.number - 1)">
            Précédent
          </button>
          <span>Page {{ donnees.number + 1 }} sur {{ donnees.totalPages || 1 }}</span>
          <button type="button" [disabled]="donnees.last" (click)="allerA(donnees.number + 1)">
            Suivant
          </button>
        </nav>
      }
    }
  `,
  styles: [
    `
      .intro h2 { margin: 0 0 0.4rem; }
      .intro p { margin: 0 0 1.4rem; color: #4b5563; max-width: 62ch; }
      table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
      th, td { padding: 0.55rem 0.7rem; border-bottom: 1px solid #eef1f4; text-align: left; }
      th {
        font-size: 0.74rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #6b7280;
        background: #f7f9fb;
      }
      .droite { text-align: right; }
      .petit { color: #6b7280; font-size: 0.83rem; }
      .pastille {
        background: #e6f5ea;
        color: #1f8a3b;
        border-radius: 999px;
        padding: 0.1rem 0.55rem;
        font-size: 0.78rem;
      }
      .pastille.non { background: #fdecea; color: #c0392b; }
      .pagination {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 1.2rem;
        margin-top: 1.4rem;
        font-size: 0.9rem;
      }
      .pagination button {
        border: 1px solid #d8dde3;
        background: #fff;
        border-radius: 6px;
        padding: 0.4rem 1rem;
        cursor: pointer;
      }
      .pagination button:disabled { opacity: 0.45; cursor: default; }
      .vide, .etat { color: #6b7280; }
      .erreur {
        background: #fdf3f2;
        border-left: 4px solid #c0392b;
        padding: 0.8rem 1rem;
        border-radius: 6px;
        color: #922b21;
      }
      table { border: 1px solid var(--line); border-collapse: separate; border-spacing: 0; border-radius: 18px; overflow: hidden; background: rgba(14,25,21,.72); box-shadow: 0 20px 60px rgba(0,0,0,.18); }
      th, td { padding: .9rem 1rem; border-color: var(--line); }
      th { color: var(--muted); background: rgba(255,255,255,.025); letter-spacing: .08em; }
      td { color: var(--text); }
      tbody tr { transition: background .2s ease; }
      tbody tr:hover { background: rgba(183,255,90,.035); }
      .petit { color: var(--muted); }
      .pastille { display: inline-block; background: rgba(183,255,90,.1); color: var(--accent); border: 1px solid rgba(183,255,90,.18); font-weight: 700; }
      .pastille.non { background: rgba(255,111,102,.08); color: var(--danger); border-color: rgba(255,111,102,.2); }
      .pagination button { border-color: var(--line); background: var(--surface-2); color: var(--text); border-radius: 10px; padding: .65rem 1rem; transition: .2s ease; }
      .pagination button:not(:disabled):hover { background: var(--accent); color: #08100c; }
      .pagination span { color: var(--muted); }
      @media (max-width: 760px) { table { display: block; overflow-x: auto; white-space: nowrap; } }
    `,
  ],
})
export class Historique implements OnInit {
  private readonly service = inject(PredictionService);

  protected readonly page = signal<Page<Prediction> | null>(null);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<string | null>(null);

  ngOnInit(): void {
    this.allerA(0);
  }

  protected allerA(numero: number): void {
    this.chargement.set(true);
    this.erreur.set(null);

    this.service.historique(numero).subscribe({
      next: (donnees) => {
        this.page.set(donnees);
        this.chargement.set(false);
      },
      error: (erreur: Error) => {
        this.erreur.set(erreur.message);
        this.chargement.set(false);
      },
    });
  }
}
