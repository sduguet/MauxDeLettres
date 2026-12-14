/** Réglages : lecture, chronomètre, jeu, régularité, son, données. Effet immédiat. */
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, Confirm, Modal, Segmented, Switch } from '../components/ui';
import { toast } from '../components/Toast';
import { useSettings, type Settings, type TextSize } from '../store/settings';
import { useProgress, levelForRating } from '../store/progress';
import { useDictionary } from '../lib/dictionary';
import { exportProgress, importProgress, resetAll, downloadFile, pickFile } from '../lib/backup';
import { playWood } from '../lib/sound';
import { LEVEL_LABELS, type Level } from '../engine/puzzles';
import { today } from '../lib/dates';

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="mdl-setting">
      <div className="mdl-setting__label">
        {label}
        {hint && <span className="mdl-hint">{hint}</span>}
      </div>
      <div className="mdl-setting__control">{children}</div>
    </div>
  );
}

export default function Reglages() {
  const navigate = useNavigate();
  const s = useSettings();
  const rating = useProgress((x) => x.rating);
  const meta = useDictionary((x) => x.meta);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const set = (patch: Partial<Settings>) => {
    s.set(patch);
    toast('Réglage enregistré.');
  };
  const suggested = levelForRating(rating);

  const doExport = () => {
    downloadFile(`maux-de-lettres-sauvegarde-${today()}.json`, exportProgress());
    toast('Sauvegarde téléchargée.');
  };

  return (
    <div className="mdl-page mdl-page--settings">
      <h1>Réglages</h1>

      <Card>
        <h2>Lecture</h2>
        <Row label="Taille du texte">
          <Segmented<TextSize>
            value={s.textSize}
            onChange={(v) => set({ textSize: v })}
            options={[
              { value: 'normal', label: <span style={{ fontSize: '16px' }}>Normal Aa</span> },
              { value: 'grand', label: <span style={{ fontSize: '18px' }}>Grand Aa</span> },
              { value: 'tres-grand', label: <span style={{ fontSize: '20px' }}>Très grand Aa</span> },
            ]}
          />
        </Row>
        <Row label="Contraste">
          <Segmented<'normal' | 'high'>
            value={s.contrast}
            onChange={(v) => set({ contrast: v })}
            options={[
              { value: 'normal', label: 'Normal' },
              { value: 'high', label: 'Élevé' },
            ]}
          />
        </Row>
        <Row label="Animations">
          <Segmented<'normal' | 'reduced'>
            value={s.motion}
            onChange={(v) => set({ motion: v })}
            options={[
              { value: 'normal', label: 'Normales' },
              { value: 'reduced', label: 'Réduites' },
            ]}
          />
        </Row>
        <Row label="Plein écran" hint="Conseillé sur un portable : le plateau sera plus grand.">
          <Button
            variant="secondary"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else void document.documentElement.requestFullscreen?.();
            }}
          >
            Passer en plein écran
          </Button>
        </Row>
      </Card>

      <Card>
        <h2>Chronomètre</h2>
        <Switch checked={s.timerEnabled} onChange={(v) => set({ timerEnabled: v })} label="Chronomètre" hint="Désactivé, vous prenez tout votre temps. Activé, il propose une durée que vous pouvez changer avant chaque exercice." />
        {s.timerEnabled && (
          <>
            <Row label="Durée par coup (Duplicate)">
              <Segmented<number>
                value={s.duplicateSeconds}
                onChange={(v) => set({ duplicateSeconds: v })}
                options={[
                  { value: 120, label: '2 min' },
                  { value: 180, label: '3 min' },
                  { value: 300, label: '5 min' },
                ]}
              />
            </Row>
            <Row label="Validité éclair">
              <Segmented<number>
                value={s.validitySeconds}
                onChange={(v) => set({ validitySeconds: v })}
                options={[
                  { value: 0, label: 'Sans' },
                  { value: 5, label: '5 s' },
                  { value: 3, label: '3 s' },
                ]}
              />
            </Row>
            <Row label="Cases chaudes">
              <Segmented<number>
                value={s.hotSpotSeconds}
                onChange={(v) => set({ hotSpotSeconds: v })}
                options={[
                  { value: 0, label: 'Sans' },
                  { value: 20, label: '20 s' },
                ]}
              />
            </Row>
            <Row label="Tirages fréquents">
              <Segmented<number>
                value={s.tiragesSeconds}
                onChange={(v) => set({ tiragesSeconds: v })}
                options={[
                  { value: 0, label: 'Sans' },
                  { value: 60, label: '1 min' },
                  { value: 120, label: '2 min' },
                  { value: 180, label: '3 min' },
                ]}
              />
            </Row>
          </>
        )}
      </Card>

      <Card>
        <h2>Jeu</h2>
        <Switch checked={s.showProvisionalScore} onChange={(v) => set({ showProvisionalScore: v })} label="Afficher le score provisoire" />
        <Switch checked={s.showTopValue} onChange={(v) => set({ showTopValue: v })} label="Afficher la valeur du top au puzzle du jour" />
        <Switch checked={s.allowDuplicateCorrection} onChange={(v) => set({ allowDuplicateCorrection: v })} label="Autoriser une correction en Duplicate" hint="Si votre coup forme un mot hors ODS, vous pourrez le corriger une fois." />
        <Switch checked={s.confidence} onChange={(v) => set({ confidence: v })} label="Curseur « sûre / pas sûre » avant de valider" hint="Les bonnes réponses données au bluff reviennent plus vite en révision." />
        <Row label="Niveau">
          <Segmented<Level | 'auto'>
            value={s.fixedLevel ?? 'auto'}
            onChange={(v) => set({ fixedLevel: v === 'auto' ? null : v })}
            options={[
              { value: 'auto', label: `Suggéré (${LEVEL_LABELS[suggested]})` },
              { value: 'initie', label: 'Initié' },
              { value: 'club', label: 'Club' },
              { value: 'serie', label: 'Série' },
            ]}
          />
        </Row>
      </Card>

      <Card>
        <h2>Régularité</h2>
        <Row label="Un jour compte quand…">
          <Segmented<'any' | 'threshold'>
            value={s.streakThreshold ? 'threshold' : 'any'}
            onChange={(v) => set({ streakThreshold: v === 'threshold' })}
            options={[
              { value: 'any', label: 'je termine le puzzle du jour ou une étape de ma séance' },
              { value: 'threshold', label: 'j’obtiens au moins 80 % au puzzle du jour, ou je fais une étape de ma séance' },
            ]}
          />
        </Row>
        <p className="mdl-hint">Toutes les 7 journées jouées, vous gagnez une journée de repos (2 au plus) : un jour manqué ne casse pas votre flamme.</p>
      </Card>

      <Card>
        <h2>Son</h2>
        <Switch checked={s.sound} onChange={(v) => set({ sound: v })} label="Sons" hint="Un léger bruit de pion en bois quand vous posez une lettre." />
        <Button variant="ghost" onClick={() => playWood(true)}>
          Écouter un exemple
        </Button>
      </Card>

      <Card>
        <h2>Mes données</h2>
        <p>Vos données restent sur cet ordinateur, dans ce navigateur. Exportez-les de temps en temps pour les garder en sécurité.</p>
        <div className="mdl-row">
          <Button variant="secondary" onClick={doExport}>
            Exporter ma progression
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              const text = await pickFile();
              if (!text) return;
              try {
                if (!importProgress(text)) throw new Error();
                toast('Sauvegarde importée. Rechargement…');
                setTimeout(() => location.reload(), 800);
              } catch {
                setImportError('Ce fichier n’est pas une sauvegarde Maux de lettres valide.');
              }
            }}
          >
            Importer une sauvegarde
          </Button>
          <Button variant="danger" onClick={() => setConfirmReset(true)}>
            Tout réinitialiser
          </Button>
        </div>
      </Card>

      <Card>
        <h2>Contenu</h2>
        <div className="mdl-row">
          <Button variant="secondary" onClick={() => navigate('/atelier')}>
            Ouvrir l’Atelier
          </Button>
          <span className="mdl-hint">
            Version 1.0 · Dictionnaire {meta?.edition ?? 'ODS 9'} chargé ({(meta?.totalWords ?? 0).toLocaleString('fr-FR')} mots, dont{' '}
            {(meta?.playableWords ?? 0).toLocaleString('fr-FR')} de 2 à 15 lettres). Définitions : Wiktionnaire (connexion requise).
          </span>
        </div>
      </Card>

      <Modal
        open={confirmReset}
        title="Effacer toute votre progression ?"
        onClose={() => setConfirmReset(false)}
        actions={
          <>
            <Button variant="secondary" data-autofocus onClick={doExport}>
              Exporter d’abord
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetAll();
                location.assign('/');
              }}
            >
              Tout effacer
            </Button>
          </>
        }
      >
        <p>Votre progression, votre carnet et votre flamme seront effacés. Cette action est définitive. Pensez à exporter d’abord.</p>
      </Modal>
      <Confirm open={!!importError} title="Import impossible" confirmLabel="D’accord" onConfirm={() => setImportError(null)} onCancel={() => setImportError(null)}>
        {importError}
      </Confirm>
    </div>
  );
}
