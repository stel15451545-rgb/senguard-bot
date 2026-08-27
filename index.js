
const { Client, GatewayIntentBits, Collection, Partials, EmbedBuilder, PermissionsBitField, REST, Routes } = require('discord.js');
const express = require('express');
const fs = require('fs');

// --- CONFIG ---
const TOKEN = process.env.TOKEN || "";
const BANNER = "https://i.imgur.com/4M34hi2.png";

// keep alive for Render Web Service
const app = express();
app.get('/', (req,res)=> res.send('SenGuard Bot is running!'));
app.listen(process.env.PORT || 3000, ()=> console.log('Web server on', process.env.PORT || 3000));

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildModeration],
  partials: [Partials.Channel, Partials.Message, Partials.GuildMember]
});

let warnings = {};
try { warnings = JSON.parse(fs.readFileSync('./warnings.json','utf8')); } catch(e){ warnings={}; }
function saveWarns(){ fs.writeFileSync('./warnings.json', JSON.stringify(warnings,null,2)); }
function getBannerEmbed(title, desc){
  return new EmbedBuilder().setTitle(title).setDescription(desc).setImage(BANNER).setColor(0xFF0000).setTimestamp();
}

const commands = [
  { name:'ban', description:'Bir kullaniciyi banla', options:[{name:'kullanici',description:'Banlanacak kisi',type:6,required:true},{name:'sebep',description:'Sebep',type:3,required:false}], async execute(interaction){
    if(!interaction.member.permissions.has(PermissionsBitField.Flags.BanMembers)) return interaction.reply({embeds:[getBannerEmbed('Yetkin Yok','Ban yetkin yok')],ephemeral:true});
    const user=interaction.options.getMember('kullanici')||interaction.options.getUser('kullanici'); const reason=interaction.options.getString('sebep')||'Sebep yok';
    try{ await interaction.guild.members.ban(user.id||user,{reason}); await interaction.reply({embeds:[getBannerEmbed('Banlandi', `${user} banlandi. Sebep: ${reason}`)]}); }catch(e){ await interaction.reply({embeds:[getBannerEmbed('Hata','Ban atamadim')],ephemeral:true}); }
  }},
  { name:'kick', description:'Bir kullaniciyi kickle', options:[{name:'kullanici',description:'Kisi',type:6,required:true},{name:'sebep',description:'Sebep',type:3,required:false}], async execute(interaction){
    if(!interaction.member.permissions.has(PermissionsBitField.Flags.KickMembers)) return interaction.reply({embeds:[getBannerEmbed('Yetkin Yok','Kick yetkin yok')],ephemeral:true});
    const member=interaction.options.getMember('kullanici'); const reason=interaction.options.getString('sebep')||'Sebep yok';
    try{ await member.kick(reason); await interaction.reply({embeds:[getBannerEmbed('Kicklendi', `${member} kicklendi`)]}) }catch(e){ await interaction.reply({embeds:[getBannerEmbed('Hata','Kick atamadim')],ephemeral:true}); }
  }},
  { name:'timeout', description:'Birine timeout at', options:[{name:'kullanici',type:6,required:true},{name:'sure',description:'Dakika',type:4,required:true},{name:'sebep',type:3,required:false}], async execute(i){
    if(!i.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return i.reply({embeds:[getBannerEmbed('Yetkin Yok','Yetkin yok')],ephemeral:true});
    const m=i.options.getMember('kullanici'); const sure=i.options.getInteger('sure'); const reason=i.options.getString('sebep')||'Yok';
    try{ await m.timeout(sure*60*1000, reason); await i.reply({embeds:[getBannerEmbed('Timeout', `${m} ${sure} dk susturuldu`)]}) }catch(e){ await i.reply({embeds:[getBannerEmbed('Hata','Timeout atamadim')],ephemeral:true}); }
  }},
  { name:'untimeout', description:'Timeout kaldir', options:[{name:'kullanici',type:6,required:true}], async execute(i){
    const m=i.options.getMember('kullanici'); try{ await m.timeout(null); await i.reply({embeds:[getBannerEmbed('Acildi', `${m} susturmasi acildi`)]}) }catch(e){ await i.reply({embeds:[getBannerEmbed('Hata','Acamadim')],ephemeral:true}); }
  }},
  { name:'warn', description:'Uyari ver', options:[{name:'kullanici',type:6,required:true},{name:'sebep',type:3,required:false}], async execute(i){
    const m=i.options.getMember('kullanici')||i.options.getUser('kullanici'); const id=m.id||m.user.id; const reason=i.options.getString('sebep')||'Sebep yok';
    if(!warnings[id]) warnings[id]=[]; warnings[id].push({reason,mod:i.user.id,date:new Date().toISOString()}); saveWarns();
    await i.reply({embeds:[getBannerEmbed('Uyari', `${m} uyarildi (${warnings[id].length}). Sebep: ${reason}`)]});
  }},
  { name:'warnings', description:'Uyarilara bak', options:[{name:'kullanici',type:6,required:true}], async execute(i){
    const m=i.options.getUser('kullanici'); const list=warnings[m.id]||[]; if(list.length==0) return i.reply({embeds:[getBannerEmbed('Temiz', `${m} temiz`)]});
    let desc=list.map((w,idx)=>`${idx+1}. ${w.reason} - <@${w.mod}>`).join('\n'); await i.reply({embeds:[getBannerEmbed(`Uyarilar - ${list.length}`, desc)]});
  }},
  { name:'clearwarnings', description:'Uyarilari sil', options:[{name:'kullanici',type:6,required:true}], async execute(i){
    const m=i.options.getUser('kullanici'); delete warnings[m.id]; saveWarns(); await i.reply({embeds:[getBannerEmbed('Silindi', `${m} uyarilari silindi`)]});
  }},
  { name:'purge', description:'Mesaj sil', options:[{name:'miktar',type:4,required:true}], async execute(i){
    if(!i.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return i.reply({embeds:[getBannerEmbed('Yetkin Yok','Mesaj silme yetkin yok')],ephemeral:true});
    const miktar=i.options.getInteger('miktar'); if(miktar>100||miktar<1) return i.reply({content:'1-100 arasi',ephemeral:true});
    await i.channel.bulkDelete(miktar,true); await i.reply({embeds:[getBannerEmbed('Silindi', `${miktar} mesaj silindi`)]}).then(m=>setTimeout(()=>m.delete().catch(()=>{}),3000));
  }},
  { name:'lock', description:'Kanali kilitle', options:[], async execute(i){
    await i.channel.permissionOverwrites.edit(i.guild.roles.everyone,{SendMessages:false}); await i.reply({embeds:[getBannerEmbed('Kilitlendi','Kanal kilitlendi')]});
  }},
  { name:'unlock', description:'Kanali ac', options:[], async execute(i){
    await i.channel.permissionOverwrites.edit(i.guild.roles.everyone,{SendMessages:null}); await i.reply({embeds:[getBannerEmbed('Acildi','Kanal acildi')]});
  }},
  { name:'slowmode', description:'Yavas mod', options:[{name:'saniye',type:4,required:true}], async execute(i){
    const s=i.options.getInteger('saniye'); await i.channel.setRateLimitPerUser(s); await i.reply({embeds:[getBannerEmbed('Yavas Mod', `Yavas mod ${s} saniye`)]});
  }},
  { name:'nuke', description:'Kanali sifirla', options:[], async execute(i){
    if(!i.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return i.reply({embeds:[getBannerEmbed('Yetkin Yok','Yetkin yok')],ephemeral:true});
    const ch=i.channel; const pos=ch.position; const newCh=await ch.clone(); await ch.delete(); await newCh.setPosition(pos); await newCh.send({embeds:[getBannerEmbed('Nuke','Kanal sifirlandi')]});
  }},
  { name:'avatar', description:'Avatar goster', options:[{name:'kullanici',type:6,required:false}], async execute(i){
    const u=i.options.getUser('kullanici')||i.user; await i.reply({embeds:[new EmbedBuilder().setTitle(`${u.tag} avatar`).setImage(u.displayAvatarURL({size:1024,dynamic:true})).setColor(0xFF0000)]});
  }},
  { name:'userinfo', description:'Kullanici bilgisi', options:[{name:'kullanici',type:6,required:false}], async execute(i){
    const m=i.options.getMember('kullanici')||i.member; await i.reply({embeds:[getBannerEmbed('Kullanici', `${m} | Katilim: <t:${Math.floor(m.joinedTimestamp/1000)}:R>`)]});
  }},
  { name:'serverinfo', description:'Sunucu bilgisi', options:[], async execute(i){
    const g=i.guild; await i.reply({embeds:[getBannerEmbed(g.name, `Uye: ${g.memberCount} | Kurulus: <t:${Math.floor(g.createdTimestamp/1000)}:D>`)]});
  }},
  { name:'say', description:'Bot mesaj yazsin', options:[{name:'mesaj',type:3,required:true}], async execute(i){
    if(!i.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return i.reply({content:'Yetkin yok',ephemeral:true}); const msg=i.options.getString('mesaj'); await i.channel.send(msg); await i.reply({content:'Gonderildi',ephemeral:true});
  }},
  { name:'embed', description:'Embed mesaj', options:[{name:'baslik',type:3,required:true},{name:'aciklama',type:3,required:true}], async execute(i){
    const baslik=i.options.getString('baslik'); const acik=i.options.getString('aciklama'); await i.channel.send({embeds:[getBannerEmbed(baslik,acik)]}); await i.reply({content:'Gonderildi',ephemeral:true});
  }},
  { name:'ping', description:'Bot pingi', options:[], async execute(i){ await i.reply({embeds:[getBannerEmbed('Ping', `${client.ws.ping}ms`)]}) }},
  { name:'help', description:'Yardim menusu', options:[], async execute(i){
    let desc=commands.map(c=>`/${c.name} - ${c.description}`).join('\n'); await i.reply({embeds:[getBannerEmbed('SenGuard Yardim', desc)]});
  }},
];

client.commands = new Collection();
for(const c of commands) client.commands.set(c.name,c);

client.on('interactionCreate', async interaction=>{
  if(!interaction.isChatInputCommand()) return;
  const cmd=client.commands.get(interaction.commandName); if(!cmd) return;
  try{ await cmd.execute(interaction); }catch(e){ console.error(e); if(!interaction.replied) await interaction.reply({content:'Hata',ephemeral:true}); }
});

client.once('ready', async()=>{
  console.log(`Logged as ${client.user.tag} | ${client.commands.size} komut`);
  const rest=new REST({version:'10'}).setToken(TOKEN);
  try{ await rest.put(Routes.applicationCommands(client.user.id),{body:commands.map(c=>({name:c.name,description:c.description,options:c.options}))}); console.log('Slash commands registered'); }catch(e){ console.error(e); }
});

if(!TOKEN) console.error('TOKEN yok! Render Environment -> TOKEN ekle');
else client.login(TOKEN);
