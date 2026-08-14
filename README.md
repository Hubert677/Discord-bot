# Mega Discord Bot

Bot Discord z dużą ilością slash commandów:

**Utility:** `/ping`, `/avatar`, `/userinfo`, `/serverinfo`, `/botinfo`, `/invite`, `/calc`, `/say`, `/embed`, `/remindme`
**Moderacja:** `/kick`, `/ban`, `/unban`, `/timeout`, `/untimeout`, `/warn`, `/warnings`, `/clearwarns`, `/clear`, `/slowmode`, `/lock`, `/unlock`, `/nickname`, `/addrole`, `/removerole`
**Fun:** `/coinflip`, `/dice`, `/8ball`, `/rps`, `/poll`

## 1. Załóż aplikację bota w Discord Developer Portal

1. Wejdź na https://discord.com/developers/applications → **New Application**.
2. W zakładce **Bot** kliknij **Reset Token** i skopiuj token (to Twój `DISCORD_TOKEN`).
3. W tej samej zakładce włącz intencję **Server Members Intent** (potrzebna dla `/userinfo`, moderacji itd.) i **Message Content Intent**.
4. W zakładce **OAuth2 → General** skopiuj **Application ID** (to Twój `CLIENT_ID`).
5. W zakładce **OAuth2 → URL Generator** zaznacz scope `bot` i `applications.commands`, zaznacz potrzebne uprawnienia (dla wygody można dać Administrator) i wejdź w wygenerowany link, żeby dodać bota na swój serwer.

## 2. Uruchomienie lokalnie (opcjonalnie, do testów)

```bash
npm install
cp .env.example .env
# uzupełnij .env: DISCORD_TOKEN, CLIENT_ID, (opcjonalnie GUILD_ID)
npm start
```

`GUILD_ID` w `.env` warto podać na czas testów — komendy rejestrują się wtedy natychmiast tylko
na jednym serwerze. Bez `GUILD_ID` komendy rejestrują się globalnie (do ~1h propagacji).

## 3. Wrzucenie na Render.com

1. Wrzuć ten folder (z `bot.js`, `package.json` itd.) do repozytorium na GitHub/GitLab.
2. Wejdź na https://render.com i zaloguj się (możesz przez GitHub).
3. Kliknij **New +** → **Web Service**.
4. Połącz swoje repozytorium z botem.
5. Ustawienia serwisu:
   - **Name:** dowolna nazwa, np. `mega-discord-bot`
   - **Region:** dowolny, najbliższy Tobie
   - **Branch:** `main` (lub Twój)
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start` (czyli `node bot.js`)
   - **Instance Type:** `Free` wystarczy na start
6. W sekcji **Environment Variables** dodaj:
   - `DISCORD_TOKEN` = Twój token bota
   - `CLIENT_ID` = Application ID
   - `GUILD_ID` = (opcjonalnie, jeśli chcesz szybkiej rejestracji komend na jednym serwerze)
7. Kliknij **Create Web Service**. Render zbuduje i uruchomi bota.
8. W logach powinieneś zobaczyć `🤖 Zalogowano jako ...` oraz `✅ Zarejestrowano X komend`.

### Ważne: bot na darmowym planie Render "usypia"

Darmowy plan Render usypia serwis po ~15 minutach bez ruchu HTTP, co **rozłączy bota z Discordem**.
Bot dodaje mały serwer HTTP (`GET /`) właśnie po to, żeby Render traktował go jako "żywy" web
service — ale to nie zapobiega usypianiu przy braku żądań HTTP. Rozwiązania:

- Najprościej: ustaw darmowy monitoring typu **UptimeRobot** (https://uptimerobot.com), który co
  kilka minut odpytuje adres Twojej usługi z Render (np. `https://twoj-bot.onrender.com/`) i budzi ją.
- Docelowo, jeśli zależy Ci na 100% uptime: przejdź na płatny plan Render (**Starter**, bot nie usypia).

## 4. Dodawanie kolejnych komend

Każda komenda ma dwie części:
1. Definicję w tablicy `commands` (na górze `bot.js`) — nazwa, opis, opcje.
2. Obsługę w `switch (commandName)` w `interactionCreate` — co komenda ma zrobić.

Po dodaniu nowej komendy do tablicy `commands`, wystarczy zrestartować bota (redeploy na Render) —
rejestracja komend odbywa się automatycznie przy starcie (`registerCommands()`).

## 5. Uwaga o trwałości danych

Ostrzeżenia (`/warn`) i przypomnienia (`/remindme`) są trzymane w pamięci (RAM) — restart bota
(np. redeploy) je kasuje. Jeśli chcesz, żeby przetrwały restart, podłącz bazę danych (np. Render
Postgres, darmowy plan też jest dostępny) — mogę Ci to dopisać, jeśli chcesz.
