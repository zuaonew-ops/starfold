<div align="center">

<img src="src-tauri/icons/128x128.png" width="96" height="96" alt="Ikona Starfold">

# Starfold

**Rychlý správce souborů pro Windows ovladatelný klávesnicí – sloupcové zobrazení, záložky, rozdělené okno, rychlý náhled a Ctrl+K.**

[English](README.md) · [简体中文](README.zh-CN.md) · **Čeština** · [Vydání](https://github.com/zuaonew-ops/starfold/releases) · [Issues](https://github.com/zuaonew-ops/starfold/issues) · [Soukromí](PRIVACY.md)

[![Poslední verze](https://img.shields.io/github/v/release/zuaonew-ops/starfold)](https://github.com/zuaonew-ops/starfold/releases/latest)
[![Stažení](https://img.shields.io/github/downloads/zuaonew-ops/starfold/total)](https://github.com/zuaonew-ops/starfold/releases)
[![Licence](https://img.shields.io/github/license/zuaonew-ops/starfold)](LICENSE)
![Windows 10/11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows)

<p align="center"><a href="https://github.com/zuaonew-ops/starfold/releases/latest"><img src="docs/buttons/download-cs.svg" alt="Stáhnout pro Windows" height="68"></a></p>

<img src="docs/demo.gif" width="960" alt="Ukázka Starfold: soubory zajíždějí pod skleněný toolbar, zapnutí rozmazané průhlednosti a změna její síly z palety Ctrl+K">

</div>

> **Starfold je fork projektu [Dirwise](https://github.com/arcly-studio/dirwise)** od Arcly Studio (MIT) se zjednodušenou čínštinou, relay serverem chráněným heslem, kapacitou vzdálených disků a několika dalšími úpravami. Původní projekt a všechny použité open-source knihovny jsou uvedeny v [CREDITS.md](CREDITS.md).

Starfold je bezplatný open-source správce souborů pro Windows 10/11 se sloupcovým zobrazením, záložkami, rozděleným oknem, okamžitým náhledem a paletou příkazů Ctrl+K.

## Proč Starfold?

- **Sloupcové zobrazení** – Miller columns s náhledovým panelem, pro procházení hlubokých stromů složek. Průzkumník nic takového nemá.
- **Klávesnice na prvním místě** – Ctrl+K otevře paletu příkazů se složkami, akcemi a štítky; mezerník otevře náhled.
- **Dva panely v jednom okně** – rozdělené okno s kopírováním a přesunem přes F5 / F6, bez druhého okna Průzkumníku.
- **Malý a lokální** – jeden instalátor okolo 5 MB (Tauri: Rust + WebView2), instaluje se pro uživatele bez práv správce, bez účtu a bez telemetrie.

## Funkce

### Procházení po svém

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/hero-light.png">
  <img src="docs/screenshots/hero-dark.png" alt="Zobrazení Ikony s náhledy obrázků a videí a třemi záložkami">
</picture>

- Zobrazení **Ikony, Seznam a Sloupce**; náhledy obrázků, videí (s odznakem ▶) a PDF.
- **Velikost ikon** – malé, střední nebo velké ikony v zobrazení Ikony (Více → Zobrazit → Velikost ikon, nebo `Ctrl` + kolečko myši); u vybrané položky je vidět větší část dlouhého názvu.
- **Záložky** – zaoblené čipy, každá s vlastní historií, zobrazením, řazením a výběrem; přerovnání tažením, soubor puštěný na záložku se přesune do její složky.
- **Přípony jako v Průzkumníku** – zástupci (.lnk, .url) je neukazují nikdy, ostatní soubory podle nastavení Windows „Skrýt přípony známých typů souborů“, nebo zvol Vždy / Nikdy ve Více → Zobrazit → Přípony souborů. Přejmenování skrytou příponu zachová.
- **Světlý a tmavý režim** podle Windows, nebo nastavený v Více → Vzhled. Rozhraní česky, anglicky a čínsky (zjednodušeně).

### Nástroje

- **Velikosti složek** – Více → Zobrazit → Velikosti složek počítá velikost každé složky v aktuálním zobrazení na pozadí, takže sloupec Velikost funguje i pro složky a řazení podle velikosti porovnává skutečné součty. Změna složky starý průchod zruší; obrovské stromy se zastaví po bezpečnostním limitu.
- **Smíšené řazení** – Více → Zobrazit → Smíšené řazení staví soubory a složky vedle sebe, jako Files, místo aby složky zůstávaly vždy nahoře.
- **Znovu otevřít zavřenou záložku** – Ctrl+Shift+T obnoví naposledy zavřenou záložku včetně složky, zobrazení a řazení.
- **Hash souboru** – klepni pravým tlačítkem na soubor (nebo použij paletu příkazů) pro MD5, SHA-1 a SHA-256; počítá se jedním průchodem s ukazatelem průběhu a tlačítkem Kopírovat.
- **Nahoru z prázdné plochy** – dvojklik na prázdnou plochu seznamu nebo ikon přejde do nadřazené složky, jako ve Files.
- **Otevřít v / Otevřít v editoru** – tlačítko na liště otevře dialog Windows „Otevřít v“; Ctrl+Shift+E otevře vybraný soubor nebo složku ve VS Code, Cursoru, Sublime Text, Notepad++ nebo v Poznámkovém bloku, podle toho, co je nainstalované.
- **Vložit snímek obrazovky** – Ctrl+V s obrázkem ve schránce ho uloží jako PNG s časovým razítkem do aktuální složky.
- **Vlastní zkratky** – Ctrl+Shift+K otevře editor zkratek; klikni na zkratku, stiskni novou kombinaci a konflikty nebo rezervované klávesy budou odmítnuty. Obnoví se jeden příkaz nebo vše.
- **Strom složek v postranním panelu** – Více → Zobrazit → Strom složek přidá líně načítaný strom, který sleduje aktuální složku a po kliknutí naviguje.

Některé z těchto funkcí následují [Files](https://files.community), open-source správce souborů pro Windows. Implementace v Starfold jsou nezávislé.

### Skleněný vzhled a průhlednost

![Starfold s rozmazanou průhledností (Acrylic) nad barevnou tapetou](docs/screenshots/transparency.png)

- **Skleněný vzhled jako výchozí** – titulek, toolbar a záložky leží na jedné poloprůhledné rozmazané desce a výpis pod ní při scrollu prosvítá; skleněná jsou i menu, paleta příkazů a tooltipy.
- **Rozmazané průhledné okno** – za aplikací rozmazaně prosvítá plocha a ostatní okna (Acrylic jako ve Windows 11), ve třech silách: jemná, střední a silná. Text drží kontrast WCAG AA nad světlou, tmavou i pestrou tapetou. Ve výchozím stavu vypnuté.
- **Zapnutí** v Více → Vzhled → Průhlednost, nebo z palety příkazů (Ctrl+K, napiš „průhlednost“).
- Potřebuje Windows 11 22H2 nebo novější se zapnutými Efekty průhlednosti; ve Windows 10 a starších Windows 11 se volba nenabízí. Okno bez fokusu je plné, jako ostatní okna Windows.

### Rozdělené okno

![Rozdělené okno: vlevo Sloupce, vpravo Seznam](docs/screenshots/split-view.png)

- **Ctrl+Shift+D** rozdělí okno na dva nezávislé panely; `Tab` mezi nimi přepíná.
- **F5 / F6** zkopíruje nebo přesune výběr do druhého panelu, jako v Total Commanderu.
- Poměr panelů jde táhnout dělicí čárou (dvojklik = 1:1) a ukládá se.

### Paleta příkazů

![Paleta příkazů s napsaným „dow“](docs/screenshots/command-palette.png)

- **Ctrl+K** hledá složky (Rychlý přístup, nedávné, záložky, podsložky), akce a štítky.
- `~` nebo cestu můžeš zadat přímo; **Ctrl+Enter** hledá soubory v aktuální složce.
- U akcí je vidět klávesová zkratka a nejpoužívanější příkazy jsou nahoře.

### Náhledy

![Sloupcové zobrazení s náhledem videa, délkou a rozlišením](docs/screenshots/previews.png)

- Náhledový sloupec ukáže náhled a u videí **délku a rozlišení**, u obrázků rozměry, u PDF počet stran.
- **Mezerník** otevře náhled pro obrázky, PDF, video, zvuk, text a zdrojáky i vykreslený Markdown; ←/→ přepíná soubory.
- Náhledy a ikony se cachují lokálně v `%LOCALAPPDATA%\dirwise`.

### Běžná práce se soubory

- **Skutečná schránka Windows** – Ctrl+C / Ctrl+X / Ctrl+V fungují s Průzkumníkem, Outlookem i prohlížeči.
- **Drag & drop oběma směry** – soubory jde pustit dovnitř z Průzkumníku nebo z plochy a přetáhnout ven do Průzkumníku, na plochu, do uploadu v prohlížeči, do Discordu nebo do e-mailu. Výchozí je kopie, `Shift` přesouvá.
- **Tlačítko + Nový** v toolbaru – Složka, Textový dokument a všechny typy z nabídky Nový ve Windows (Word, Excel, ZIP …); také v kontextovém menu (Nový ▸) a v paletě příkazů. Kolize názvů dostanou „(2)“ jako v Průzkumníku.
- **Terminály** – PowerShell 7 a Windows PowerShell jsou v Více → Terminál zvlášť; `Shift`+klik na Otevřít v terminálu nabídne libovolný nainstalovaný terminál.
- **Zpět / Znovu** (Ctrl+Z / Ctrl+Y) pro posledních 50 přejmenování, přesunů, kopií, nových položek, smazání a změn štítků.
- **Koš** v postranním panelu – seznam smazaných položek (původní umístění, datum, velikost), Obnovit bez přepsání čehokoli, Smazat trvale, Vysypat koš.
- **Pokračovat jako správce** – v chráněných místech (např. kořen C:\) to nabídne mazání, přesun, vkládání, přejmenování i nová složka a Windows požádá o potvrzení (UAC), jako Průzkumník; aplikace sama jako správce nikdy neběží.
- **Výchozí správce souborů** – Více → Výchozí správce souborů posílá okna složek, „Otevřít“, „Prozkoumat“ a Win+E do Starfold jen pro tvůj účet Windows (HKCU, bez UAC). Windows 11 build 26300+ (KB5132061) registraci Win+E ignoruje, takže Starfold za běhu zachytí Win+E nízkourovňovým hookem; po zavření se vrátí Průzkumník. Původní obsluha se zazálohuje a vrátí při vypnutí nebo odinstalaci; v Nastavení → Výchozí aplikace se Starfold neobjeví. Složky otevřené z Průzkumníku začnou ve správné složce.
- **Titulková lišta jako ve Windows 11** – vlevo malá ikona a název, vpravo standardní tlačítka Minimalizovat / Maximalizovat / Zavřít včetně Snap Layouts při najetí na Maximalizovat.
- **Postranní panel** s Rychlým přístupem (připnuté složky; v kontextovém menu „Připnout do Rychlého přístupu“), Tento počítač (Plocha, Stažené, Dokumenty …), Cloudem, Disky (s ukazateli zaplnění a Košem), Nedávnými a Štítky. Disky se aktualizují po připojení USB. V zobrazení Ikony se při výběru podbarví celá dlaždice.
- **Stavový řádek** ukazuje výběr a volné místo, např. „1 z 52 vybráno · volno 120,7 GB“.

### Vzdálený přístup

![Webová aplikace Starfold v prohlížeči při procházení složky](docs/screenshots/remote-web.png)

- **Více → Vzdálený přístup** spustí v Starfold malý HTTP server a nabídne responzivní webovou aplikaci v čínštině. Z jiného počítače nebo telefonu v ní procházíš sdílené složky, hledáš, prohlížíš obrázky, text, PDF, video a zvuk, nahráváš soubory i celé složky, stahuješ, vytváříš složky, přejmenováváš, kopíruješ, vyjímáš, vkládáš a mažeš do Koše nebo trvale.
- **Soukromé ve výchozím stavu** – server poslouchá jen na 127.0.0.1. Pro zařízení ve tvé síti zapni **Povolit přístup v LAN**. Přístup vyžaduje náhodný 32znakový token, který si prohlížeč po prvním přihlášení uloží.
- **Sdílené složky** – vzdálený prohlížeč se dostane jen do zaškrtnutých složek a disků; zaškrtnutý disk zahrnuje vše v něm. Odškrtnutí složku okamžitě zavře. Výchozí jsou všechny místní disky, proto je před zveřejněním serveru zúž.
- **Bez cloudového účtu** – data jdou přímo mezi prohlížečem a tímto počítačem, nebo přes tunel, který si provozuješ sám. Webová aplikace nedělá žádné externí požadavky.
- **Především HTTPS** – vestavěný server mluví jen HTTP. Nevystavuj jeho port přímo; postav před něj reverzní proxy s certifikátem (Caddy, Nginx) nebo tunel (frp, Tailscale) a do dialogu vlož veřejnou adresu, aby přihlašovací odkazy mířily na správný host.

<details>
<summary>Zveřejnění přes vlastní server (Caddy + frp)</summary>

Počítač může být za NAT; veřejný server potřebuje jen porty 80/443 a jeden port pro tunel. Příklad pro frp 0.52+:

`frps.toml` na veřejném serveru:

```toml
bindPort = 7000
auth.method = "token"
auth.token = "nahrad-dlouhym-nahodnym-tajemstvim"
```

`frpc.toml` na Windows:

```toml
serverAddr = "203.0.113.10"
serverPort = 7000
auth.method = "token"
auth.token = "nahrad-dlouhym-nahodnym-tajemstvim"

[[proxies]]
name = "dirwise"
type = "tcp"
localIP = "127.0.0.1"
localPort = 47821
remotePort = 47822
```

`Caddyfile` na veřejném serveru:

```
files.example.com {
    reverse_proxy 127.0.0.1:47822
}
```

V Starfold pak nastav veřejnou adresu na `https://files.example.com`. Caddy certifikát získá a obnovuje. Port frp omez ve firewallu, token drž v tajnosti a pokud tvoje verze frp nemá TLS ve výchozím stavu, zapni ho. Pokud vlastní server nepotřebuješ, [Tailscale](https://tailscale.com/) nebo jiná WireGuard síť udělá totéž s mnohem menším vystavením.

</details>

### Vzdálená zařízení (relay)

![Vzdálený počítač otevřený v hlavním okně, jeho disky v postranním panelu](docs/screenshots/remote-connections.png)

- **Žádné příchozí porty** – ve **Vzdálených zařízeních** se tento počítač připojí odchozím WebSocketem k relay serveru a objeví se v seznamu zařízení ostatních instalací Starfold, které používají stejný relay. Relay přeposílá požadavky ve stylu prohlížeče na místní server Vzdáleného přístupu.
- **Načtení seznamu zařízení** – klikni na **+** u **Vzdálených připojení** v postranním panelu, zadej adresu relay serveru a stiskni **Načíst zařízení**. Seznam obsahuje i veřejnou složku serveru jen pro čtení. Kliknutím na počítač otevřeš jeho kořen v aktuálním okně; šipka u zařízení v postranním panelu rozbalí jeho disky a vše ostatní (záložky, sloupce, hledání, náhled, přejmenování, kopírování, mazání, nahrávání) funguje jako na místním disku.
- **Omezení toho, co počítač uvidí** – klikni pravým tlačítkem na zařízení v postranním panelu → **Rozsah přístupu** → **Všechny disky** nebo **Jen určená složka…**. Rozsah se pamatuje na tomto počítači. Je to jen klientská pojistka, ne oprávnění na vzdáleném počítači; skutečným limitem zůstávají zaškrtnuté **Vzdálený přístup → Sdílené složky** na vzdáleném počítači.
- **Vlastní relay** – adresa je na čerstvé instalaci záměrně prázdná, takže se zařízení nikdy neposílají na relay, který jsi nezvolil. Relay je malý WebSocket tunel s registrem; provozuj ho v důvěryhodné LAN nebo VPN, případně za HTTPS reverzní proxy s ověřením. Neověřený relay na internet nevystavuj.
- **Relay ber jako důvěryhodnou infrastrukturu** – tato verze nemá koncové šifrování ani ověřování uživatelů. Provozovatel relayu vidí názvy a ID zařízení, přístupové tokeny i nešifrovaný provoz souborů a kdokoli, kdo na relay dosáhne, může otevřít kteréhokoli uvedeného zařízení podle ID bez ohledu na rozsah složek nastavený v klientovi. Používej ho jen s lidmi a servery, kterým věříš.

## Klávesové zkratky

| Zkratka | Akce |
|---|---|
| `Ctrl+T` | Nová záložka |
| `Ctrl+W` | Zavřít záložku |
| `Ctrl+K` | Paleta příkazů (`Ctrl+Enter` = hledat soubory) |
| `Ctrl+Shift+D` | Rozdělit okno na dva panely |
| `F5` / `F6` | Kopírovat / přesunout výběr do druhého panelu (rozdělené okno) |
| `Mezerník` | Náhled |
| `Ctrl+Z` / `Ctrl+Y` | Zpět / znovu |

<details>
<summary>Všechny zkratky</summary>

| Zkratka | Akce |
|---|---|
| `↑` `↓` `←` `→` | Posun výběru (Ikony po mřížce, Sloupce mezi sloupci) |
| `Shift` + šipky / klik | Rozšířit výběr |
| `Ctrl` + klik | Přidat / odebrat položku z výběru |
| `Home` / `End`, `PgUp` / `PgDn` | První / poslední položka, o stránku nahoru / dolů |
| Psaní písmen | Skok na položku, jejíž název jimi začíná |
| `Enter` / `Ctrl+↓` | Otevřít vybranou položku |
| `Backspace` / `Alt+←` | Zpět |
| `Alt+→` | Vpřed |
| `Alt+↑` / `Ctrl+↑` | Nadřazená složka |
| `Ctrl+L` | Editace cesty |
| `Ctrl+F` | Pole hledání (`Enter` = rekurzivní hledání, `↓` = do výsledků, `Esc` = vymazat) |
| `Ctrl+C` / `Ctrl+X` / `Ctrl+V` | Kopírovat / vyjmout / vložit (schránka Windows) |
| `Ctrl+Shift+Z` | Znovu |
| `Tab` | Přepnout aktivní panel (rozdělené okno) |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Další / předchozí záložka |
| `Ctrl+1` … `Ctrl+9` | Záložka 1–8 / poslední záložka |
| `Ctrl+D` | Duplikovat |
| `Ctrl+A` | Vybrat vše (ne ve sloupcovém zobrazení) |
| `Ctrl+Shift+N` | Nová složka |
| `F2` | Přejmenovat |
| `Delete` | Přesunout do koše (v Koši: smazat trvale) |
| `Shift+Delete` | Smazat trvale (s potvrzením) |
| `Ctrl+R` / `F5` | Obnovit (`F5` mimo rozdělené okno) |
| `Ctrl+Shift+.` | Zobrazit / skrýt skryté soubory |
| `Esc` | Zrušit výběr; zavřít výsledky hledání; zavřít menu a dialogy |
| `←` / `→`, `Esc` | Předchozí / další soubor, zavřít (v náhledu) |
| `Ctrl` + kolečko myši | Větší / menší ikony (zobrazení Ikony) |
| Tlačítko myši 4 / 5 | Zpět / vpřed |
| Prostřední klik na složku / záložku | Otevřít v nové záložce / zavřít záložku |

</details>

## Instalace

1. Stáhni `Starfold_…_x64-setup.exe` z [poslední verze](https://github.com/zuaonew-ops/starfold/releases/latest) a spusť ho. Instaluje se jen pro aktuálního uživatele, práva správce nejsou potřeba.
2. Instalátor není digitálně podepsaný, takže Windows SmartScreen ukáže „Systém Windows ochránil váš počítač“. Klikni na **Další informace** → **Přesto spustit**.

Aktualizace z verze 1.5.x (vydané před přejmenováním na Starfold): instalátor starou verzi sám tiše odinstaluje (žádná druhá instalace vedle) a nastavení zůstane. Připnutí na hlavním panelu je potřeba udělat znovu.

<details>
<summary>Známá omezení</summary>

- Jen pro Windows.
- Historie Zpět platí jen za běhu aplikace. Soubor přepsaný volbou *Nahradit* se vrátit nedá.
- Telefony a fotoaparáty (MTP) jsou v panelu vidět, ale otevřou se v Průzkumníku Windows.
- Rekurzivní hledání porovnává jen názvy souborů a končí na 500 výsledcích.
- Záložky ano, víc oken ne.
- Vzdálený přístup je jen přes prohlížeč: žádná nativní mobilní aplikace, žádný P2P přenos a žádné automatické procházení NAT. Zveřejnění na internetu potřebuje vlastní HTTPS reverzní proxy nebo tunel a Starfold musí běžet.
- Vzdálená zařízení potřebují relay server a odchozí připojení. Relay může vyžadovat jedno heslo platné pro celý server, než vydá seznam zařízení; tunel sám nemá uživatelské účty ani šifrování, takže heslo chrání seznam, ne provoz. Rozsah složek hlídá jen tento klient, takže kdokoli, kdo má ID zařízení a jeho token, ho obejde. Relay používej jen v důvěryhodné síti nebo s vlastním řízením přístupu před ním.

</details>

## Soukromí

Starfold dělá tři druhy síťových požadavků. Nejvýš jednou denně se zeptá GitHub API (`api.github.com/repos/zuaonew-ops/starfold/releases/latest`), jestli existuje novější verze, a pokud ano, ukáže proužek s tlačítkem Aktualizovat. Po kliknutí stáhne podepsaný instalátor z vydání na GitHubu a nainstaluje ho na místo, nastavení zůstane a Starfold se restartuje; vypnout jde v Více → Kontrolovat aktualizace. Když je zapnutý **Vzdálený přístup**, běží v Starfold místní HTTP server a prohlížeče, které povolíš, mohou číst a měnit sdílené složky; server se zastaví, když ho vypneš nebo ukončíš Starfold. Když jsou zapnutá **Vzdálená zařízení**, Starfold drží odchozí WebSocket na zadanou adresu relay serveru a ten přenáší stejný provoz souborů i token zařízení; výchozí relay neexistuje, nic se neodešle, dokud adresu nezadáš a zařízení nezapneš, a případné heslo k relay zůstává v místním nastavení aplikace. Nic se neposílá nám ani třetí straně a neshromažďuje se žádná telemetrie. Úplné [zásady ochrany soukromí](PRIVACY.md).

## Sestavení ze zdrojáků

Potřebuješ [Node.js](https://nodejs.org/) 20+, [Rust](https://rustup.rs/) (stable), [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) („Vývoj desktopových aplikací pomocí C++“) a WebView2 (ve Windows 10/11 už je).

```powershell
npm install
npm run tauri dev     # vývojový režim
npm run tauri build   # instalátor → src-tauri/target/release/bundle/nsis/
```

Před každým vydáním spusť `npm run version:patch`. Zvýší verzi v `package.json`, `package-lock.json`, `src-tauri/Cargo.toml` a `Cargo.lock` najednou, takže nainstalovaná kopie vždy uvidí novější verzi. Build s aktualizacemi čte `TAURI_SIGNING_PRIVATE_KEY` (obsah klíče) a `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`; `npm run make:latest` pak vedle podepsaného instalátoru vytvoří manifest `latest.json`.

## Přispívání

Chyby a pull requesty vítány v [Issues](https://github.com/zuaonew-ops/starfold/issues). Před PR spusť `npm run build` a v `src-tauri` `cargo clippy -- -D warnings` a `cargo test`. Texty UI jsou v `src/i18n/` pro dva základní jazyky (angličtina, zjednodušená čínština); ostatní jazyky jsou pluginy — viz [starfold-lang-cs](https://github.com/zuaonew-ops/starfold-lang-cs) a [docs/plugins.md](docs/plugins.md). Bezpečnostní problémy: viz [SECURITY.md](SECURITY.md).

Starfold vzniká s pomocí AI (Claude Code). Autor řídí návrh, testuje a kontroluje každou verzi.

Seznam změn je v [CHANGELOG.md](CHANGELOG.md) (anglicky).

## Postaveno na open source

Starfold je tenká skořápka nad prací mnoha dalších lidí. Hlavní součásti, každá pod vlastní licencí:

| Projekt | K čemu |
| --- | --- |
| [Tauri 2](https://tauri.app) | nativní okno, hostitel WebView, IPC a balení |
| [React 19](https://react.dev) + [TypeScript](https://www.typescriptlang.org) | celé rozhraní |
| [Vite](https://vite.dev) + [Tailwind CSS 4](https://tailwindcss.com) | build a stylování |
| [lucide](https://lucide.dev) | všechny ikony v rozhraní |
| [TanStack Virtual](https://tanstack.com/virtual) | virtualizované seznamy souborů |
| [marked](https://marked.js.org) + [DOMPurify](https://github.com/cure53/DOMPurify) | bezpečný náhled Markdownu |
| [Inter](https://rsms.me/inter/) | písmo rozhraní přes [Fontsource](https://fontsource.org) |
| [tokio](https://tokio.rs), [axum](https://github.com/tokio-rs/axum), [reqwest](https://github.com/seanmonstar/reqwest) | místní HTTP server, klient vzdálených složek |
| [tokio-tungstenite](https://github.com/snapview/tokio-tungstenite) | WebSocket klient pro relay |
| [notify](https://github.com/notify-rs/notify) | sledování složek |
| [walkdir](https://github.com/BurntSushi/walkdir), [trash](https://github.com/Byron/trash-rs), [opener](https://github.com/Seeker14491/opener), [dirs](https://github.com/dirs-dev/dirs-rs) | procházení stromu, Koš, otevírání souborů, známé složky |
| [encoding_rs](https://github.com/hsivonen/encoding_rs) + [chardetng](https://github.com/hsivonen/chardetng) | náhled textu v jiném kódování než UTF-8 |
| [NSIS](https://nsis.sourceforge.io) + [Microsoft WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) | instalátor pro Windows a renderer |

Relay a share servery ve složce [`server/`](server/) jsou Python 3 (standardní knihovna a [websockets](https://github.com/python-websockets/websockets)) za [nginx](https://nginx.org) a [systemd](https://systemd.io).

Kompletní seznam závislostí s licencemi a popisem je v [CREDITS.md](CREDITS.md). Starfold je fork projektu [Dirwise](https://github.com/arcly-studio/dirwise) od Arcly Studio, licence MIT.

## Licence

[MIT](LICENSE)
