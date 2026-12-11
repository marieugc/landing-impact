// Démarrage du Pilotage : connexion avec le compte coach, puis navigation entre les onglets (#/tableau, #/jour…).
import { MODE, compte } from './donnees.js';
import { ecranPilotage } from './ecrans.js';
import { esc, toast, pendant } from './ui.js';
import { VERSION } from './config.js';

const racine = document.getElementById('app');
let connectee = false;

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

function ecranConnexion(message = '') {
  racine.innerHTML = `<div class="connexion">
    <img src="img/banniere.jpg" alt="Booty Flow Coaching" class="banniere">
    <div class="bonjour centre">Mon pilotage</div>
    <form class="formulaire carte connexion-carte" id="form-connexion">
      <p class="petit">Connecte-toi avec ton compte coach Booty Flow.</p>
      ${message ? `<p class="statut-pdf attention">${esc(message)}</p>` : ''}
      <label>Adresse e-mail<input name="email" type="email" autocomplete="email" required></label>
      <label>Mot de passe<input name="mdp" type="password" autocomplete="current-password" required></label>
      <button class="bouton-principal" type="submit">SE CONNECTER</button>
    </form>
    <p class="version">Pilotage Booty Flow · version ${VERSION}</p>
  </div>`;
  racine.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    try {
      await pendant(e.submitter, 'Connexion…', () => compte.connexion(d.get('email'), d.get('mdp')));
      demarrer();
    } catch (err) { /* message déjà affiché */ }
  });
}

async function afficher() {
  if (!connectee) return;
  const [onglet, ...reste] = location.hash.replace(/^#\/?/, '').split('/');
  try {
    await ecranPilotage(racine, null, [onglet || 'tableau', ...reste]);
    if (!reste.length) window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    racine.innerHTML = `<div class="connexion"><div class="carte"><p>Oups, impossible de charger cette page.</p>
      <p class="petit">${esc(e.message)}</p><button class="bouton-principal" onclick="location.reload()">RÉESSAYER</button></div></div>`;
  }
}

async function demarrer() {
  racine.innerHTML = '<div class="chargement" aria-label="Chargement"></div>';
  try {
    if (!(await compte.session())) { ecranConnexion(); return; }
    if (!(await compte.estCoach())) {
      await compte.deconnexion();
      ecranConnexion('Cet outil est réservé au compte coach.');
      return;
    }
  } catch (e) {
    ecranConnexion(`Connexion impossible : ${e.message}`);
    return;
  }
  connectee = true;
  afficher();
}

window.addEventListener('hashchange', afficher);
racine.addEventListener('click', async (e) => {
  if (!e.target.closest('#deconnexion')) return;
  if (MODE === 'demo') { toast('En démo, pas de compte : rien à déconnecter.'); return; }
  await compte.deconnexion();
  connectee = false;
  location.hash = '';
  ecranConnexion();
});
demarrer();
