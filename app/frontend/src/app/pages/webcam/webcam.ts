import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnDestroy, inject, signal, viewChild } from '@angular/core';

import { Prediction } from '../../core/models/prediction.model';
import { PredictionService } from '../../core/services/prediction.service';

/**
 * Démonstration temps réel sur flux webcam.
 *
 * Trois décisions structurent ce composant.
 *
 * **Le cadre central.** Le modèle classe un panneau déjà cadré ; il ne sait pas
 * le localiser dans une scène. On n'envoie donc que le contenu d'un carré
 * central, et l'utilisateur y présente le panneau. C'est une limite assumée du
 * projet, pas un raccourci.
 *
 * **Une requête à la fois.** Sans garde-fou, une caméra à 30 images par seconde
 * lancerait 30 requêtes par seconde et saturerait le réseau bien avant le
 * modèle. On n'envoie l'image suivante qu'une fois la précédente revenue.
 *
 * **La libération de la caméra.** `ngOnDestroy` arrête explicitement les pistes
 * vidéo. Sans cela, le voyant de la webcam reste allumé après avoir quitté la
 * page — un défaut que les utilisateurs remarquent immédiatement.
 */
@Component({
  selector: 'app-webcam',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="intro">
      <h2>La vision.<br />En temps réel.</h2>
      <p>
        Présentez un panneau dans le cadre. Le système classe en continu et affiche
        la latence et la cadence réellement mesurées.
      </p>
    </section>

    <div class="commandes">
      @if (!actif()) {
        <button type="button" (click)="demarrer()">Démarrer la caméra</button>
      } @else {
        <button type="button" class="secondaire" (click)="arreter()">Arrêter</button>
        <button
          type="button"
          class="changer-camera"
          (click)="basculerCamera()"
          [attr.aria-label]="
            camera() === 'environment' ? 'Passer à la caméra avant' : 'Passer à la caméra arrière'
          "
        >
          ↻ {{ camera() === 'environment' ? 'Caméra avant' : 'Caméra arrière' }}
        </button>
      }

      <label class="seuil">
        Seuil d'abstention : {{ seuil() | percent }}
        <input
          type="range" min="0.3" max="0.95" step="0.05"
          [value]="seuil()"
          (input)="seuil.set(+$any($event.target).value)"
        />
      </label>
    </div>

    @if (erreur()) {
      <p class="erreur">{{ erreur() }}</p>
    }

    <div class="scene" [class.masque]="!actif()">
      <video #video autoplay playsinline muted></video>
      <div class="cadre" [class.fiable]="estFiable()"></div>

      @if (derniere(); as p) {
        <div class="bandeau">
          <p class="libelle">{{ estFiable() ? p.label : 'Incertain' }}</p>
          <p class="details">
            {{ p.confidence | percent: '1.0-0' }} de confiance ·
            {{ p.inferenceMs | number: '1.2-2' }} ms d'inférence ·
            {{ fps() | number: '1.1-1' }} images/s
          </p>
        </div>
      }
    </div>

    <canvas #canvas hidden></canvas>

    @if (actif()) {
      <dl class="mesures">
        <div><dt>Cadence</dt><dd>{{ fps() | number: '1.1-1' }} img/s</dd></div>
        <div><dt>Latence aller-retour</dt><dd>{{ latence() | number: '1.0-0' }} ms</dd></div>
        <div><dt>Images analysées</dt><dd>{{ compteur() }}</dd></div>
        <div><dt>Abstentions</dt><dd>{{ abstentions() }}</dd></div>
      </dl>
    }
  `,
  styles: [
    `
      .intro h2 { margin: 0 0 0.4rem; }
      .intro p { margin: 0 0 1.2rem; color: #4b5563; max-width: 60ch; }
      .commandes {
        display: flex;
        align-items: center;
        gap: 1.5rem;
        flex-wrap: wrap;
        margin-bottom: 1.2rem;
      }
      button {
        background: #1f6feb;
        color: #fff;
        border: 0;
        border-radius: 8px;
        padding: 0.6rem 1.3rem;
        font-size: 0.95rem;
        cursor: pointer;
      }
      button.secondaire { background: #c0392b; }
      button.changer-camera { background: #374151; color: #fff; }
      .seuil { font-size: 0.88rem; color: #374151; display: flex; align-items: center; gap: 0.6rem; }
      .scene { position: relative; display: inline-block; border-radius: 12px; overflow: hidden; }
      .scene.masque { display: none; }
      video { display: block; max-width: 100%; width: 640px; background: #000; }
      .cadre {
        position: absolute;
        top: 50%; left: 50%;
        width: 45%; aspect-ratio: 1;
        transform: translate(-50%, -50%);
        border: 3px solid #c0392b;
        border-radius: 6px;
        pointer-events: none;
      }
      .cadre.fiable { border-color: #27ae60; }
      .bandeau {
        position: absolute;
        left: 0; right: 0; bottom: 0;
        background: rgba(0, 0, 0, 0.65);
        color: #fff;
        padding: 0.7rem 1rem;
      }
      .libelle { margin: 0; font-size: 1.15rem; font-weight: 600; }
      .details { margin: 0.15rem 0 0; font-size: 0.82rem; opacity: 0.85; }
      .erreur {
        background: #fdf3f2;
        border-left: 4px solid #c0392b;
        padding: 0.8rem 1rem;
        border-radius: 6px;
        color: #922b21;
      }
      .mesures {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 1rem;
        margin-top: 1.4rem;
      }
      .mesures div {
        background: #f7f9fb;
        border-radius: 8px;
        padding: 0.8rem 1rem;
      }
      dt { font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.04em; color: #6b7280; }
      dd { margin: 0.25rem 0 0; font-size: 1.25rem; font-weight: 600; }
      button { background: var(--accent); color: #08100c; border-radius: 11px; padding: .75rem 1.25rem; font-weight: 700; box-shadow: 0 10px 30px rgba(183,255,90,.12); }
      button.secondaire { background: var(--danger); color: #160706; }
      button.changer-camera { background: var(--surface-raised, #26332d); color: var(--text); border: 1px solid var(--line); }
      .commandes { padding: 1rem 1.15rem; border: 1px solid var(--line); border-radius: 15px; background: rgba(14,25,21,.75); }
      .seuil { color: var(--muted); }
      input[type='range'] { accent-color: var(--accent); }
      .scene { display: block; width: fit-content; max-width: 100%; margin: 1.5rem auto 0; border: 1px solid var(--line); border-radius: 22px; box-shadow: var(--shadow); }
      .scene.masque { display: none; }
      video { width: 760px; }
      .cadre { border: 2px solid var(--danger); border-radius: 14px; box-shadow: 0 0 0 9999px rgba(0,0,0,.18), 0 0 25px rgba(255,111,102,.25); }
      .cadre.fiable { border-color: var(--accent); box-shadow: 0 0 0 9999px rgba(0,0,0,.18), 0 0 28px rgba(183,255,90,.3); }
      .bandeau { background: linear-gradient(transparent, rgba(4,10,7,.94)); padding: 3rem 1.4rem 1.2rem; }
      .libelle { font-family: Manrope; font-size: 1.4rem; }
      .mesures { gap: 1px; padding: 1px; background: var(--line); border-radius: 17px; overflow: hidden; }
      .mesures div { background: var(--surface); border-radius: 0; padding: 1.15rem; }
      dt { color: var(--muted); letter-spacing: .08em; }
      dd { color: var(--text); font-family: Manrope; }
    `,
  ],
})
export class Webcam implements OnDestroy {
  private readonly service = inject(PredictionService);

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  protected readonly actif = signal(false);
  protected readonly erreur = signal<string | null>(null);
  protected readonly derniere = signal<Prediction | null>(null);
  protected readonly seuil = signal(0.7);
  protected readonly fps = signal(0);
  protected readonly latence = signal(0);
  protected readonly compteur = signal(0);
  protected readonly abstentions = signal(0);
  protected readonly camera = signal<'user' | 'environment'>('environment');

  private flux: MediaStream | null = null;
  private enCours = false;
  private instantPrecedent = 0;

  /** Moyennes glissantes : les valeurs instantanées sont illisibles. */
  private readonly fenetreFps: number[] = [];
  private readonly fenetreLatence: number[] = [];

  protected estFiable(): boolean {
    const prediction = this.derniere();
    return !!prediction && prediction.confidence >= this.seuil();
  }

  protected async demarrer(): Promise<void> {
    this.erreur.set(null);

    try {
      this.flux = await this.ouvrirCamera(this.camera(), false);

      this.video().nativeElement.srcObject = this.flux;
      this.actif.set(true);
      this.instantPrecedent = performance.now();
      this.boucler();
    } catch {
      this.erreur.set(
        "Impossible d'accéder à la caméra. Vérifiez l'autorisation du navigateur, " +
          "et notez que l'accès exige une connexion sécurisée (https ou localhost).",
      );
    }
  }

  /** Arrête la piste courante avant de demander l'autre caméra (requis sur mobile). */
  protected async basculerCamera(): Promise<void> {
    const precedente = this.camera();
    const suivante = precedente === 'environment' ? 'user' : 'environment';

    this.erreur.set(null);
    this.flux?.getTracks().forEach((piste) => piste.stop());
    this.flux = null;
    this.video().nativeElement.srcObject = null;

    try {
      this.flux = await this.ouvrirCamera(suivante, true);
      this.video().nativeElement.srcObject = this.flux;
      this.camera.set(suivante);
    } catch {
      // Si l'appareil ne possède pas la caméra demandée, on restaure la précédente.
      try {
        this.flux = await this.ouvrirCamera(precedente, false);
        this.video().nativeElement.srcObject = this.flux;
        this.erreur.set("Cette caméra n'est pas disponible sur cet appareil.");
      } catch {
        this.actif.set(false);
        this.erreur.set("Impossible de réactiver la caméra. Vérifiez les autorisations du navigateur.");
      }
    }
  }

  private ouvrirCamera(
    orientation: 'user' | 'environment',
    stricte: boolean,
  ): Promise<MediaStream> {
    return navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        facingMode: stricte ? { exact: orientation } : { ideal: orientation },
      },
    });
  }

  protected arreter(): void {
    this.flux?.getTracks().forEach((piste) => piste.stop());
    this.flux = null;
    this.actif.set(false);
    this.derniere.set(null);
    this.fenetreFps.length = 0;
    this.fenetreLatence.length = 0;
  }

  ngOnDestroy(): void {
    this.arreter();
  }

  /** Boucle d'analyse : une requête à la fois, cadencée par le navigateur. */
  private boucler(): void {
    if (!this.actif()) {
      return;
    }

    if (!this.enCours) {
      const image = this.extraireCadreCentral();
      if (image) {
        this.envoyer(image);
      }
    }

    requestAnimationFrame(() => this.boucler());
  }

  /** Découpe le carré central de la vidéo et l'encode en JPEG base64. */
  private extraireCadreCentral(): string | null {
    const video = this.video().nativeElement;

    if (!video.videoWidth) {
      return null;
    }

    const cote = Math.floor(Math.min(video.videoWidth, video.videoHeight) * 0.45);
    const x = Math.floor((video.videoWidth - cote) / 2);
    const y = Math.floor((video.videoHeight - cote) / 2);

    const canvas = this.canvas().nativeElement;
    canvas.width = cote;
    canvas.height = cote;

    const contexte = canvas.getContext('2d');
    if (!contexte) {
      return null;
    }

    contexte.drawImage(video, x, y, cote, cote, 0, 0, cote, cote);

    // Qualité 0,8 : au-delà, on transporte du poids pour rien, l'image sera
    // de toute façon réduite en 32x32 par le modèle.
    return canvas.toDataURL('image/jpeg', 0.8);
  }

  private envoyer(image: string): void {
    this.enCours = true;
    const depart = performance.now();

    this.service.analyserImage(image).subscribe({
      next: (prediction) => {
        const maintenant = performance.now();

        this.derniere.set(prediction);
        this.compteur.update((n) => n + 1);

        if (prediction.confidence < this.seuil()) {
          this.abstentions.update((n) => n + 1);
        }

        this.moyenner(this.fenetreLatence, maintenant - depart, this.latence);
        this.moyenner(
          this.fenetreFps,
          1000 / Math.max(maintenant - this.instantPrecedent, 1),
          this.fps,
        );
        this.instantPrecedent = maintenant;
        this.enCours = false;
      },
      error: (erreur: Error) => {
        this.erreur.set(erreur.message);
        this.arreter();
        this.enCours = false;
      },
    });
  }

  private moyenner(fenetre: number[], valeur: number, cible: { set: (v: number) => void }): void {
    fenetre.push(valeur);
    if (fenetre.length > 30) {
      fenetre.shift();
    }
    cible.set(fenetre.reduce((a, b) => a + b, 0) / fenetre.length);
  }
}
