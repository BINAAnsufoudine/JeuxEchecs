# Ata Wawé pour Android (Capacitor)

L'appli web complète (racine du dépôt) est copiée dans `www/` puis embarquée dans l'APK : elle marche hors ligne
dès l'installation, moteur Stockfish compris. Seuls le jeu en ligne, les tournois en ligne et le compte demandent internet.

- Paquet : `online.atawawe.app`, nom affiché : « Ata Wawé ».
- `node copy-web.mjs` : recopie l'appli web dans `www/` (fichiers suivis par git, sans les tests, scripts et docs).
- `python make-icons.py` : icônes et écran de démarrage depuis `../logo/`.
- APK de test : `npm run sync`, puis dans `android/` : `gradlew.bat assembleDebug` avec JAVA_HOME = le Java d'Android Studio
  (`C:\Program Files\Android\Android Studio\jbr`). Sous Windows, si Gradle échoue sur « Unable to establish loopback
  connection », donner à Java un dossier temporaire court (TEMP, TMP et `-Djdk.net.unixdomain.tmpdir`).
- À chaque nouvelle version : recopier (`npm run sync`), augmenter `versionCode` et `versionName` dans `android/app/build.gradle`,
  puis fabriquer l'AAB signé pour le Play Store (clé de signature à garder hors du dépôt).
