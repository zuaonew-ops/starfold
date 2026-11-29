# Privacy Policy – Starfold

**English** · [Čeština](#zásady-ochrany-osobních-údajů--starfold)

*Last updated: 30 November 2026*

Starfold is a file manager that runs entirely on your computer. It does not collect, store or send any personal data.

- **No telemetry, no analytics, no crash reporting, no accounts, no ads.**
- **Your files stay on your computer.** Starfold reads and changes files only when you ask it to (open, copy, move, rename, delete).
- **Local data only.** Settings (favorites, recents, tags, tabs, appearance) are saved in a `settings.json` file in your user profile. Thumbnails (deleted after 30 days) and file icons are cached in your user profile. Nothing of this is sent anywhere. Uninstalling the app leaves this data behind; you can delete it yourself (`%APPDATA%\com.krystof2ops.finderwin`, `%LOCALAPPDATA%\dirwise` and `%LOCALAPPDATA%\com.krystof2ops.finderwin`).
- **Network:**
  - **The update check is the only request Starfold makes on its own.** It asks GitHub (`api.github.com`) for the latest Starfold release at most once a day; the request carries no account, identifier or anything about your files. There is no telemetry endpoint and no account sign-in. You can run the check yourself from *More → Check for updates*. When you click Update, Starfold downloads the signed installer from the GitHub release and runs it; this is the only time it downloads or installs anything, and only after you ask. The download carries no account, identifier or file information. The Microsoft Edge WebView2 component that Starfold uses to draw its window is part of Windows and is updated by Microsoft under Microsoft's own privacy statement.
  - **Remote access and remote devices are opt-in.** When you start them, Starfold connects only to the address you entered: a local HTTP server for browsers you authorize, or an outgoing WebSocket to your relay server. That traffic carries the folders you shared and the relay password, if you set one, and is not encrypted by Starfold itself. The remote access token and the relay address/password are stored in the app's local settings.
- **Other apps.** When you choose *Open*, *Open with…*, *Open in Terminal* or *Open in Explorer*, the file or folder is handed over to that app; what it does is governed by its own privacy policy.
Questions: open an issue at <https://github.com/zuaonew-ops/starfold/issues>.

---

# Zásady ochrany osobních údajů – Starfold

[English](#privacy-policy--starfold) · **Čeština**

*Poslední změna: 30. listopadu 2026*

Starfold je správce souborů, který běží celý ve tvém počítači. Nesbírá, neukládá ani neodesílá žádné osobní údaje.

- **Žádná telemetrie, analytika, hlášení pádů, účty ani reklamy.**
- **Tvoje soubory zůstávají v počítači.** Starfold soubory čte a mění jen na tvůj pokyn (otevřít, kopírovat, přesunout, přejmenovat, smazat).
- **Jen lokální data.** Nastavení (oblíbené, nedávné, štítky, záložky, vzhled) se ukládá do souboru `settings.json` v uživatelském profilu. Náhledy (mažou se po 30 dnech) a ikony souborů se cachují v uživatelském profilu. Nic z toho se nikam neodesílá. Odinstalace aplikace tato data nechává; smazat je můžeš sám (`%APPDATA%\com.krystof2ops.finderwin`, `%LOCALAPPDATA%\dirwise` a `%LOCALAPPDATA%\com.krystof2ops.finderwin`).
- **Síť:**
  - **Jediný požadavek, který Starfold sám dělá, je kontrola aktualizací.** Maximálně jednou denně se zeptá GitHubu (`api.github.com`) na nejnovější vydání Starfoldu; požadavek nenese žádný účet, identifikátor ani nic o tvých souborech. Telemetrický endpoint ani přihlašování neexistují. Kontrolu můžeš spustit sám v *Více → Zkontrolovat aktualizace*. Když klikneš na Aktualizovat, Starfold stáhne podepsaný instalátor z vydání na GitHubu a spustí ho; to je jediná chvíle, kdy něco stahuje nebo instaluje, a stane se to jen na tvůj pokyn. Stahování nenese žádný účet, identifikátor ani informace o souborech. Komponentu Microsoft Edge WebView2, kterou Starfold používá k vykreslení okna, dodává a aktualizuje Microsoft podle svých vlastních zásad.
  - **Vzdálený přístup a vzdálená zařízení jsou dobrovolné.** Když je zapneš, Starfold se připojuje jen na adresu, kterou zadáš: místní HTTP server pro prohlížeče, které povolíš, nebo odchozí WebSocket na tvůj relay server. Ten provoz nese sdílené složky a případné heslo k relay a Starfold ho sám nešifruje. Token vzdáleného přístupu i adresa a heslo relay se ukládají do místního nastavení aplikace.
- **Jiné aplikace.** Když zvolíš *Otevřít*, *Otevřít v aplikaci…*, *Otevřít v terminálu* nebo *Otevřít v Průzkumníku*, soubor či složka se předá té aplikaci; co s ním udělá, řídí její vlastní zásady.
Dotazy: založ issue na <https://github.com/zuaonew-ops/starfold/issues>.
