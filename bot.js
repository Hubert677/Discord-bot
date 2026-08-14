/**
 * MEGA DISCORD BOT — bot.js
 * ---------------------------------------------------------
 * Bot z dużą ilością slash commandów: moderacja, utility, fun.
 * Zbudowany na discord.js v14.
 *
 * Wdrożenie: Render.com (Web Service) — patrz README.md
 * ---------------------------------------------------------
 */

require('dotenv').config();
const express = require('express');
const {
  Client,
  GatewayIntentBits,
  Partials,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID; // opcjonalne

if (!TOKEN || !CLIENT_ID) {
  console.error('❌ Brak DISCORD_TOKEN lub CLIENT_ID w zmiennych środowiskowych!');
  process.exit(1);
}

// ---------------------------------------------------------
// Prosty serwer HTTP — Render (plan Web Service) wymaga
// nasłuchiwania na porcie, żeby uznać usługę za "żywą".
// ---------------------------------------------------------
const app = express();
app.get('/', (req, res) => res.send('Bot działa ✅'));
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🌐 Keepalive server na porcie ${PORT}`));

// ---------------------------------------------------------
// Klient Discord
// ---------------------------------------------------------
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel],
});

// Proste "bazy danych" w pamięci (RAM) — resetują się po restarcie.
// Do trwałego zapisu warnów/przypomnień podepnij np. bazę (Render Postgres, SQLite na dysku itd.)
const warns = new Map(); // userId -> [ {reason, moderator, date}, ... ]
const reminders = new Map(); // dla /remindme

// ---------------------------------------------------------
// DEFINICJE SLASH COMMAND
// ---------------------------------------------------------
const commands = [
  // ---------- UTILITY ----------
  new SlashCommandBuilder().setName('ping').setDescription('Sprawdza opóźnienie bota'),

  new SlashCommandBuilder()
    .setName('avatar')
    .setDescription('Pokazuje avatar użytkownika')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(false)),

  new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Informacje o użytkowniku')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(false)),

  new SlashCommandBuilder().setName('serverinfo').setDescription('Informacje o serwerze'),

  new SlashCommandBuilder().setName('botinfo').setDescription('Informacje o bocie'),

  new SlashCommandBuilder().setName('invite').setDescription('Link zapraszający bota'),

  new SlashCommandBuilder()
    .setName('calc')
    .setDescription('Prosty kalkulator')
    .addStringOption((o) =>
      o.setName('wyrazenie').setDescription('np. (2+2)*3').setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('say')
    .setDescription('Bot powtórzy Twoją wiadomość')
    .addStringOption((o) => o.setName('tekst').setDescription('Treść').setRequired(true)),

  new SlashCommandBuilder()
    .setName('embed')
    .setDescription('Tworzy własny embed')
    .addStringOption((o) => o.setName('tytul').setDescription('Tytuł').setRequired(true))
    .addStringOption((o) => o.setName('opis').setDescription('Opis').setRequired(true))
    .addStringOption((o) =>
      o.setName('kolor').setDescription('Kolor hex, np. #ff0000').setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('remindme')
    .setDescription('Ustawia przypomnienie')
    .addIntegerOption((o) =>
      o.setName('minuty').setDescription('Za ile minut przypomnieć').setRequired(true)
    )
    .addStringOption((o) =>
      o.setName('tresc').setDescription('Treść przypomnienia').setRequired(true)
    ),

  // ---------- MODERACJA ----------
  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Wyrzuca użytkownika z serwera')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(true))
    .addStringOption((o) => o.setName('powod').setDescription('Powód').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Banuje użytkownika')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(true))
    .addStringOption((o) => o.setName('powod').setDescription('Powód').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Odbanowuje użytkownika po ID')
    .addStringOption((o) => o.setName('userid').setDescription('ID użytkownika').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Wycisza użytkownika (timeout)')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(true))
    .addIntegerOption((o) => o.setName('minuty').setDescription('Czas w minutach').setRequired(true))
    .addStringOption((o) => o.setName('powod').setDescription('Powód').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Zdejmuje wyciszenie z użytkownika')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Nadaje ostrzeżenie użytkownikowi')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(true))
    .addStringOption((o) => o.setName('powod').setDescription('Powód').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('Pokazuje ostrzeżenia użytkownika')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(true)),

  new SlashCommandBuilder()
    .setName('clearwarns')
    .setDescription('Czyści ostrzeżenia użytkownika')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Usuwa wiadomości z kanału')
    .addIntegerOption((o) =>
      o.setName('ilosc').setDescription('Ile wiadomości (1-100)').setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Ustawia tryb powolny na kanale')
    .addIntegerOption((o) =>
      o.setName('sekundy').setDescription('Sekundy (0 = wyłącz)').setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Blokuje kanał dla @everyone')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('Odblokowuje kanał dla @everyone')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName('nickname')
    .setDescription('Zmienia nick użytkownika')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(true))
    .addStringOption((o) => o.setName('nick').setDescription('Nowy nick').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames),

  new SlashCommandBuilder()
    .setName('addrole')
    .setDescription('Nadaje rolę użytkownikowi')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(true))
    .addRoleOption((o) => o.setName('rola').setDescription('Rola').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  new SlashCommandBuilder()
    .setName('removerole')
    .setDescription('Zabiera rolę użytkownikowi')
    .addUserOption((o) => o.setName('user').setDescription('Użytkownik').setRequired(true))
    .addRoleOption((o) => o.setName('rola').setDescription('Rola').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  // ---------- FUN ----------
  new SlashCommandBuilder().setName('coinflip').setDescription('Rzuca monetą'),

  new SlashCommandBuilder()
    .setName('dice')
    .setDescription('Rzuca kostką')
    .addIntegerOption((o) => o.setName('scianki').setDescription('Ile ścianek (domyślnie 6)').setRequired(false)),

  new SlashCommandBuilder()
    .setName('8ball')
    .setDescription('Magiczna kula odpowie na pytanie')
    .addStringOption((o) => o.setName('pytanie').setDescription('Twoje pytanie').setRequired(true)),

  new SlashCommandBuilder()
    .setName('rps')
    .setDescription('Zagraj w kamień-papier-nożyce')
    .addStringOption((o) =>
      o
        .setName('wybor')
        .setDescription('Twój wybór')
        .setRequired(true)
        .addChoices(
          { name: 'Kamień', value: 'kamien' },
          { name: 'Papień', value: 'papier' },
          { name: 'Nożyce', value: 'nozyce' }
        )
    ),

  new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Tworzy ankietę z reakcjami 👍/👎')
    .addStringOption((o) => o.setName('pytanie').setDescription('Pytanie ankiety').setRequired(true)),
].map((c) => c.toJSON());

// ---------------------------------------------------------
// REJESTRACJA SLASH COMMAND (przy starcie bota)
// ---------------------------------------------------------
const rest = new REST({ version: '10' }).setToken(TOKEN);

async function registerCommands() {
  try {
    if (GUILD_ID) {
      // Rejestracja na jednym serwerze — działa natychmiast, idealne do testów.
      await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
        body: commands,
      });
      console.log(`✅ Zarejestrowano ${commands.length} komend na serwerze ${GUILD_ID}`);
    } else {
      // Rejestracja globalna — propagacja do wszystkich serwerów może zająć do ~1h.
      await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
      console.log(`✅ Zarejestrowano ${commands.length} komend globalnie`);
    }
  } catch (err) {
    console.error('❌ Błąd rejestracji komend:', err);
  }
}

// ---------------------------------------------------------
// FUNKCJE POMOCNICZE
// ---------------------------------------------------------
function safeEval(expr) {
  // Bardzo ograniczony "kalkulator" — dopuszcza tylko cyfry, kropki, spacje i + - * / ( ) %
  if (!/^[0-9+\-*/().%\s]+$/.test(expr)) return null;
  try {
    // eslint-disable-next-line no-new-func
    return Function(`"use strict"; return (${expr})`)();
  } catch {
    return null;
  }
}

const eightBallAnswers = [
  'Zdecydowanie tak.',
  'Jak najbardziej.',
  'Bez wątpienia.',
  'Raczej tak.',
  'Nie jestem pewien, zapytaj później.',
  'Nie mogę teraz przewidzieć.',
  'Skoncentruj się i zapytaj ponownie.',
  'Nie licz na to.',
  'Moja odpowiedź brzmi: nie.',
  'Wygląda to bardzo wątpliwie.',
];

// ---------------------------------------------------------
// CLIENT READY
// ---------------------------------------------------------
client.once('ready', async () => {
  console.log(`🤖 Zalogowano jako ${client.user.tag}`);
  await registerCommands();
});

// ---------------------------------------------------------
// OBSŁUGA INTERAKCJI (slash commands)
// ---------------------------------------------------------
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const { commandName, options, guild, member, channel } = interaction;

  try {
    switch (commandName) {
      // ---------- UTILITY ----------
      case 'ping': {
        const sent = await interaction.reply({ content: 'Liczę...', fetchReply: true });
        const latency = sent.createdTimestamp - interaction.createdTimestamp;
        await interaction.editReply(
          `🏓 Pong! Opóźnienie wiadomości: **${latency}ms** | API: **${Math.round(client.ws.ping)}ms**`
        );
        break;
      }

      case 'avatar': {
        const user = options.getUser('user') || interaction.user;
        const embed = new EmbedBuilder()
          .setTitle(`Avatar ${user.username}`)
          .setImage(user.displayAvatarURL({ size: 1024, extension: 'png' }))
          .setColor(0x5865f2);
        await interaction.reply({ embeds: [embed] });
        break;
      }

      case 'userinfo': {
        const user = options.getUser('user') || interaction.user;
        const gm = guild ? await guild.members.fetch(user.id).catch(() => null) : null;
        const embed = new EmbedBuilder()
          .setTitle(`Informacje o ${user.username}`)
          .setThumbnail(user.displayAvatarURL())
          .addFields(
            { name: 'ID', value: user.id, inline: true },
            { name: 'Konto założone', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:D>`, inline: true },
            {
              name: 'Dołączył na serwer',
              value: gm ? `<t:${Math.floor(gm.joinedTimestamp / 1000)}:D>` : 'brak danych',
              inline: true,
            },
            {
              name: 'Role',
              value: gm ? gm.roles.cache.map((r) => r.toString()).join(' ').slice(0, 1000) || 'brak' : 'brak danych',
            }
          )
          .setColor(0x5865f2);
        await interaction.reply({ embeds: [embed] });
        break;
      }

      case 'serverinfo': {
        if (!guild) return interaction.reply({ content: 'Ta komenda działa tylko na serwerze.', ephemeral: true });
        const embed = new EmbedBuilder()
          .setTitle(guild.name)
          .setThumbnail(guild.iconURL() || null)
          .addFields(
            { name: 'Właściciel', value: `<@${guild.ownerId}>`, inline: true },
            { name: 'Członkowie', value: `${guild.memberCount}`, inline: true },
            { name: 'Utworzony', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
            { name: 'Kanały', value: `${guild.channels.cache.size}`, inline: true },
            { name: 'Role', value: `${guild.roles.cache.size}`, inline: true },
            { name: 'ID', value: guild.id, inline: true }
          )
          .setColor(0x5865f2);
        await interaction.reply({ embeds: [embed] });
        break;
      }

      case 'botinfo': {
        const uptimeSec = Math.floor(client.uptime / 1000);
        const embed = new EmbedBuilder()
          .setTitle('Informacje o bocie')
          .addFields(
            { name: 'Serwery', value: `${client.guilds.cache.size}`, inline: true },
            { name: 'Uptime', value: `${uptimeSec}s`, inline: true },
            { name: 'Ping API', value: `${Math.round(client.ws.ping)}ms`, inline: true },
            { name: 'Discord.js', value: require('discord.js').version, inline: true }
          )
          .setColor(0x5865f2);
        await interaction.reply({ embeds: [embed] });
        break;
      }

      case 'invite': {
        const link = `https://discord.com/api/oauth2/authorize?client_id=${CLIENT_ID}&permissions=8&scope=bot%20applications.commands`;
        await interaction.reply({ content: `🔗 Zaproś mnie: ${link}` });
        break;
      }

      case 'calc': {
        const expr = options.getString('wyrazenie');
        const result = safeEval(expr);
        if (result === null) {
          await interaction.reply({ content: '❌ Niepoprawne wyrażenie.', ephemeral: true });
        } else {
          await interaction.reply(`🧮 \`${expr}\` = **${result}**`);
        }
        break;
      }

      case 'say': {
        const text = options.getString('tekst');
        await interaction.reply({ content: '✅ Wysłano.', ephemeral: true });
        await channel.send(text);
        break;
      }

      case 'embed': {
        const tytul = options.getString('tytul');
        const opis = options.getString('opis');
        let kolor = options.getString('kolor') || '#5865F2';
        if (!/^#?[0-9a-fA-F]{6}$/.test(kolor)) kolor = '#5865F2';
        const embed = new EmbedBuilder()
          .setTitle(tytul)
          .setDescription(opis)
          .setColor(kolor.replace('#', '0x'));
        await interaction.reply({ embeds: [embed] });
        break;
      }

      case 'remindme': {
        const minutes = options.getInteger('minuty');
        const tresc = options.getString('tresc');
        if (minutes <= 0 || minutes > 10080) {
          return interaction.reply({ content: '❌ Podaj czas między 1 a 10080 minut.', ephemeral: true });
        }
        await interaction.reply(`⏰ Ok, przypomnę Ci za **${minutes} min**: "${tresc}"`);
        const timeout = setTimeout(async () => {
          interaction.user.send(`⏰ Przypomnienie: ${tresc}`).catch(() => {
            channel.send(`⏰ <@${interaction.user.id}>, przypomnienie: ${tresc}`);
          });
          reminders.delete(interaction.id);
        }, minutes * 60 * 1000);
        reminders.set(interaction.id, timeout);
        break;
      }

      // ---------- MODERACJA ----------
      case 'kick': {
        const user = options.getUser('user');
        const powod = options.getString('powod') || 'Brak podanego powodu';
        const target = await guild.members.fetch(user.id).catch(() => null);
        if (!target) return interaction.reply({ content: '❌ Nie znaleziono użytkownika.', ephemeral: true });
        if (!target.kickable) return interaction.reply({ content: '❌ Nie mogę wyrzucić tej osoby.', ephemeral: true });
        await target.kick(powod);
        await interaction.reply(`👢 Wyrzucono **${user.tag}**. Powód: ${powod}`);
        break;
      }

      case 'ban': {
        const user = options.getUser('user');
        const powod = options.getString('powod') || 'Brak podanego powodu';
        const target = await guild.members.fetch(user.id).catch(() => null);
        if (target && !target.bannable) return interaction.reply({ content: '❌ Nie mogę zbanować tej osoby.', ephemeral: true });
        await guild.members.ban(user.id, { reason: powod });
        await interaction.reply(`🔨 Zbanowano **${user.tag}**. Powód: ${powod}`);
        break;
      }

      case 'unban': {
        const userId = options.getString('userid');
        await guild.members.unban(userId).catch(() => null);
        await interaction.reply(`✅ Odbanowano użytkownika o ID **${userId}** (jeśli był zbanowany).`);
        break;
      }

      case 'timeout': {
        const user = options.getUser('user');
        const minutes = options.getInteger('minuty');
        const powod = options.getString('powod') || 'Brak podanego powodu';
        const target = await guild.members.fetch(user.id).catch(() => null);
        if (!target) return interaction.reply({ content: '❌ Nie znaleziono użytkownika.', ephemeral: true });
        await target.timeout(minutes * 60 * 1000, powod);
        await interaction.reply(`🔇 Wyciszono **${user.tag}** na **${minutes} min**. Powód: ${powod}`);
        break;
      }

      case 'untimeout': {
        const user = options.getUser('user');
        const target = await guild.members.fetch(user.id).catch(() => null);
        if (!target) return interaction.reply({ content: '❌ Nie znaleziono użytkownika.', ephemeral: true });
        await target.timeout(null);
        await interaction.reply(`🔊 Zdjęto wyciszenie z **${user.tag}**.`);
        break;
      }

      case 'warn': {
        const user = options.getUser('user');
        const powod = options.getString('powod');
        const list = warns.get(user.id) || [];
        list.push({ reason: powod, moderator: interaction.user.tag, date: new Date().toISOString() });
        warns.set(user.id, list);
        await interaction.reply(`⚠️ Ostrzeżono **${user.tag}**. Powód: ${powod} (łącznie: ${list.length})`);
        break;
      }

      case 'warnings': {
        const user = options.getUser('user');
        const list = warns.get(user.id) || [];
        if (list.length === 0) {
          await interaction.reply(`✅ **${user.tag}** nie ma żadnych ostrzeżeń.`);
        } else {
          const desc = list.map((w, i) => `**${i + 1}.** ${w.reason} — od ${w.moderator} (${w.date.slice(0, 10)})`).join('\n');
          const embed = new EmbedBuilder().setTitle(`Ostrzeżenia: ${user.tag}`).setDescription(desc).setColor(0xffcc00);
          await interaction.reply({ embeds: [embed] });
        }
        break;
      }

      case 'clearwarns': {
        const user = options.getUser('user');
        warns.delete(user.id);
        await interaction.reply(`🧹 Wyczyszczono ostrzeżenia **${user.tag}**.`);
        break;
      }

      case 'clear': {
        const amount = options.getInteger('ilosc');
        if (amount < 1 || amount > 100) {
          return interaction.reply({ content: '❌ Podaj liczbę od 1 do 100.', ephemeral: true });
        }
        const deleted = await channel.bulkDelete(amount, true);
        await interaction.reply({ content: `🧹 Usunięto **${deleted.size}** wiadomości.`, ephemeral: true });
        break;
      }

      case 'slowmode': {
        const seconds = options.getInteger('sekundy');
        await channel.setRateLimitPerUser(seconds);
        await interaction.reply(seconds === 0 ? '✅ Tryb powolny wyłączony.' : `🐢 Tryb powolny ustawiony na **${seconds}s**.`);
        break;
      }

      case 'lock': {
        await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: false });
        await interaction.reply('🔒 Kanał zablokowany.');
        break;
      }

      case 'unlock': {
        await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: true });
        await interaction.reply('🔓 Kanał odblokowany.');
        break;
      }

      case 'nickname': {
        const user = options.getUser('user');
        const nick = options.getString('nick');
        const target = await guild.members.fetch(user.id).catch(() => null);
        if (!target) return interaction.reply({ content: '❌ Nie znaleziono użytkownika.', ephemeral: true });
        await target.setNickname(nick);
        await interaction.reply(`✏️ Zmieniono nick **${user.tag}** na **${nick}**.`);
        break;
      }

      case 'addrole': {
        const user = options.getUser('user');
        const role = options.getRole('rola');
        const target = await guild.members.fetch(user.id).catch(() => null);
        if (!target) return interaction.reply({ content: '❌ Nie znaleziono użytkownika.', ephemeral: true });
        await target.roles.add(role);
        await interaction.reply(`✅ Nadano rolę **${role.name}** użytkownikowi **${user.tag}**.`);
        break;
      }

      case 'removerole': {
        const user = options.getUser('user');
        const role = options.getRole('rola');
        const target = await guild.members.fetch(user.id).catch(() => null);
        if (!target) return interaction.reply({ content: '❌ Nie znaleziono użytkownika.', ephemeral: true });
        await target.roles.remove(role);
        await interaction.reply(`✅ Zabrano rolę **${role.name}** użytkownikowi **${user.tag}**.`);
        break;
      }

      // ---------- FUN ----------
      case 'coinflip': {
        const result = Math.random() < 0.5 ? 'Orzeł 🪙' : 'Reszka 🪙';
        await interaction.reply(result);
        break;
      }

      case 'dice': {
        const sides = options.getInteger('scianki') || 6;
        const roll = Math.floor(Math.random() * sides) + 1;
        await interaction.reply(`🎲 Wypadło: **${roll}** (k${sides})`);
        break;
      }

      case '8ball': {
        const pytanie = options.getString('pytanie');
        const odp = eightBallAnswers[Math.floor(Math.random() * eightBallAnswers.length)];
        const embed = new EmbedBuilder()
          .setTitle('🎱 Magiczna kula')
          .addFields({ name: 'Pytanie', value: pytanie }, { name: 'Odpowiedź', value: odp })
          .setColor(0x2f3136);
        await interaction.reply({ embeds: [embed] });
        break;
      }

      case 'rps': {
        const choices = ['kamien', 'papier', 'nozyce'];
        const botChoice = choices[Math.floor(Math.random() * 3)];
        const userChoice = options.getString('wybor');
        let result;
        if (userChoice === botChoice) result = 'Remis! 🤝';
        else if (
          (userChoice === 'kamien' && botChoice === 'nozyce') ||
          (userChoice === 'papier' && botChoice === 'kamien') ||
          (userChoice === 'nozyce' && botChoice === 'papier')
        )
          result = 'Wygrałeś! 🎉';
        else result = 'Przegrałeś! 😢';
        await interaction.reply(`Ty: **${userChoice}** vs Bot: **${botChoice}** → ${result}`);
        break;
      }

      case 'poll': {
        const pytanie = options.getString('pytanie');
        const embed = new EmbedBuilder()
          .setTitle('📊 Ankieta')
          .setDescription(pytanie)
          .setFooter({ text: `Utworzone przez ${interaction.user.tag}` })
          .setColor(0x5865f2);
        const msg = await interaction.reply({ embeds: [embed], fetchReply: true });
        await msg.react('👍');
        await msg.react('👎');
        break;
      }

      default:
        await interaction.reply({ content: '❓ Nieznana komenda.', ephemeral: true });
    }
  } catch (err) {
    console.error(`Błąd przy obsłudze /${commandName}:`, err);
    const payload = { content: '❌ Wystąpił błąd przy wykonywaniu komendy.', ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(payload).catch(() => {});
    } else {
      await interaction.reply(payload).catch(() => {});
    }
  }
});

client.login(TOKEN);
