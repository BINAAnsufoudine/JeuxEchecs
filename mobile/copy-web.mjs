// Copie l'appli web (les fichiers suivis par git à la racine du dépôt) dans mobile/www, que Capacitor embarque
// dans l'APK : tout est dans l'appli dès l'installation, y compris le moteur Stockfish, donc elle marche hors ligne.
// Les fichiers de développement (tests, scripts, documentation, règles Firebase…) ne sont pas copiés.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'www');
const skip = [
  /^\.github\//, /^\.claude\//, /^docs\//, /^scripts\//, /^src\//, /^mobile\//,
  /^tests?[0-9a-z]*\.(html|js)$/, /^selftest\.js$/, /^presentation\.html$/,
  /\.md$/, /^firestore\.rules$/, /^firebase\.json$/, /^CNAME$/, /^\.gitignore$/, /^stockfish-version\.json$/,
];
const files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean)
  .filter((f) => !skip.some((re) => re.test(f)));
rmSync(out, { recursive: true, force: true });
for (const f of files) {
  const from = join(root, f);
  if (!existsSync(from)) continue;
  mkdirSync(dirname(join(out, f)), { recursive: true });
  cpSync(from, join(out, f));
}
console.log(`✓ ${files.length} fichiers copiés dans mobile/www`);
