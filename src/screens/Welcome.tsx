import { loadDictionary, useDictionary } from '../lib/dictionary';
import { useSettings, type TextSize } from '../store/settings';
import { Button, Feedback, ProgressBar, Segmented } from '../components/ui';
import { InkBlob } from '../components/Blob';

export function Welcome() {
  const { status, progress, error } = useDictionary();
  const welcomed = useSettings((s) => s.welcomed);
  const textSize = useSettings((s) => s.textSize);
  const set = useSettings((s) => s.set);
  const ready = status === 'ready';

  if (welcomed) {
    return (
      <div className="mdl-welcome">
        <div className="mdl-welcome__card">
          <div className="mdl-logo mdl-logo--big">
            Mau<span className="mdl-logo__x">x</span> de lettres
          </div>
          {status === 'error' ? (
            <ErrorBlock error={error} />
          ) : (
            <>
              <p>Le dictionnaire est en cours de préparation…</p>
              <ProgressBar value={(progress ?? 0.5) * 100} label={progress === null ? 'Chargement…' : `${Math.round((progress ?? 0) * 100)} %`} />
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mdl-welcome">
      <div className="mdl-welcome__card">
        <InkBlob size={150} className="mdl-welcome__blob" />
        <div className="mdl-logo mdl-logo--big">
          Mau<span className="mdl-logo__x">x</span> de lettres
        </div>
        <p className="mdl-welcome__tagline">Votre entraînement quotidien au Scrabble.</p>
        {status === 'error' ? (
          <ErrorBlock error={error} />
        ) : (
          <>
            <p>{ready ? 'Le dictionnaire ODS 9 est prêt.' : 'Préparation du dictionnaire (ODS 9, environ 1 Mo)…'}</p>
            <ProgressBar value={ready ? 100 : (progress ?? 0.5) * 100} label={ready ? '100 %' : progress === null ? 'Chargement…' : `${Math.round((progress ?? 0) * 100)} %`} />
            <p className="mdl-hint">Cela n’arrive qu’une seule fois. Ensuite, le jeu fonctionne même sans connexion internet (seules les définitions en ont besoin).</p>
          </>
        )}
        <h2 className="mdl-welcome__h">Choisissez la taille du texte :</h2>
        <Segmented<TextSize>
          label="Taille du texte"
          value={textSize}
          onChange={(v) => set({ textSize: v })}
          options={[
            { value: 'normal', label: <span style={{ fontSize: '0.86em' }}>Normal Aa</span> },
            { value: 'grand', label: <span>Grand Aa</span> },
            { value: 'tres-grand', label: <span style={{ fontSize: '1.14em' }}>Très grand Aa</span> },
          ]}
        />
        <p className="mdl-hint">Vous pourrez la changer à tout moment dans les Réglages.</p>
        <Button variant="primary" size="lg" disabled={!ready} onClick={() => set({ welcomed: true })}>
          Commencer
        </Button>
      </div>
    </div>
  );
}

function ErrorBlock({ error }: { error: string | null }) {
  return (
    <>
      <Feedback kind="error" title="Le dictionnaire n’a pas pu être chargé.">
        Vérifiez votre connexion internet, puis réessayez.
      </Feedback>
      <Button variant="primary" onClick={() => loadDictionary().catch(() => undefined)}>
        Réessayer
      </Button>
      <details className="mdl-details">
        <summary>Détails pour votre fils</summary>
        <pre>{error}</pre>
      </details>
    </>
  );
}
