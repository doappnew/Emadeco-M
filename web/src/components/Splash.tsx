import { useEffect, useState } from 'react';
import { hasChosenLang, useT, type Lang } from '../lib/i18n';

const KEY = 'emadeco.splash';
const seen = () => {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

/** Page de bienvenue : logo, choix de la langue la première fois, puis elle s'efface d'elle-même. */
export default function Splash() {
  const { t, setLang } = useT();
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>(() => (seen() ? 'gone' : 'show'));
  const [chosen, setChosen] = useState(hasChosenLang);

  const finish = () => {
    setPhase('fade');
    setTimeout(() => {
      setPhase('gone');
      try {
        sessionStorage.setItem(KEY, '1');
      } catch {
        /* ignoré */
      }
    }, 700);
  };

  // Langue déjà choisie : l'écran de bienvenue s'efface seul après quelques secondes.
  useEffect(() => {
    if (phase !== 'show' || !chosen) return;
    const t1 = setTimeout(finish, 2800);
    return () => clearTimeout(t1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen]);

  const choose = (l: Lang) => {
    setLang(l);
    setChosen(true);
  };

  if (phase === 'gone') return null;
  return (
    <div className={`splash ${phase === 'fade' ? 'splash-out' : ''}`} role="status" aria-label="Bienvenue · Welcome">
      <img className="splash-bg" src="/img/shop/u35.webp" alt="" />
      <div className="splash-shade" />
      <div className="splash-body">
        <img className="splash-logo" src="/img/logo.webp" alt="EMADECO Événements" />
        {chosen ? (
          <>
            <span className="splash-line" aria-hidden />
            <p className="splash-tag">{t('Vos événements, notre passion')}</p>
          </>
        ) : (
          <>
            <h1 className="splash-welcome">Bienvenue · Welcome</h1>
            <p className="splash-sub">Choisissez votre langue · Choose your language</p>
            <div className="splash-langs">
              <button type="button" className="btn btn-gold btn-block" onClick={() => choose('fr')}>
                Continuer en français
              </button>
              <button type="button" className="btn btn-block splash-en" onClick={() => choose('en')}>
                Continue in English
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
