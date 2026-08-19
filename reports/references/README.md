# Références

Les onze articles cités dans le mémoire, plus les consignes du projet.

```
reports/references/
├── Revue_litterature.pdf          une fiche de lecture par article — 18 pages
├── consignes_mini_memoire.pdf     le sujet, remis par M. Ahmeth Bachir DIOUF
├── references.bib                 les 11 références au format BibTeX
├── telecharger_articles.py        récupère les articles librement accessibles
├── generer_revue_litterature.js   source de la revue de littérature
└── articles/                      les PDF
```

## La revue de littérature

[`Revue_litterature.pdf`](Revue_litterature.pdf) résume les onze articles, une
fiche par article : le problème posé, la méthode, les résultats chiffrés, puis
ce que nous en retenons pour notre propre travail.

Les chiffres proviennent des PDF eux-mêmes, relevés à la lecture — pas de
résumés de seconde main. Seul Stallkamp 2012 fait exception, faute d'accès, et
sa fiche le signale.

```bash
node reports/references/generer_revue_litterature.js
soffice --headless --convert-to pdf --outdir reports/references \
        reports/references/Revue_litterature.docx
```

Trois passages méritent d'être connus avant la soutenance.

**Sermanet & LeCun (2011) écrivent noir sur blanc** que mélanger les images de
GTSRB au hasard « produira des ensembles très semblables, et ne prédira pas
correctement la performance sur le jeu de test non vu ». Notre apport n'est donc
pas d'avoir découvert la fuite, mais de l'avoir chiffrée à 2,66 points.

**Youssouf (2022) annonce 99,20 %** après avoir constaté la structure en séries
puis mélangé aléatoirement. Son chiffre est comparable à nos 99,58 %, pas à nos
96,92 %.

**Zhang et al. (2024) revendiquent dans leur résumé** un avantage en GFLOPs et
en images par seconde que leur propre tableau 7 ne confirme pas. L'avantage réel
porte sur le nombre de paramètres.

## Récupérer les articles

```bash
python reports/references/telecharger_articles.py
```

Le script ne récupère que les versions **librement accessibles** : préprints
arXiv et copies déposées par les auteurs sur leurs pages institutionnelles. Il
vérifie la signature de chaque fichier avant de l'écrire — un serveur qui
renverrait une page d'erreur ne laissera pas un faux PDF derrière lui. Il est
idempotent : relancez-le sans crainte.

## Les onze références

| # | Référence | Accès | Où |
|---|---|---|---|
| 01 | Stallkamp et al. (2012) — *Man vs. computer: benchmarking machine learning algorithms for traffic sign recognition* | **payant** | Neural Networks 32, 323-332 · [doi](https://doi.org/10.1016/j.neunet.2012.02.016) |
| 02 | Cireşan et al. (2012) — *Multi-column deep neural network for traffic sign classification* | libre | page IDSIA de Schmidhuber · [doi](https://doi.org/10.1016/j.neunet.2012.02.023) |
| 03 | Sermanet & LeCun (2011) — *Traffic sign recognition with multi-scale convolutional networks* | libre | page de Sermanet · [doi](https://doi.org/10.1109/IJCNN.2011.6033589) |
| 04 | Howard et al. (2017) — *MobileNets* | libre | [arXiv:1704.04861](https://arxiv.org/abs/1704.04861) |
| 05 | Sandler et al. (2018) — *MobileNetV2* | libre | [arXiv:1801.04381](https://arxiv.org/abs/1801.04381) |
| 06 | Jacob et al. (2018) — *Quantization and training for integer-arithmetic-only inference* | libre | [arXiv:1712.05877](https://arxiv.org/abs/1712.05877) |
| 07 | Hinton, Vinyals & Dean (2015) — *Distilling the knowledge in a neural network* | libre | [arXiv:1503.02531](https://arxiv.org/abs/1503.02531) |
| 08 | Selvaraju et al. (2017) — *Grad-CAM* | libre | [arXiv:1610.02391](https://arxiv.org/abs/1610.02391) |
| 09 | Eykholt et al. (2018) — *Robust physical-world attacks on deep learning visual classification* | libre | [arXiv:1707.08945](https://arxiv.org/abs/1707.08945) |
| 10 | Youssouf (2022) — *Traffic sign classification using CNN and detection using Faster-RCNN and YOLOv4* | **libre accès** | Heliyon 8(12) · [doi](https://doi.org/10.1016/j.heliyon.2022.e11792) |
| 11 | Zhang et al. (2024) — *A traffic sign recognition system based on lightweight network learning* | **libre accès CC BY** | J. Intell. Robot. Syst. 110:139 · [doi](https://doi.org/10.1007/s10846-024-02173-5) |

Les numéros 10 et 11 sont déjà dans `articles/` — ce sont les deux articles que
vous aviez rassemblés, et ce sont aussi les plus proches de votre travail. Ils
font l'objet de la section 2.5 du mémoire.

## Le seul article non librement accessible

**Stallkamp et al. (2012)** est publié chez Elsevier et n'a pas de préprint
officiel. C'est pourtant l'article fondateur du jeu GTSRB, celui qui établit
l'exactitude humaine à 98,84 %.

Trois pistes : votre accès institutionnel ISM, une copie déposée par les auteurs
que l'on trouve via Google Scholar, ou le site du benchmark lui-même,
[benchmark.ini.rub.de](https://benchmark.ini.rub.de/), qui documente le jeu de
données et reprend les chiffres.

## Un point sur le dépôt Git

Les PDF sous droits d'auteur n'ont rien à faire dans un dépôt public. Le
`.gitignore` exclut donc `articles/` : le script et cet index suffisent à
reconstituer la documentation, et chacun télécharge sa propre copie.

Si votre dépôt reste privé et destiné au seul jury, vous pouvez retirer cette
exclusion — c'est un usage pédagogique interne, mais la décision vous revient.

## BibTeX

`references.bib` contient les onze entrées. Utile si vous rédigez un jour en
LaTeX, ou pour vérifier une citation :

```bash
grep -A2 "@article{stallkamp" reports/references/references.bib
```
