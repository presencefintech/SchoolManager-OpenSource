// Audit des dépendances livrées en production.
// Échoue si une faille haute ou critique est trouvée, sauf si elle figure
// dans la liste ACCEPTEES ci-dessous (chaque entrée doit être justifiée).
import { spawnSync } from 'node:child_process';

const NIVEAUX_BLOQUANTS = new Set(['high', 'critical']);

// Failles acceptées en connaissance de cause. À revoir à chaque échéance.
// Format : { 'GHSA-xxxx-xxxx-xxxx': { paquet: 'nom', revoirLe: 'AAAA-MM-JJ' } },
// précédé d'un commentaire qui justifie l'exception.
const ACCEPTEES = {};

const res = spawnSync('npm', ['audit', '--omit=dev', '--json'], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
  maxBuffer: 64 * 1024 * 1024,
});

let rapport;
try {
  rapport = JSON.parse(res.stdout);
} catch {
  console.error("Impossible de lire le résultat de npm audit :\n", res.stderr || res.stdout);
  process.exit(2);
}
if (rapport.error) {
  console.error('npm audit a échoué :', rapport.error.summary ?? rapport.error);
  process.exit(2);
}

const idDe = (url = '') => url.split('/').pop();
const aujourdhui = new Date().toISOString().slice(0, 10);

// Chaque faille réelle apparaît comme un objet dans le champ `via` d'au moins
// un paquet ; les chaînes ne font que renvoyer vers un autre paquet vulnérable.
const failles = new Map();
for (const vuln of Object.values(rapport.vulnerabilities ?? {})) {
  for (const via of vuln.via) {
    if (typeof via !== 'object') continue;
    const id = idDe(via.url);
    if (!failles.has(id)) failles.set(id, { ...via, id, emplacements: new Set() });
    vuln.nodes.forEach((n) => failles.get(id).emplacements.add(n));
  }
}

const bloquantes = [];
const tolerees = [];
for (const f of failles.values()) {
  if (!NIVEAUX_BLOQUANTS.has(f.severity)) continue;
  const acceptee = ACCEPTEES[f.id];
  if (acceptee && acceptee.paquet === f.name && aujourdhui <= acceptee.revoirLe) {
    tolerees.push(f);
  } else {
    bloquantes.push(f);
  }
}

const decrire = (f) =>
  `  - [${f.severity}] ${f.name} ${f.range} — ${f.title}\n    ${f.url}\n    ${[...f.emplacements].join(', ')}`;

const expirees = Object.entries(ACCEPTEES).filter(([, a]) => aujourdhui > a.revoirLe);
if (expirees.length) {
  console.warn(`Exceptions à revoir (échéance dépassée) : ${expirees.map(([id]) => id).join(', ')}`);
}
if (tolerees.length) {
  console.log(`Failles acceptées (voir scripts/audit-prod.mjs) :\n${tolerees.map(decrire).join('\n')}\n`);
}
if (bloquantes.length) {
  console.error(`Failles hautes ou critiques à corriger :\n${bloquantes.map(decrire).join('\n')}`);
  process.exit(1);
}

const m = rapport.metadata?.vulnerabilities ?? {};
console.log(
  `Aucune faille haute ou critique bloquante (moyennes : ${m.moderate ?? 0}, basses : ${m.low ?? 0}).`,
);
