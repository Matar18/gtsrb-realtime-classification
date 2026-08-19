import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';

import { Prediction } from '../../core/models/prediction.model';
import { PredictionService } from '../../core/services/prediction.service';
import { CartePrediction } from '../../shared/carte-prediction';

/**
 * Reconnaissance sur image téléversée.
 *
 * C'est la voie « historisée » : chaque prédiction est conservée en base et
 * apparaît dans l'historique et les statistiques.
 */
@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [CommonModule, CartePrediction],
  template: `
    <section class="intro">
      <h2>Chaque panneau.<br />Reconnu en un instant.</h2>
      <p>
        Notre modèle analyse votre image, l'identifie parmi 43 catégories et
        mesure sa fiabilité — avec une précision pensée pour la route.
      </p>
    </section>

    <div
      class="depot"
      [class.survol]="survol()"
      (dragover)="surGlisser($event)"
      (dragleave)="survol.set(false)"
      (drop)="surDeposer($event)"
      (click)="champ.click()"
      role="button"
      tabindex="0"
      (keydown.enter)="champ.click()"
    >
      <input
        #champ
        type="file"
        accept="image/png,image/jpeg,image/webp,image/bmp"
        hidden
        (change)="surSelection($event)"
      />

      @if (apercu()) {
        <img [src]="apercu()" alt="Aperçu de l'image sélectionnée" />
      } @else {
        <span class="icone-depot"><svg viewBox="0 0 24 24"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v5h14v-5"/></svg></span>
        <p class="consigne">Déposez votre panneau ici</p>
        <p class="formats">ou <strong>parcourez vos fichiers</strong> · PNG, JPEG, WEBP · MAX 5 MO</p>
      }
    </div>

    @if (chargement()) {
      <p class="etat">Analyse en cours…</p>
    }

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }

    @if (resultat(); as prediction) {
      <app-carte-prediction [prediction]="prediction" />
    }
  `,
  styles: [
    `
      .intro h2 { margin: 0 0 0.4rem; }
      .intro p { margin: 0 0 1.5rem; color: #4b5563; max-width: 60ch; }
      .depot {
        border: 2px dashed #c3cad3;
        border-radius: 12px;
        padding: 2.5rem 1.5rem;
        text-align: center;
        cursor: pointer;
        background: #fbfcfd;
        transition: border-color 0.15s, background 0.15s;
        margin-bottom: 1.4rem;
      }
      .depot:hover, .depot.survol { border-color: #1f6feb; background: #f3f8ff; }
      .depot img { max-width: 240px; max-height: 240px; border-radius: 8px; }
      .consigne { margin: 0 0 0.3rem; font-size: 1.05rem; color: #374151; }
      .formats { margin: 0; font-size: 0.85rem; color: #6b7280; }
      .etat { color: #4b5563; }
      .erreur {
        background: #fdf3f2;
        border-left: 4px solid #c0392b;
        padding: 0.8rem 1rem;
        border-radius: 6px;
        color: #922b21;
        margin-bottom: 1.2rem;
      }
      :host { display: block; max-width: 980px; margin: 0 auto; }
      .intro { text-align: center; max-width: 760px; margin-left: auto; margin-right: auto; }
      .intro p { max-width: 620px !important; margin-left: auto !important; margin-right: auto !important; }
      .depot {
        position: relative; min-height: 330px; display: flex; flex-direction: column;
        align-items: center; justify-content: center; border: 1px solid var(--line);
        border-radius: 24px; background: linear-gradient(145deg, rgba(19,34,28,.86), rgba(9,18,14,.7));
        box-shadow: var(--shadow), inset 0 1px rgba(255,255,255,.035); overflow: hidden;
        transition: transform .3s ease, border-color .3s ease, background .3s ease;
      }
      .depot::before { content: ''; position: absolute; inset: 14px; border: 1px dashed rgba(183,255,90,.2); border-radius: 16px; pointer-events: none; }
      .depot::after { content: ''; position: absolute; width: 250px; height: 250px; border-radius: 50%; background: rgba(183,255,90,.07); filter: blur(60px); pointer-events: none; }
      .depot:hover, .depot.survol { border-color: rgba(183,255,90,.65); background: linear-gradient(145deg, rgba(25,45,36,.9), rgba(12,23,18,.8)); transform: translateY(-3px); }
      .depot img { position: relative; z-index: 1; max-width: min(300px, 80%); max-height: 250px; border-radius: 14px; box-shadow: 0 18px 50px rgba(0,0,0,.4); }
      .icone-depot { position: relative; z-index: 1; width: 64px; height: 64px; display: grid; place-items: center; margin-bottom: 1.2rem; border-radius: 19px; background: var(--accent); color: #08100c; box-shadow: 0 12px 32px rgba(183,255,90,.15); }
      .icone-depot svg { width: 27px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
      .consigne { position: relative; z-index: 1; color: var(--text); font-family: Manrope; font-size: 1.15rem; font-weight: 700; }
      .formats { position: relative; z-index: 1; color: var(--muted); font-size: .72rem; letter-spacing: .035em; }
      .formats strong { color: var(--accent); font-weight: 600; }
      .etat { text-align: center; margin: 1.5rem 0; }
      @media (max-width: 600px) { .depot { min-height: 280px; padding: 2rem 1rem; } }
    `,
  ],
})
export class Upload {
  private readonly service = inject(PredictionService);

  protected readonly apercu = signal<string | null>(null);
  protected readonly resultat = signal<Prediction | null>(null);
  protected readonly erreur = signal<string | null>(null);
  protected readonly chargement = signal(false);
  protected readonly survol = signal(false);

  protected surGlisser(evenement: DragEvent): void {
    evenement.preventDefault();
    this.survol.set(true);
  }

  protected surDeposer(evenement: DragEvent): void {
    evenement.preventDefault();
    this.survol.set(false);

    const fichier = evenement.dataTransfer?.files?.[0];
    if (fichier) {
      this.analyser(fichier);
    }
  }

  protected surSelection(evenement: Event): void {
    const fichier = (evenement.target as HTMLInputElement).files?.[0];
    if (fichier) {
      this.analyser(fichier);
    }
  }

  private analyser(fichier: File): void {
    // Vérification côté client : inutile de solliciter le réseau pour un PDF.
    if (!fichier.type.startsWith('image/')) {
      this.erreur.set("Ce fichier n'est pas une image.");
      return;
    }

    this.erreur.set(null);
    this.resultat.set(null);
    this.chargement.set(true);

    const lecteur = new FileReader();
    lecteur.onload = () => this.apercu.set(lecteur.result as string);
    lecteur.readAsDataURL(fichier);

    this.service.televerser(fichier).subscribe({
      next: (prediction) => {
        this.resultat.set(prediction);
        this.chargement.set(false);
      },
      error: (erreur: Error) => {
        this.erreur.set(erreur.message);
        this.chargement.set(false);
      },
    });
  }
}
