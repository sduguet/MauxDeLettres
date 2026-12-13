# Données lexicales

| Fichier | Contenu | Origine |
| --- | --- | --- |
| `ods9.txt` | 416 349 mots de l'ODS9 (L'Officiel du jeu Scrabble, 9ᵉ édition, en vigueur depuis le 1ᵉʳ janvier 2024), majuscules sans accents | Liste publiée par le projet open source [Thecoolsim/ODS9](https://github.com/Thecoolsim/ODS9) (fichier `words.js`, gzip + base64), recoupée avec [njarach/french-scrabble-ods9-validator](https://github.com/njarach/french-scrabble-ods9-validator) et [Thecoolsim/French-Scrabble-ODS8](https://github.com/Thecoolsim/French-Scrabble-ODS8) |
| `ods9-entrants.txt` | 4 983 formes présentes dans l'ODS9 et absentes de l'ODS8 | Différence calculée entre les deux listes |
| `ods9-sortants.txt` | Formes retirées de l'ODS8 conservées pour le quiz (les 62 autres retraits sont des termes injurieux, volontairement exclus) | Différence calculée |
| `frequences-fr-50k.txt` | 50 000 mots français les plus fréquents (sous-titres) | [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords), licence MIT / CC BY-SA 4.0 |

La liste ODS est la propriété de Larousse et de la FISF. Elle est utilisée ici pour un usage strictement privé ; ne publiez pas l'application avec cette liste sans autorisation.

`npm run build:dict` regénère les fichiers de `public/dict/` à partir de ces sources.
