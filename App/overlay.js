(() => {
"use strict";
if (window.__subnivel) return;
const ask = (op, text = "", more) => webkit.messageHandlers.app.postMessage({ op, text, ...more });

/* ---------- Ajustes ---------- */
const S = { lvl: 2, mode: "auto", big: false, box: false, fill: false, on: true, ai: true, nf: true, known: [] };
try { Object.assign(S, JSON.parse(localStorage.getItem("subnivel") || "{}")); } catch {}
const save = () => { try { localStorage.setItem("subnivel", JSON.stringify(S)); } catch {} };

/* ---------- Palabras ---------- */
const norm = w => w.toLowerCase().replace(/[’‘]/g, "'").replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
const rank = new Map("__FREQ__".split(" ").map((w, i) => [w, i]));
const IRR = {};
"be am is are was were been being;have has had having;do does did done;go goes went gone;get got gotten;take took taken;make made;come came;give gave given;throw threw thrown;break broke broken;bring brought;catch caught;run ran;show showed shown;find found;hang hung;hold held;put putting;set setting;cut cutting;stand stood;drink drank drunk;spill spilt;bite bit bitten;kick kicked;ring rang rung;sleep slept;think thought;hit hitting;lay laid;eat ate eaten;say said;see saw seen;feel felt;lose lost;meet met;hear heard;write wrote written;speak spoke spoken;forget forgot forgotten;choose chose chosen;steal stole stolen;spend spent;mean meant;become became;buy bought;teach taught;sit sat;send sent;pay paid;sell sold;win won;wear wore worn;drive drove driven;fall fell fallen;fly flew flown;grow grew grown;ride rode ridden;rise rose risen;shoot shot;sing sang sung;swear swore sworn;wake woke woken;build built;fight fought;feed fed;lead led;lend lent;light lit;shake shook shaken;shut shutting;sink sank sunk;stick stuck;strike struck;tear tore torn;understand understood;hide hid hidden;freeze froze frozen;draw drew drawn;blow blew blown;begin began begun;child children;man men;woman women;person people;foot feet;tooth teeth;wife wives;life lives;tell told;know knew known;keep kept;leave left;deal dealt;pick picked;swing swung;beat beaten"
  .split(";").forEach(r => { const [b, ...f] = r.split(" "); f.forEach(x => IRR[x] = b); });
// Posibles formas base de una palabra: "figured" → "figure", "figur"
function bases(w) {
  const o = [w]; if (IRR[w]) o.push(IRR[w]);
  if (/ies$/.test(w)) o.push(w.slice(0, -3) + "y");
  if (/ied$/.test(w)) o.push(w.slice(0, -3) + "y");
  if (/es$/.test(w)) o.push(w.slice(0, -2));
  if (/[^s]s$/.test(w)) o.push(w.slice(0, -1));
  for (const e of ["ed", "ing", "er", "est", "ly"]) if (w.endsWith(e) && w.length > e.length + 2) {
    const r = w.slice(0, -e.length); o.push(r, r + "e"); if (/(.)\1$/.test(r)) o.push(r.slice(0, -1));
  }
  if (/in'$/.test(w)) o.push(w.slice(0, -1) + "g");
  if (/'s$/.test(w)) o.push(w.slice(0, -2));
  return o;
}
const LEMMA = new Set(), DICT = new Map(), VOC = new Map();
// Forma española → posibles palabras de diccionario: "murió" → morir.
const FORM = { root: new Map(), memo: new Map(), get(w) {
  let o = this.memo.get(w); if (o !== undefined) return o; o = LEMMA.has(w) ? [w] : [];
  for (let i = w.length; i >= 0; i--) for (const [l, s] of this.root.get(w.slice(0, i)) || []) if (l !== w && s().has(w.slice(i)) && !o.includes(l)) o.push(l);
  o = o.length ? o : undefined; if (this.memo.size > 20000) this.memo.clear(); this.memo.set(w, o); return o;
} };
{
  const [exprs, rest = ""] = "__DICT__".split("\n#VOCABULARIO\n"), [voc, forms = ""] = rest.split("\n#FORMAS\n");
  exprs.split("\n").filter(Boolean).forEach(l => {
    const [en, es, lvl, note] = l.split("|"), p = en.toLowerCase().split(" "), e = { en, es, lvl: +lvl, note, p };
    (DICT.get(p[0]) || DICT.set(p[0], []).get(p[0])).push(e);
  });
  for (const l of voc.split("\n")) { const i = l.indexOf(":"); if (i > 0) VOC.set(l.slice(0, i), l.slice(i + 1)); }
  // Cada lema guarda su raíz y sus terminaciones; las formas se buscan al vuelo, sin desplegarlas todas.
  const models = [], set = x => { let v; return () => v || (v = new Set(x.split(","))); };
  for (const l of forms.split("\n")) if (l) {
    const [w, n, f] = l.split(":"); if (w[0] === "=") { models[+w.slice(1)] = set(n); continue; }
    const pre = w.slice(0, +n), e = [w, f ? f[0] === "@" ? models[+f.slice(1)] : set(f) : null], a = FORM.root.get(pre); LEMMA.add(w); if (e[1]) a ? a.push(e) : FORM.root.set(pre, [e]);
  }
}
for (const a of DICT.values()) a.sort((x, y) => y.p.length - x.p.length);
// Nivel 0: frase entera en español. En los demás, a partir de qué rareza se traduce y cuántas cosas por línea.
const RARE = { 0: 1e9, 1: 250, 2: 2500, 3: 10000 }, MAX = { 0: 0, 1: 3, 2: 2, 3: 2 };
// Expresiones con un solo significado posible: valen aunque la frase traducida lo diga de otra forma.
const SURE = new Set("dmv irs ged gpa 401k sophomore freshman valedictorian potluck redneck hillbilly sorority frat homecoming prom jaywalking misdemeanor felony dibs douchebag badass wuss no-brainer downsizing severance micromanage yankee-swap".split(" "));
// Expresiones hechas a mano que casi siempre quieren decir lo mismo, traduzca lo que traduzca Netflix.
const FIRM = new Set("all of the sudden;as a matter of fact;as far as i know;as soon as possible;ask out;at first sight;at least;at the end of the day;because of;better late than never;big deal;by all means;by the way;call in sick;calm down;can't help it;can't stand;change my mind;change your mind;close call;cost an arm and a leg;crush on;cut it out;deal with;end up;every now and then;fair enough;fall asleep;fall in love;feel free;fingers crossed;for crying out loud;for god's sake;for heaven's sake;freak out;from now on;from scratch;get a grip;get a life;get along;get away with;get back at;get carried away;get fired;get in trouble;get into trouble;get off my back;get out of here;get rid of;get this straight;get to the point;get used to;give me a break;give up;good for you;had better;have a crush on;have a point;hit the nail on the head;how come;how dare you;human resources;i can't wait;i couldn't care less;in charge of;in front of;in no time;in the long run;in the meantime;it doesn't matter;just kidding;keep an eye on;keep in touch;keep it down;kid me;knock it off;leave me alone;let the cat out of the bag;long story short;look after;look forward to;lose my mind;lose your mind;make a living;make ends meet;make fun of;make it up to you;make sure;make yourself at home;mess with her;mess with him;mess with me;mess with them;mess with you;might as well;mind your own business;my bad;never mind;no big deal;no kidding;no longer;no offense;no way;no wonder;none taken;of course;on my own;on purpose;on second thought;on the other hand;on the verge of;once in a while;out of the blue;out of your mind;pain in the ass;pain in the neck;pay attention;pull yourself together;put up with;right now;sales rep;screw up;shut up;son of a bitch;sooner or later;speak of the devil;stab in the back;stab me in the back;stand up for;such a jerk;suck up to;take advantage of;take care of;take for granted;take it easy;take sides;take your time;that makes two of us;throw a party;to be honest;what a shame;what the hell;what's going on;what's the matter;what's wrong with you;who's in charge;would rather;you're welcome".split(";"));
const sure = e => FIRM.has(e.en) || (e.p.length > 1 && e.lvl === 3) || e.p.length > 3 || SURE.has(e.en);

/* Sonidos y acotaciones: [PHONE RINGING]. Se traducen siempre enteros. */
const CUES = {};
`(tele)?phone (is )?ring(s|ing)?|suena el teléfono
cell ?phone (ring|buzz|vibrat)(s|es|ing)?|suena el móvil
(line|phone) (is )?(ringing|rings)|da tono
phone (beeps|chimes|buzzes|vibrates|buzzing|beeping)|suena el móvil
doorbell (rings|ringing|chimes)|suena el timbre
bell (rings|ringing|dings)|suena una campana
door opens|se abre la puerta
door closes|se cierra la puerta
door (opens and closes|opens, closes)|se abre y se cierra la puerta
door (slams|shuts)|portazo
door creaks|chirría la puerta
(knock(s|ing)?|knock(s|ing)? (on|at) (the )?door)|llaman a la puerta
(laughs|laughing|laughter)|risas
(both|all) (laugh|laughing)|se ríen
(chuckles|chuckling|giggles|giggling)|risita
(sighs|sighing)|suspira
(clears|clearing) throat|carraspea
(crying|sobbing|cries|sobs|weeping)|llora
sniff(s|les|ing|ling)|se sorbe la nariz
gasp(s|ing)|se queda sin aliento
(groans|groaning)|se queja
(grunts|grunting)|gruñe
scoffs|resopla con desprecio
(screams|screaming)|grita
(whispers|whispering)|susurra
cough(s|ing)|tose
(sneezes|sneezing)|estornuda
(yawns|yawning)|bosteza
(snores|snoring)|ronca
exhales|suelta el aire
inhales|coge aire
(applause|clapping)|aplausos
(cheering|cheers|cheers and applause|cheering and applause)|vítores
crowd cheering|el público vitorea
(indistinct|overlapping|background) (chatter|chattering|conversations?|talking)|conversaciones de fondo
(speaking|talking) indistinctly|habla sin que se entienda
mouthing( words)?|mueve los labios sin hablar
(music playing|♪+)|suena música
theme (music|song)( playing| plays)?|sintonía
(keyboard (clacking|clicking)|typing)|teclea
(horn (honks|honking)|car horn honks)|pitan con el claxon
(dog barking|dog barks)|ladra un perro
(siren|sirens) wailing|suenan sirenas
(beeping|beeps)|pitidos
engine (starts|starting)|arranca un motor
tires (screech|screeching)|chirrían los neumáticos
car alarm (blaring|sounds)|suena la alarma de un coche
glass (breaks|breaking|shatters|shattering)|se rompen cristales
(gunshot|gunshots|gunfire)|disparos
footsteps( approaching)?|pasos
silence|silencio
on (the )?phone|por teléfono
on (tv|television)|en la tele
over (the )?(pa|intercom)|por megafonía
(in|speaking|speaks) spanish|en español
(in|speaking|speaks) french|en francés
(in|speaking|speaks) german|en alemán
(high-pitched|deep|normal|mocking) voice|cambia la voz
(sarcastically|sarcastic)|con sarcasmo
(quietly|softly)|en voz baja
(singing|sings)|canta
(imitates|imitating|mimics) .+|hace una imitación
beatboxing|hace ritmos con la boca
thud|golpe seco
crash(es|ing)?|estruendo
(loud |distant |heavy )?(banging|thudding|thumping|pounding)|golpes
(loud |metallic )?(clattering|clatter|rattling|clanging|clanking)|traqueteo
(loud |electronic |rapid |steady )?(beeping|beeps)|pitidos
(loud |electric |electrical )?(buzzing|buzz)|zumbido
(loud |metal |metallic )?(creaking|squeaking)|chirridos
(loud |distant )?(explosion|explosions)|explosión
(loud |distant |heavy )?rumbling|retumbo
(footsteps|steps) (fading|receding|depart|departing)|pasos que se alejan
toilet (flushes|flushing|flush)|tiran de la cadena
(stomach) (growls|growling|rumbles|rumbling|gurgling)|le rugen las tripas
mouths( words)?|mueve los labios sin hablar
(no|without) (audio|audible dialogue|sound|dialogue)|sin sonido
(record scratch|record scratches)|frenazo de vinilo
(kisses|kissing|smooches)|beso
(static|static crackling)|interferencias
(feedback|feedback whines|microphone feedback)|se acopla el micrófono
(speaking|speaks|talking) (foreign language|in foreign language|in native language)|habla en otro idioma
(speaking|talking) (indistinct|inaudibly)|habla sin que se entienda`.split("\n").forEach(l => { const i = l.lastIndexOf("|"); CUES[l.slice(0, i)] = l.slice(i + 1); });
const CUE = Object.entries(CUES).map(([r, es]) => [new RegExp("^(?:" + r + ")$"), es]);
function cueText(s) { return s.replace(/[[\]()♪*]/g, " ").replace(/\s+/g, " ").trim().replace(/[.!:]+$/, "").toLowerCase(); }
/* Nombres propios que también son palabras: Bandit, Creed, Holly. No se traducen.
   Se sacan del archivo de subtítulos: van con mayúscula en mitad de frase y nunca en minúscula. */
const NAMES = new Set("bandit creed holly sprinkles".split(" "));
const NOTNAME = new Set("i god lord jesus christ satan devil christmas easter thanksgiving halloween hanukkah internet bible earth heaven hell mom mommy mama dad daddy papa grandma grandpa nana aunt uncle doctor sir madam captain officer president king queen prince princess coach professor father mother sister brother honey sweetie boss monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december north south east west congress senate army navy state office company team party news times street avenue road park lake river city county beach island hotel bank".split(" "));
function learnNames(cues) {
  const solo = {}, low = {}, subj = {};
  for (const { t } of cues) for (const line of t.split("\n")) {
    const cue = line.match(/^[\[(]\s*([A-Za-z]+) ([a-z]+s|[A-Z]+S)\b/); if (cue) subj[cue[1].toLowerCase()] = 1;
    if (!/[a-z]/.test(line)) continue;
    const w = line.split(/\s+/);
    w.forEach((x, i) => {
      const n = norm(x).replace(/'s$/, ""); if (!/^[a-z]{3,}$/.test(n)) return;
      const up = /^[^A-Za-z]*[A-Z][a-z]/.test(x);
      if (!up) { low[n] = (low[n] || 0) + 1; return; }
      const prev = w[i - 1], next = w[i + 1];
      if (!prev || /[.?!:"“\])♪-]$/.test(prev)) return;                       // principio de frase: no dice nada
      if (/^[A-Z][a-z]/.test(prev) || (next && /^[A-Z][a-z]/.test(next) && !/[.?!,]$/.test(x))) return;   // "Party Planning Committee"
      solo[n] = (solo[n] || 0) + 1;
    });
  }
  let added = false;
  for (const n in solo) if (!low[n] && (solo[n] > 1 || subj[n]) && VOC.has(n) && !NOTNAME.has(n) && !/(ish|ese|ian|ean|ican)$/.test(n) && !NAMES.has(n)) { NAMES.add(n); added = true; }
  return added;
}
// Para que el traductor no los toque, se cambian por un nombre que no significa nada y luego se devuelven.
const MASK = ["Marlon", "Selma", "Dexter"];
async function trNames(text, cue) {
  const found = [...new Set((text.match(/[A-Za-z]+/g) || []).filter(w => NAMES.has(w.toLowerCase()) && (cue || /^[A-Z]/.test(w))))].slice(0, 3);
  if (!found.length) return polish(await tr(text), text);
  let t = text; found.forEach((w, i) => { t = t.replace(new RegExp("\\b" + w + "\\b", "g"), MASK[i]); });
  let es = await tr(t);
  if (!found.every((w, i) => es.includes(MASK[i]))) return polish(await tr(text), text);
  found.forEach((w, i) => { es = es.split(MASK[i]).join(w[0].toUpperCase() + w.slice(1).toLowerCase()); });
  return polish(es, text);
}
// Retoques de estilo: correcto pero que nadie dice.
const STYLE = [
  [/\bsurge\b|\brush\b/i, /\b(la|una|esa|esta) (oleada|ola|subida|ráfaga|avalancha|corriente)( repentina)? de (miedo|adrenalina|energía|emoción|euforia|poder|confianza)/gi, (m, a, b, c, d) => ({ la: "el", una: "un", esa: "ese", esta: "este" })[a.toLowerCase()] + " subidón de " + d],
  [/\bsurge\b|\brush\b/i, /\b(oleada|ola|subida|ráfaga|avalancha|corriente) de (miedo|adrenalina|energía|emoción|euforia|poder|confianza)/gi, "subidón de $2"],
];
function polish(es, en) { for (const [w, a, b] of STYLE) if (w.test(en)) es = es.replace(a, b); return es; }

/* ---------- Gramática de los sonidos: quién o qué + qué hace ----------
   [fireworks popping] → "fuegos artificiales estallando". Se montan aquí, sin pasar por el traductor,
   porque un trozo sin verbo conjugado no es una frase y el traductor lo interpreta mal. */
// verbo inglés | infinitivo (los regulares en -ar basta con el infinitivo) | él | ellos | gerundio
const VERBS = new Map(), THINGS = new Map(), FOLK = new Map(), ADJ = new Map(), HOW = new Map();
`meow|maullar|maúlla|maúllan|maullando
purr|ronronear
yowl|maullar|maúlla|maúllan|maullando
hoot|ulular
coo|balbucear
babble|balbucear
beat|latir|late|laten|latiendo
flap|aletear
gallop|galopar
scratch|arañar
scrape|arrastrarse|se arrastra|se arrastran|arrastrándose
snap|partirse|se parte|se parten|partiéndose
smash|romperse|se rompe|se rompen|rompiéndose
fire|disparar
strike|dar la hora|da la hora|dan la hora|dando la hora
zip|cerrarse|se cierra|se cierran|cerrándose
walk|andar
dance|bailar
strum|rasguear
kiss|besarse|se besa|se besan|besándose
hiss|bufar
bark|ladrar
growl|gruñir|gruñe|gruñen|gruñendo
snarl|gruñir|gruñe|gruñen|gruñendo
whimper|gimotear
whine|gimotear
howl|aullar|aúlla|aúllan|aullando
chirp|piar|pía|pían|piando
tweet|piar|pía|pían|piando
squawk|graznar
caw|graznar
quack|graznar
crow|cantar
neigh|relinchar
whinny|relinchar
moo|mugir|muge|mugen|mugiendo
bleat|balar
oink|gruñir|gruñe|gruñen|gruñendo
squeal|chillar
croak|croar
buzz|zumbar
laugh|reírse|se ríe|se ríen|riéndose
chuckle|reírse un poco|se ríe un poco|se ríen un poco|riéndose un poco
giggle|soltar risitas|suelta risitas|sueltan risitas|soltando risitas
snicker|reírse por lo bajo|se ríe por lo bajo|se ríen por lo bajo|riéndose por lo bajo
cackle|reírse a carcajadas|se ríe a carcajadas|se ríen a carcajadas|riéndose a carcajadas
sigh|suspirar
scoff|resoplar con desprecio|resopla con desprecio|resoplan con desprecio|resoplando con desprecio
groan|quejarse|se queja|se quejan|quejándose
moan|gemir|gime|gimen|gimiendo
grunt|gruñir|gruñe|gruñen|gruñendo
gasp|soltar un grito ahogado|suelta un grito ahogado|sueltan un grito ahogado|soltando un grito ahogado
scream|gritar
shout|gritar
yell|gritar
shriek|chillar
holler|gritar
whisper|susurrar
murmur|murmurar
mumble|hablar entre dientes|habla entre dientes|hablan entre dientes|hablando entre dientes
mutter|hablar entre dientes|habla entre dientes|hablan entre dientes|hablando entre dientes
stammer|tartamudear
stutter|tartamudear
cough|toser|tose|tosen|tosiendo
sneeze|estornudar
snore|roncar
yawn|bostezar
exhale|soltar el aire|suelta el aire|sueltan el aire|soltando el aire
inhale|coger aire|coge aire|cogen aire|cogiendo aire
breathe|respirar
pant|jadear
wheeze|respirar con dificultad|respira con dificultad|respiran con dificultad|respirando con dificultad
choke|atragantarse|se atraganta|se atragantan|atragantándose
gag|tener arcadas|tiene arcadas|tienen arcadas|teniendo arcadas
retch|tener arcadas|tiene arcadas|tienen arcadas|teniendo arcadas
vomit|vomitar
burp|eructar
belch|eructar
hiccup|tener hipo|tiene hipo|tienen hipo|teniendo hipo
sniff|sorberse la nariz|se sorbe la nariz|se sorben la nariz|sorbiéndose la nariz
sniffle|sorberse la nariz|se sorbe la nariz|se sorben la nariz|sorbiéndose la nariz
snort|resoplar
gulp|tragar saliva|traga saliva|tragan saliva|tragando saliva
swallow|tragar
slurp|sorber|sorbe|sorben|sorbiendo
chew|masticar
sob|sollozar
cry|llorar
weep|llorar
wail|llorar a gritos|llora a gritos|lloran a gritos|llorando a gritos
sing|cantar
hum|tararear
whistle|silbar
clap|aplaudir|aplaude|aplauden|aplaudiendo
applaud|aplaudir|aplaude|aplauden|aplaudiendo
cheer|vitorear
boo|abuchear
chant|corear
talk|hablar
speak|hablar
chat|charlar
chatter|charlar
argue|discutir|discute|discuten|discutiendo
pray|rezar
exclaim|exclamar
knock|llamar a la puerta|llama a la puerta|llaman a la puerta|llamando a la puerta
type|teclear
typing|teclear
back up|dar marcha atrás|da marcha atrás|dan marcha atrás|dando marcha atrás
backing up|dar marcha atrás|da marcha atrás|dan marcha atrás|dando marcha atrás
splinter|astillarse|se astilla|se astillan|astillándose
clear throat|carraspear
clears throat|carraspear
clearing throat|carraspear
smack lips|chasquear los labios|chasquea los labios|chasquean los labios|chasqueando los labios
smacks lips|chasquear los labios|chasquea los labios|chasquean los labios|chasqueando los labios
click tongue|chasquear la lengua|chasquea la lengua|chasquean la lengua|chasqueando la lengua
clicks tongue|chasquear la lengua|chasquea la lengua|chasquean la lengua|chasqueando la lengua
stomp|dar pisotones|da pisotones|dan pisotones|dando pisotones
ring|sonar|suena|suenan|sonando
chime|sonar|suena|suenan|sonando
sound|sonar|suena|suenan|sonando
play|sonar|suena|suenan|sonando
toll|sonar|suena|suenan|sonando
ding|sonar|suena|suenan|sonando
jingle|tintinear
clink|tintinear
rattle|traquetear
tinkle|tintinear
beep|pitar
honk|pitar
blare|sonar a todo volumen|suena a todo volumen|suenan a todo volumen|sonando a todo volumen
vibrate|vibrar
tick|hacer tictac|hace tictac|hacen tictac|haciendo tictac
click|hacer clic|hace clic|hacen clic|haciendo clic
clack|repiquetear
clatter|repiquetear
clang|resonar|resuena|resuenan|resonando
bang|dar golpes|da golpes|dan golpes|dando golpes
thump|dar golpes|da golpes|dan golpes|dando golpes
thud|dar golpes|da golpes|dan golpes|dando golpes
pound|dar golpes|da golpes|dan golpes|dando golpes
creak|crujir|cruje|crujen|crujiendo
squeak|chirriar|chirría|chirrían|chirriando
screech|chirriar|chirría|chirrían|chirriando
crack|crujir|cruje|crujen|crujiendo
crackle|crepitar
crunch|crujir|cruje|crujen|crujiendo
rustle|susurrar
pop|estallar
explode|explotar
burst|reventar|revienta|revientan|reventando
boom|retumbar
rumble|retumbar
roar|rugir|ruge|rugen|rugiendo
sizzle|chisporrotear
bubble|burbujear
boil|hervir|hierve|hierven|hirviendo
drip|gotear
splash|salpicar
gurgle|borbotear
pour|caer|cae|caen|cayendo
fall|caer|cae|caen|cayendo
patter|repiquetear
blow|soplar
whoosh|zumbar
whir|zumbar
drone|zumbar
idle|estar al ralentí|está al ralentí|están al ralentí|al ralentí
rev|acelerar
start|arrancar
sputter|petardear
approach|acercarse|se acerca|se acercan|acercándose
depart|alejarse|se aleja|se alejan|alejándose
recede|alejarse|se aleja|se alejan|alejándose
pass|pasar
drive away|alejarse|se aleja|se alejan|alejándose
drives away|alejarse|se aleja|se alejan|alejándose
driving away|alejarse|se aleja|se alejan|alejándose
crash|estrellarse|se estrella|se estrellan|estrellándose
break|romperse|se rompe|se rompen|rompiéndose
shatter|hacerse añicos|se hace añicos|se hacen añicos|haciéndose añicos
rip|rasgarse|se rasga|se rasgan|rasgándose
tear|rasgarse|se rasga|se rasgan|rasgándose
open|abrirse|se abre|se abren|abriéndose
close|cerrarse|se cierra|se cierran|cerrándose
shut|cerrarse|se cierra|se cierran|cerrándose
slam|cerrarse de golpe|se cierra de golpe|se cierran de golpe|cerrándose de golpe
lock|cerrarse con llave|se cierra con llave|se cierran con llave|cerrándose con llave
flush|tirar de la cadena|tira de la cadena|tiran de la cadena|tirando de la cadena
run|correr|corre|corren|corriendo
echo|resonar|resuena|resuenan|resonando
continue|seguir|sigue|siguen|siguiendo
stop|parar
end|terminar
fade|apagarse|se apaga|se apagan|apagándose
swell|subir|sube|suben|subiendo`.split("\n").forEach(l => {
  const [en, inf, a, b, g] = l.split("|"), r = inf.replace(/ar$/, ""), v = { inf, s: a || r + "a", p: b || r + "an", g: g || r + "ando" };
  const w = en.split(" ")[0], add = (k, f) => VERBS.has(k) || VERBS.set(k, { ...v, f });
  if (en.includes(" ")) { add(en, /^\w+ing /.test(en) ? "g" : "s"); return; }
  const e = /e$/.test(w), y = /[^aeiou]y$/.test(w), d = /^(sob|hum|clap|chat|stop|pop|rip|run|drip|gag|rev|shut|slam|whir|snap|tap|flap|sit|strum|zip)$/.test(w) ? w + w.slice(-1) : w;
  add(w, "b"); add(y ? w.slice(0, -1) + "ies" : /(s|sh|ch|x|z|o)$/.test(w) ? w + "es" : w + "s", "s"); add((e ? w.slice(0, -1) : d) + "ing", "g");
});
// Con algunas cosas el mismo verbo se dice de otra manera.
const SPECIAL = {
  "popcorn pop": "saltando", "balloon pop": "explotando", "cork pop": "saltando", "bubble pop": "explotando", "joint crack": "crujiendo", "whip crack": "restallando", "thunder crack": "retumbando", "thunder clap": "retumbando", "lightning crack": "cayendo",
  "snake hiss": "siseando", "steam hiss": "saliendo", "air hiss": "saliendo", "tire hiss": "desinflándose", "brake hiss": "soltando aire", "bird sing": "cantando", "cricket chirp": "cantando", "insect chirp": "cantando", "cricket sing": "cantando", "seagull cry": "graznando", "monkey screech": "chillando", "owl hoot": "ululando", "monkey chatter": "chillando", "bat screech": "chillando", "tooth chatter": "castañeteando", "wind howl": "aullando", "wind whistle": "silbando", "kettle whistle": "silbando", "train whistle": "pitando", "referee whistle": "pitando", "whistle blow": "sonando", "horn blow": "sonando", "stomach growl": "rugiendo", "stomach rumble": "rugiendo", "stomach gurgle": "rugiendo", "engine hum": "zumbando", "refrigerator hum": "zumbando", "light hum": "zumbando", "machine hum": "zumbando", "light buzz": "zumbando", "phone buzz": "vibrando", "cell phone buzz": "vibrando", "cellphone buzz": "vibrando", "pager buzz": "vibrando", "buzzer buzz": "sonando", "alarm buzz": "sonando", "doorbell buzz": "sonando", "alarm ring": "sonando", "alarm beep": "sonando", "alarm wail": "sonando", "siren wail": "sonando", "siren whine": "sonando", "siren chirp": "sonando", "alarm chirp": "pitando", "heart beat": "latiendo", "heart pound": "latiendo con fuerza", "heart thump": "latiendo con fuerza", "footstep pound": "resonando", "music pound": "retumbando", "music thump": "retumbando", "drum pound": "retumbando", "drum bang": "sonando", "bell clang": "repicando", "water run": "corriendo", "shower run": "abierta", "faucet run": "abierto", "engine run": "en marcha", "toilet flush": "descargando", "camera click": "haciendo fotos", "shutter click": "disparándose", "gun click": "amartillándose", "gun cock": "amartillándose", "crowd roar": "rugiendo", "leaf rustle": "susurrando", "paper rustle": "crujiendo", "bag rustle": "crujiendo", "clothes rustle": "rozándose", "key jingle": "tintineando", "bone crack": "crujiendo", "knuckle crack": "crujiendo", "fire crack": "crepitando", "static hiss": "sonando", "static crack": "crepitando", "gavel bang": "dando golpes", "tire screech": "chirriando", "tire squeal": "chirriando", "brake squeal": "chirriando", "microphone squeal": "pitando", "door buzz": "zumbando", "rain pour": "cayendo con fuerza", "firework boom": "estallando", "firework explode": "estallando", "firework crack": "estallando", "firework whistle": "silbando", "gun fire": "disparando", "zipper zip": "cerrándose", "printer whir": "imprimiendo", "copier whir": "copiando", "dish clatter": "chocando", "dish clink": "chocando", "glass clink": "chocando", "bottle clink": "chocando", "fly buzz": "zumbando", "fan whir": "girando", "helicopter whir": "volando", "plane drone": "volando", "bird flap": "aleteando", "wing flap": "batiendo", "baby coo": "balbuceando", "baby babble": "balbuceando", "clock strike": "dando la hora",
};
`phone|teléfono|m
telephone|teléfono|m
cell phone|móvil|m
cellphone|móvil|m
pager|busca|m
doorbell|timbre|m
bell|campana|f
buzzer|timbre|m
alarm|alarma|f
alarm clock|despertador|m
fire alarm|alarma de incendios|f
smoke alarm|detector de humo|m
smoke detector|detector de humo|m
car alarm|alarma de coche|f
siren|sirena|f
police siren|sirena de policía|f
horn|claxon|m
car horn|claxon|m
air horn|bocina|f
truck horn|bocina de camión|f
train horn|bocina de tren|f
door|puerta|f
car door|puerta de coche|f
front door|puerta de entrada|f
gate|verja|f
window|ventana|f
drawer|cajón|m
elevator|ascensor|m
lock|cerradura|f
key|llave|f
zipper|cremallera|f
hinge|bisagra|f
floorboard|tabla del suelo|f
floor|suelo|m
bed|cama|f
chair|silla|f
spring|muelle|m
clock|reloj|m
timer|temporizador|m
engine|motor|m
motor|motor|m
car|coche|m
vehicle|vehículo|m
truck|camión|m
bus|autobús|m
train|tren|m
motorcycle|moto|f
plane|avión|m
airplane|avión|m
jet|avión|m
helicopter|helicóptero|m
boat|barco|m
forklift|carretilla elevadora|f
tire|neumático|m
brake|freno|m
turn signal|intermitente|m
traffic|tráfico|m
printer|impresora|f
copier|fotocopiadora|f
fax|fax|m
fax machine|fax|m
computer|ordenador|m
keyboard|teclado|m
keyboard key|tecla|f
machine|máquina|f
machinery|maquinaria|f
vending machine|máquina expendedora|f
shredder|trituradora de papel|f
paper shredder|trituradora de papel|f
paper|papel|m
stapler|grapadora|f
fan|ventilador|m
air conditioner|aire acondicionado|m
vacuum|aspiradora|f
vacuum cleaner|aspiradora|f
blender|batidora|f
microwave|microondas|m
kettle|tetera|f
coffee maker|cafetera|f
refrigerator|frigorífico|m
washing machine|lavadora|f
dryer|secadora|f
hair dryer|secador de pelo|m
drill|taladro|m
saw|sierra|f
chainsaw|motosierra|f
hammer|martillo|m
lawn mower|cortacésped|m
lawnmower|cortacésped|m
leaf blower|soplador de hojas|m
gavel|mazo|m
light|luz|f
lights|luces|fp
camera|cámara|f
shutter|obturador|m
camera shutter|obturador de la cámara|m
vase|jarrón|m
cup|taza|f
mug|taza|f
book|libro|m
basket|canasta|f
scooter|patinete|m
bike|bicicleta|f
wheel|rueda|f
cart|carrito|m
ladder|escalera|f
shelf|estantería|f
cabinet|armario|m
phone line|línea|f
intercom|interfono|m
speaker|altavoz|m
tv|televisión|f
television|televisión|f
radio|radio|f
static|ruido de interferencias|m
feedback|acople del micrófono|m
microphone|micrófono|m
music|música|f
song|canción|f
guitar|guitarra|f
piano|piano|m
drum|tambor|m
drums|batería|f
violin|violín|m
trumpet|trompeta|f
harmonica|armónica|f
bagpipes|gaitas|fp
organ|órgano|m
whistle|silbato|m
train whistle|silbato de tren|m
band|banda|f
choir|coro|m
fireworks|fuegos artificiales|mp
firework|fuego artificial|m
firecrackers|petardos|mp
firecracker|petardo|m
popcorn|palomitas|fp
balloon|globo|m
cork|corcho|m
bubble|burbuja|f
bubble wrap|plástico de burbujas|m
bottle|botella|f
can|lata|f
glass|cristal|m
glasses|copas|fp
dish|plato|m
dishes|platos|mp
plate|plato|m
silverware|cubiertos|mp
cutlery|cubiertos|mp
utensil|utensilio|m
pan|sartén|f
food|comida|f
bacon|beicon|m
oil|aceite|m
fire|fuego|m
flame|llama|f
wood|madera|f
gun|pistola|f
gunshot|disparo|m
gunshots|disparos|mp
gunfire|disparos|mp
bomb|bomba|f
explosion|explosión|f
whip|látigo|m
water|agua|f
shower|ducha|f
faucet|grifo|m
toilet|cisterna|f
liquid|líquido|m
coffee|café|m
rain|lluvia|f
thunder|truenos|mp
lightning|rayo|m
wind|viento|m
wave|ola|f
waves|olas|fp
ocean|mar|m
leaf|hoja|f
leaves|hojas|fp
branch|rama|f
tree|árbol|m
ice|hielo|m
snow|nieve|f
gravel|gravilla|f
steam|vapor|m
air|aire|m
bag|bolsa|f
plastic|plástico|m
coin|moneda|f
coins|monedas|fp
chain|cadena|f
metal|metal|m
box|caja|f
clothes|ropa|f
clothing|ropa|f
fabric|tela|f
bone|hueso|m
knuckles|nudillos|mp
joint|articulación|f
heart|corazón|m
stomach|barriga|f
teeth|dientes|mp
footstep|paso|m
footsteps|pasos|mp
bird|pájaro|m
cricket|grillo|m
insect|insecto|m
bee|abeja|f
fly|mosca|f
mosquito|mosquito|m
frog|rana|f
snake|serpiente|f
crow|cuervo|m
rooster|gallo|m
chicken|gallina|f
duck|pato|m
goose|ganso|m
owl|búho|m
seagull|gaviota|f
horse|caballo|m
cow|vaca|f
pig|cerdo|m
sheep|oveja|f
goat|cabra|f
monkey|mono|m
raccoon|mapache|m
bat|murciélago|m
wolf|lobo|m
lion|león|m
bear|oso|m
mouse|ratón|m
rat|rata|f
squirrel|ardilla|f
turkey|pavo|m
hoof|casco|m
hooves|cascos|mp
wing|ala|f
wings|alas|fp
crowd noise|ruido de gente|m
voices|voces|fp
voice|voz|f
monitor|monitor|m
heart monitor|monitor cardíaco|m
slot machine|tragaperras|f
bowling pins|bolos|mp
ball|pelota|f
basketball|balón|m`.split("\n").forEach(l => {
  const [en, es, g] = l.split("|"), t = { en, es, f: g[0] === "f", p: g[1] === "p" }; THINGS.set(en, t);
  if (t.p || /s$|ic$|ery$|er$/.test(en) && /^(fireworks|music|traffic)$/.test(en)) return;
  const [h, ...r] = es.split(" "), pl = /[aeiouéá]$/.test(h) ? h + "s" : /z$/.test(h) ? h.slice(0, -1) + "ces" : /s$|x$/.test(h) && !/ús$/.test(h) ? h : h.replace(/ó(?=[ns]$)/, "o").replace(/é(?=[ns]$)/, "e").replace(/á(?=[ns]$)/, "a").replace(/í(?=n$)/, "i").replace(/ú(?=s$)/, "u") + "es";
  const adj = r.length === 1 && /[oa]r[ae]?$|o$/.test(r[0]) ? [r[0] + "s"] : r, ep = /(s|x|sh|ch)$/.test(en) ? en + "es" : /[^aeiou]y$/.test(en) ? en.slice(0, -1) + "ies" : en + "s";
  if (!THINGS.has(ep)) THINGS.set(ep, { en, es: [h === "árbol" ? "árboles" : pl, ...adj].join(" "), f: t.f, p: true });
});
// quién | cómo se dice | s o p
`man|un hombre
woman|una mujer
employee|un empleado
boy|un niño
girl|una niña
child|un niño
kid|un niño
baby|un bebé
guy|un hombre
person|alguien
someone|alguien
driver|el conductor
announcer|el locutor
reporter|el periodista
teacher|el profesor
nurse|la enfermera
doctor|el médico
waiter|el camarero
waitress|la camarera
officer|el agente
host|el presentador
customer|el cliente
crowd|el público
audience|el público
class|la clase
choir|el coro
group|el grupo
narrator|el narrador
singer|el cantante
priest|el cura
interviewer|el entrevistador
men|unos hombres|p
women|unas mujeres|p
boys|unos niños|p
girls|unas niñas|p
children|unos niños|p
kids|unos niños|p
babies|unos bebés|p
people|la gente
students|los alumnos|p
guests|los invitados|p
employees|los empleados|p
workers|los trabajadores|p
customers|los clientes|p
fans|los aficionados|p
both|los dos|p
all|todos|p
everyone|todos|p
everybody|todos|p
others|los demás|p
they|ellos|p
cat|un gato
kitten|un gatito
dog|un perro
puppy|un cachorro
cats|unos gatos|p
dogs|unos perros|p`.split("\n").forEach(l => { const [en, es, n] = l.split("|"); FOLK.set(en, { es, p: n === "p" }); });
// Adjetivos que van detrás del nombre; con * no cambian de género.
`loud|fuerte* distant|lejano faint|débil* soft|suave* low|bajo heavy|fuerte* old|viejo electronic|electrónico metal|metálico* metallic|metálico small|pequeño big|grande* large|grande* upbeat|animado cheerful|alegre* happy|alegre* sad|triste* somber|triste* melancholy|melancólico gentle|suave* mellow|tranquilo calm|tranquilo quiet|tranquilo relaxing|relajante* slow|lento fast|rápido dramatic|dramático tense|tenso suspenseful|de*suspense ominous|inquietante* eerie|inquietante* scary|de*miedo spooky|de*miedo mysterious|misterioso romantic|romántico classical|clásico festive|festivo funky|funky* lively|animado energetic|enérgico triumphant|triunfal* patriotic|patriótico orchestral|orquestal* instrumental|instrumental* tropical|tropical* hawaiian|hawaiano irish|irlandés latin|latina* mexican|mexicano indian|india* asian|asiático jazz|de*jazz jazzy|de*jazz rock|rock* pop|pop* disco|disco* dance|de*baile hip-hop|hip-hop* rap|rap* country|country* reggae|reggae* techno|techno* christmas|navideño holiday|navideño wedding|de*boda guitar|de*guitarra piano|de*piano organ|de*órgano circus|de*circo elevator|de*ascensor hold|de*espera carnival|de*feria folk|folk* blues|blues* salsa|salsa* electronic|electrónico playful|juguetón whimsical|juguetón cheesy|cursi* dreamy|de*ensueño smooth|suave* light|ligero intense|intenso rhythmic|rítmico muffled|apagado inaudible|inaudible* indistinct|*`.split(" ").forEach(x => { const [k, v] = x.split("|"); if (v !== "*") ADJ.set(k, v); });
ADJ.set("metal", "metálico");
function adj(a, t) {
  if (/^de\*/.test(a)) return a.replace("*", " ");
  if (/\*$/.test(a)) { a = a.slice(0, -1); return !t.p || /^(pop|rock|disco|rap|country|techno|folk|blues|salsa|funky|hip-hop|reggae)$/.test(a) ? a : /[aeiou]$/.test(a) ? a + "s" : a.replace("débil", "débile") + (/débil/.test(a) ? "s" : "es"); }
  if (/ón$/.test(a)) return t.f ? a.replace("ón", "ona") : a; if (/és$/.test(a)) return t.f ? a.replace("és", "esa") : a;
  return (t.f ? a.replace(/o$/, "a") : a) + (t.p ? "s" : "");
}
Object.entries({ loudly: "muy fuerte", softly: "suavemente", quietly: "en voz baja", heavily: "con fuerza", deeply: "hondo", nervously: "con nerviosismo", awkwardly: "con incomodidad", hysterically: "sin parar", sarcastically: "con sarcasmo", mockingly: "con burla", rapidly: "rápido", quickly: "rápido", slowly: "despacio", continuously: "sin parar", repeatedly: "varias veces", faintly: "débilmente", gently: "suavemente", wildly: "como locos", excitedly: "con entusiasmo", happily: "con alegría", angrily: "con enfado", sadly: "con tristeza", indistinctly: "sin que se entienda", inaudibly: "sin que se oiga", nearby: "cerca", outside: "fuera", inside: "dentro", again: "otra vez", together: "a la vez", offscreen: "fuera de plano",
  "in distance": "a lo lejos", "in the distance": "a lo lejos", "far away": "a lo lejos", "in background": "de fondo", "in the background": "de fondo", "over phone": "por teléfono", "over the phone": "por teléfono", "on phone": "por teléfono", "on the phone": "por teléfono", "over radio": "por la radio", "on radio": "en la radio", "on the radio": "en la radio", "on tv": "en la tele", "on television": "en la tele", "over tv": "en la tele", "over speakers": "por los altavoces", "over speaker": "por el altavoz", "on speakers": "por los altavoces", "over intercom": "por megafonía", "over the intercom": "por megafonía", "over pa": "por megafonía", "in unison": "a la vez", "in spanish": "en español", "in french": "en francés", "in german": "en alemán", "in japanese": "en japonés", "in chinese": "en chino", "in italian": "en italiano", "in hindi": "en hindi", "in russian": "en ruso", "in korean": "en coreano", "in portuguese": "en portugués", "in arabic": "en árabe", "in hebrew": "en hebreo", "in dutch": "en holandés", "in swedish": "en sueco", "in latin": "en latín", "in foreign language": "en otro idioma", "on door": "", "at door": "", "to self": "para sí", "to himself": "para sí", "to herself": "para sí", "off-key": "desafinando", "with mouth full": "con la boca llena", "on computer": "en el ordenador", "on laptop": "en el portátil", "in other room": "en la otra habitación", "through headphones": "por los auriculares", "over headphones": "por los auriculares", "overhead": "por encima", "upstairs": "arriba", "downstairs": "abajo", "in pain": "de dolor", "in relief": "de alivio", "with relief": "de alivio", "in frustration": "de frustración" }).forEach(([k, v]) => HOW.set(k, v));
const LONGHOW = [...HOW.keys()].sort((a, b) => b.length - a.length);
const cap = s => s && s[0].toUpperCase() + s.slice(1);
// Nombres de persona que también podrían estar en el vocabulario.
const CAST = new Set("michael jim pam dwight angela kevin oscar stanley phyllis meredith creed ryan kelly toby darryl andy erin gabe holly jan karen david robert nellie clark pete roy todd charles deangelo jo packer mose nate val hank bob vance scott halpert beesly schrute howard bernard cathy hunter carol donna katy brenda isabel hannah josh martin tony ed truck billy ben pat ann anne john mary mike dave steve tom bill joe sam dan matt mark paul peter george frank jack harry nick alex chris amy lisa sarah emma kate rachel ross monica joey chandler phoebe sheldon leonard penny ted lily marshall barney robin".split(" ").filter(x => x !== "truck"));
const person = (x, orig) => /^[a-z.'-]{2,}$/.test(x) && (CAST.has(x) || NAMES.has(x) || (!ADJ.has(x) && !THINGS.has(x) && !VERBS.has(x) && (!VOC.has(x) || (orig && new RegExp("[a-z,] " + cap(x) + "\\b").test(orig)))));
const base = v => { for (const c of [v, v.replace(/s$/, ""), v.replace(/es$/, ""), v.replace(/ies$/, "y"), v.replace(/ing$/, ""), v.replace(/ing$/, "e"), v.replace(/(.)\1ing$/, "$1")]) if (VERBS.get(c)?.f === "b") return c; return v; };
// Una sola acción. Devuelve "" si hay algo que no conoce: entonces decide el traductor con la frase completa.
function cueOne(t, orig) {
  t = t.replace(/^(the|a|an|his|her|their) /, "").replace(/ (his|her|their|the) (?=throat|lips|tongue)/, " ").replace(/ (is|are) (?=\w+ing\b)/, " "); let how = [], m;
  t = t.replace(/^(.+?) (on tv|on the tv|on television|on phone|on the phone|on radio|on the radio|over phone|over radio|over intercom|over speaker|in distance|in the distance|in background|in the background) (\w+(?:s|ing)\b.*)$/, "$1 $3 $2").replace(/\b(speaking|speaks|talking|talks|singing|sings|shouting|yelling|whispering) (spanish|french|german|italian|japanese|chinese|hindi|russian|korean|portuguese|arabic|hebrew|dutch|swedish|latin)\b/, "$1 in $2").replace(/ (and|then) /g, " $1 ");
  for (let go = true; go;) { go = false; for (const h of LONGHOW) if (t.endsWith(" " + h) || t === h) { if (t === h) return HOW.get(h); how.unshift(HOW.get(h)); t = t.slice(0, -h.length - 1); go = true; break; } }
  how = how.filter(Boolean).join(" "); const end = s => (s + " " + how).trim();
  if ((m = t.match(/^(?:(.+) )?(music|song)(?: (play|plays|playing|continues|continuing|stops|stopping|ends|fades|fading|fades out|swells|resumes|starts|begins|blaring|blares))?$/))) {
    const T = THINGS.get(m[2]), w = m[1] ? m[1].split(/,? (?:and )?|, ?/).filter(Boolean) : []; if (w.some(x => !ADJ.has(x))) return "";
    const name = [T.es, w.length > 1 && !/^de/.test(ADJ.get(w[0])) && !/^(de\*|\w+\*$)/.test(ADJ.get(w[w.length - 1])) ? w.map(x => adj(ADJ.get(x), T)).join(" y ") : w.map(x => adj(ADJ.get(x), T)).reverse().join(" ")].join(" ").trim().replace(/\b(\S+)( y)? \1$/, "$1"), v = m[3] || "play", art = "la ";
    if (/^play/.test(v)) return end("suena " + (m[2] === "song" ? "una " : "") + name); if (/^blar/.test(v)) return end("suena " + name + " a todo volumen");
    return end((/^cont/.test(v) ? "sigue " : /^(stop|end)/.test(v) ? "para " : /^fad/.test(v) ? "se apaga " : /^swell/.test(v) ? "sube " : /^resum/.test(v) ? "vuelve " : "empieza ") + art + name);
  }
  const W = t.split(" ");
  // solo el verbo: lo hace quien está en pantalla
  if (VERBS.has(t)) { const v = VERBS.get(t); return end(v.s); }
  for (let n = 1; n <= 2 && n < W.length; n++) {
    const vt = W.slice(-n).join(" "), v = VERBS.get(vt); if (!v || v.f === "b" && n === 1 && !/s$|^(men|women|children|people|both|all|everyone|they|kids)$/.test(W[W.length - 2])) continue;
    let who = W.slice(0, -n).join(" "), pre = null;
    // "continues ringing", "stops barking"
    if ((m = who.match(/^(.+) (continues?|stops?|starts?|begins?|resumes?)$/)) && v.f === "g") { who = m[1]; pre = m[2].replace(/s$/, ""); }
    const say = (subj, p) => !pre ? subj + " " + (p ? v.p : v.s) : subj + " " + (/cont/.test(pre) ? (p ? "siguen " : "sigue ") + v.g : /stop/.test(pre) ? (p ? "dejan de " : "deja de ") + v.inf : (p ? "empiezan a " : "empieza a ") + v.inf);
    const f = FOLK.get(who); if (f) return end(say(f.es, f.p));
    // "both men laughing", "man 1", "male voice speaking"
    if ((m = who.match(/^(man|woman|boy|girl|kid|child|guy|officer|reporter|employee) (#?\d)$/))) return end((say(FOLK.get(m[1]).es + " (" + m[2].replace("#", "") + ")", false)));
    if ((m = who.match(/^(?:(young|old|elderly|other) )?(man|woman|boy|girl)$/))) return end((say(m[1] === "other" ? (/^wo|girl/.test(m[2]) ? "la otra" : "el otro") : FOLK.get(m[2]).es + " " + (m[1] === "young" ? "joven" : "mayor"), false)));
    // cosa, con o sin adjetivos delante
    for (let k = 0; k < W.length - n && !pre + 1; k++) {
      const nm = who.split(" ").slice(k).join(" "), T = THINGS.get(nm), a = who.split(" ").slice(0, k); if (!T || a.some(x => !ADJ.has(x))) continue;
      const adjs = a.map(x => adj(ADJ.get(x), T)).join(" "), name = (T.es + " " + adjs).trim(), sp = SPECIAL[T.en.replace(/^(fireworks|leaves|dishes|glasses|teeth|bones|knuckles|footsteps|lights|clothing|drums|wings)$/, x => ({ fireworks: "firework", leaves: "leaf", dishes: "dish", glasses: "glass", teeth: "tooth", knuckles: "knuckle", footsteps: "footstep", lights: "light", clothing: "clothes", drums: "drum", wings: "wing" })[x] || x) + " " + base(vt)];
      const art = T.p ? (T.f ? "las " : "los ") : T.f && !/^a(gua|la)\b/.test(name) ? "la " : "el ", V = sp ? { ...v, g: sp } : v;
      if (pre) return end(art + name + " " + (/cont/.test(pre) ? (T.p ? "siguen " : "sigue ") + V.g : /stop/.test(pre) ? (T.p ? "dejan de " : "deja de ") + v.inf : (T.p ? "empiezan a " : "empieza a ") + v.inf));
      if (/^(continue|stop|end|fade)/.test(base(vt))) return end((T.p ? v.p : v.s) + " " + art + name);
      return end(name + " " + V.g);
    }
    // Nombre propio: "MICHAEL SCOTT LAUGHS". Solo si es algo que no conocemos como palabra corriente.
    const ws = who.split(" ");
    const isName = ws.length <= 2 && !/^(both|all|other|male|female|young|old|various|several|two|three|some|more|many|voice|and)$/.test(ws[0]) && ws.every(x => person(x, orig));
    if (isName) return end(say(ws.map(cap).join(" "), false));
    if ((m = who.match(/^([a-z'-]+) and ([a-z'-]+)$/)) && [m[1], m[2]].every(x => FOLK.has(x) || person(x, orig))) { const q = x => FOLK.get(x)?.es || cap(x); return end((say(q(m[1]) + (/^h?i/i.test(q(m[2])) ? " e " : " y ") + q(m[2]), true))); }
    return "";
  }
  return "";
}
function cueGrammar(t, orig) {
  const one = x => CUE.find(([r]) => r.test(x))?.[1] || cueOne(x, orig), whole = one(t); if (whole) return whole;
  // Varias acciones: "sighs, clears throat", "laughs and claps". Quien lo hace vale para todas.
  const parts = t.split(/\s*(?:,|;|\bthen\b|\band\b)\s*/).filter(Boolean); if (parts.length < 2 || parts.length > 4) return "";
  let subj = ""; const out = [];
  for (const [i, x] of parts.entries()) {
    let r = "";
    if (i && subj && VERBS.has(x.split(" ")[0])) { r = one(subj + " " + x); const a = one(subj + " " + x.split(" ")[0] + "s") ; if (r && FOLK.has(subj)) r = r.replace(new RegExp("^" + FOLK.get(subj).es + " ", "i"), ""); else if (r && THINGS.has(subj)) r = r.replace(THINGS.get(subj).es + " ", ""); else if (r) r = r.replace(new RegExp("^" + subj + " ", "i"), ""); }
    if (!r) r = one(x); if (!r) return "";
    if (!i) { const w = x.split(" "); const k = w.findIndex((q, j) => j && VERBS.has(w.slice(j).join(" ")) || j && VERBS.has(q)); subj = k > 0 ? w.slice(0, k).join(" ") : ""; }
    out.push(i ? r[0].toLowerCase() + r.slice(1) : r);
  }
  return out.length === 2 ? out.join(/^h?i/.test(out[1]) ? " e " : " y ") : out.slice(0, -1).join(", ") + " y " + out[out.length - 1];
}
// Lo que no conoce la gramática va al traductor como frase con verbo, no como palabras sueltas.
async function trCue(src) {
  const m = src.match(/^(?:the )?((?:[a-z'-]+ ){1,3}?)([a-z]+ing)( .+)?$/);
  if (m && !/ing $/.test(m[1]) && !/^(ceiling|king|ring|thing|something|nothing|everything|evening|morning|building|string|wedding|spring|wing|being)$/.test(m[2]) && !m[1].trim().split(" ").some(x => VERBS.has(x) || NAMES.has(x) || CAST.has(x))) {
    const n = m[1].trim(), pl = /[^s]s$|^(people|men|women|children)$/.test(n.split(" ").pop());
    const es = (await trNames(`The ${n} ${pl ? "are" : "is"} ${m[2]}${m[3] || ""}.`, true)).replace(/[.\s]+$/, ""), k = es.match(/^(?:el|la|los|las|un|una|unos|unas) (.+?) (?:está|están|se está|se están) (\S*?ndo\S*)(.*)$/i);
    if (k) return k[1] + " " + k[2] + k[3];
    if (es) return es[0].toLowerCase() + es.slice(1);
  }
  return trNames(src, true);
}
function cueKnown(s) {
  if (/^[♪\s]+$/.test(s)) return "suena música";
  if (/♪/.test(s)) return "";   // letra de canción
  const orig = /[a-z]/.test(s) ? s : ""; return cueGrammar(cueText(s).replace(/[’‘]/g, "'"), orig);
}
// Línea entera en mayúsculas con varias palabras: acotación o cartel. "NO!" suelto no cuenta.
const allCaps = s => !/[a-z]/.test(s) && (s.match(/[A-Z]{2,}/g) || []).length >= 2;

// Traducir esto no ayuda a nadie.
const TRIVIAL = new Set("ok okay hi hello hey bye goodbye yes yeah yep yup nope nah no oh ah uh um hmm huh wow whoa ooh aw ugh gosh please thanks thank sir miss mister mrs hotel taxi radio video email internet pizza restaurant normal idea animal final total".split(" "));
const PARTICLE = /^(up|down|off|out|over|away|back|on|in|around|along|through|apart|together|ahead|aside|by|forward)$/;

// Contracciones: gramática básica, no vocabulario.
const SHORT = /^(i|you|he|she|it|we|they|this|that|there|here|what|who|how|where|when|why|let|do|does|did|is|are|was|were|have|has|had|wo|ca|could|should|would|must|might|need|ain|does|don|doesn|didn|isn|aren|wasn|weren|haven|hasn|hadn|won|can|couldn|shouldn|wouldn|mustn|mightn|needn)(n't|'(s|re|ve|ll|d|m|t))('ve)?$/;
// Parte un trozo de diálogo en expresiones del diccionario o palabras sueltas.
function parse(text, solo) {
  const toks = text.split(/\s+/).filter(Boolean), out = [];
  for (let i = 0; i < toks.length;) {
    const w = norm(toks[i]); let hit = null;
    for (const b of new Set(w ? bases(w) : [])) {
      for (const e of DICT.get(b) || []) {
        // Las siglas (SAT, IRS) solo cuentan en mayúsculas; "sat" es el pasado de "sit".
        if (/^(sat|ged|gpa|dea|irs|dmv)$/.test(e.en) && !/[A-Z]{3}/.test(toks[i])) continue;
        // "what kind of music" es "qué clase de", no "un poco".
        if (e.en === "kind of" && /^(what|this|that|some|any|the|a|which|every|other|same|these|those|all|right|my|of)$/.test(norm(toks[i - 1] || ""))) continue;
        // Las formas irregulares de nivel fácil solo valen si coinciden tal cual.
        if (e.p.length === 1 && b !== w && e.lvl === 1) continue;
        if (e.p.every((q, j) => { const t = norm(toks[i + j] || ""); return t && (q === "_" || bases(t).includes(q)) && (j === e.p.length - 1 || !/[.?!,]$/.test(toks[i + j])); })
          && (!hit || e.p.length > hit.p.length)) hit = e;
      }
    }
    // Verbo con partícula: "settle down" es una sola cosa, no "settle" y "down".
    let phr = "";
    if (!solo && (!hit || hit.p.length === 1) && i + 1 < toks.length && !/[.?!,;:]$/.test(toks[i]) && PARTICLE.test(norm(toks[i + 1]))) phr = bases(w).map(b => b + " " + norm(toks[i + 1])).find(k => VOC.has(k)) || "";
    let len = 2;   // también separado: "back me up"
    if (!solo && !phr && (!hit || hit.p.length === 1) && i + 2 < toks.length && /^(me|you|him|her|it|us|them|this|that)$/.test(norm(toks[i + 1])) && PARTICLE.test(norm(toks[i + 2])) && !/[.?!,;:]$/.test(toks[i] + toks[i + 1])) {
      phr = bases(w).map(b => b + " " + norm(toks[i + 2])).find(k => VOC.has(k)) || ""; len = 3;
    }
    if (phr) hit = null;
    const n = hit ? hit.p.length : phr ? len : 1, raw = toks.slice(i, i + n).join(" ");
    const c = { raw, k: hit ? hit.en : phr || w, w, phr, e: hit, note: hit?.note, score: 0, voc: [] };
    if (/^[A-Z][A-Z .'-]+:$/.test(toks[i])) { out.push(c); i++; c.raw = toks[i - 1]; c.e = null; c.label = true; continue; }   // MICHAEL:
    const keys = phr ? [phr] : hit && n > 1 ? [hit.en] : [...new Set(w ? bases(w) : [])];
    for (const k of keys) if (VOC.has(k)) c.voc.push(...VOC.get(k).split(","));
    if (/^(would|should|could|must|have|had|i've) (have|been)$/.test(c.k)) { c.voc = []; c.aux = true; }   // auxiliares: solos no dicen nada
    else if (hit && !/\(/.test(hit.es)) for (const x of hit.es.toLowerCase().split(/[,;] */)) for (const l of n > 1 && x.includes(" ") ? [x.replace(/ /g, "_")] : FORM.get(x) || []) c.voc.push(l);
    if (c.aux) c.score = 0; else if (hit) c.score = hit.lvl >= S.lvl && !(n === 1 && SHORT.test(w)) ? hit.lvl * 1e5 + n : 0;
    else if (phr) c.score = S.lvl < 3 ? 8e4 : 0;
    else if (w.length > 2 && /^[a-z-]+$/.test(w) && !TRIVIAL.has(w) && !SHORT.test(norm(toks[i])) && !(NAMES.has(w.replace(/'s$/, "")) && /^[^a-z]*[A-Z]/.test(toks[i]))) {
      const r = Math.min(...bases(w).map(b => rank.get(b) ?? 1e6)), name = /^[^a-z]*[A-Z]/.test(toks[i]) && (i > 0 || r > 5000 || !bases(w).some(b => VOC.has(b)) || CAST.has(w));
      // Las mayúsculas suelen ser nombres propios: no se traducen solas.
      if (r > RARE[S.lvl] && !name) c.score = Math.min(r, 9e4);
    }
    out.push(c); i += n;
  }
  return out;
}

/* ---------- Traducción con contexto ---------- */
// Nunca se traduce una palabra suelta. Se traduce la frase entera y, debajo de cada palabra, se pone
// solo lo que de verdad aparece en esa frase ("ring" → "suena"). Si no se puede confirmar, no se pone nada.
const lemmas = w => {
  let l = FORM.get(w); if (l) return l;
  const m = w.match(/^(.{2,}?)(?:me|te|se|nos|os)?(?:lo|la|los|las|le|les|me|te|se|nos|os)$/);
  if (m) { const s = m[1].normalize("NFD").replace(/([aeiou])\u0301/g, "$1").normalize("NFC"); l = FORM.get(m[1]) || FORM.get(s); }
  return l || [];
};
const bare = w => w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// Parecido de escritura (0 a 1): trozo común más largo respetando el orden. "eczema"/"eccema".
function alike(a, b) {
  a = bare(a); b = bare(b); let p = new Array(b.length + 1).fill(0);
  for (const x of a) { const q = [0]; for (let j = 0; j < b.length; j++) q.push(x === b[j] ? p[j] + 1 : Math.max(p[j + 1], q[j])); p = q; }
  return p[b.length] / Math.max(a.length, b.length);
}
// "live in", "travel by": si no se confirma como verbo compuesto, se mira cada palabra por separado.
function relax(a, u, es) {
  if (!u.parts.some(c => c.phr && !c.es)) return; const out = [];
  for (const c of u.parts) {
    if (!c.phr || c.es) { out.push(c); continue; }
    const l = a.lines.find(l => l.includes(c)), n = parse(c.raw, true); if (l) l.splice(l.indexOf(c), 1, ...n); out.push(...n);
  }
  u.parts = out; align(u.parts, es);
}
const LIGHT = new Set("hacer ser ir tener estar haber dar querer poder poner decir llevar pasar".split(" "));
const W = { rank: .5, pos: 6 };   // pesos ajustados con 3.600 frases traducidas por personas (tools/medir)
function align(parts, es) {
  const T = (es.match(/[\p{L}\p{N}]+/gu) || []).map((r, i, all) => {
    let l = lemmas(r.toLowerCase());   // "fue" es de "ser" o de "ir" según lo que tenga alrededor
    if (/^(fui|fuiste|fue|fuimos|fuisteis|fueron|fuera|fueran)$/i.test(r)) { const go = /^(a|al|hacia|para|de|del|por|con|hasta|corriendo|directo)$/i.test(all[i + 1] || "") && !/^(de|del|por|para|con)$/i.test(all[i + 1]) || /^(se|me|te|nos)$/i.test(all[i - 1] || "") || i === all.length - 1; l = go ? ["ir"] : ["ser"]; }
    return { r, l };
  }), C = [], n = parts.length;
  parts.forEach((c, i) => {
    c.es = ""; if (c.label) return;
    c.voc.forEach((v, k) => {
      const p = v.split("_");
      for (let j = 0; j + p.length <= T.length; j++) {
        if (!p.every((x, q) => T[j + q].l.includes(x) || T[j + q].r.toLowerCase() === x)) continue;
        const far = Math.abs((i + .5) / n - (j + .5) / T.length);
        if (far > .6 && n > 5 && k > 2) continue;
        if (k > 0 && far > .25 && LIGHT.has(v) && n > 3) continue;   // "tener", "hacer"… valen para todo: solo si están en su sitio
        C.push({ c, j, m: p.length, cost: Math.min(k, 8) * W.rank + far * W.pos - (p.length - 1) * 2 });
      }
    });
  });
  // Palabras largas que se escriben casi igual, aunque no estén en el vocabulario.
  parts.forEach((c, i) => {
    if (c.label || c.phr || !(c.w.length >= 6)) return;
    T.forEach((t, j) => { if (t.r.length >= 5 && alike(c.w, t.r) >= .72) C.push({ c, j, m: 1, cost: 3 + Math.abs((i + .5) / n - (j + .5) / T.length) * 6 }); });
  });
  const used = new Set(); C.sort((a, b) => a.cost - b.cost);
  // Primero la pareja más segura; cada palabra se usa una sola vez.
  const got = new Map(), ids = x => Array.from({ length: x.m }, (_, q) => x.j + q), free = x => !ids(x).some(q => used.has(q));
  const take = x => { ids(x).forEach(q => used.add(q)); got.set(x.c, x); }, drop = x => { ids(x).forEach(q => used.delete(q)); got.delete(x.c); };
  for (const x of C) if (!got.has(x.c) && free(x)) take(x);
  // Si a una palabra se la ha quitado otra que tenía más opciones, se recolocan: "dry towel" → "toalla seca".
  for (const x of C) if (!got.has(x.c)) {
    const y = [...got.values()].filter(y => ids(y).some(q => ids(x).includes(q))); if (y.length !== 1) continue;
    drop(y[0]); const z = free(x) && C.find(z => z.c === y[0].c && z.cost < y[0].cost + 4 && free(z) && !ids(z).some(q => ids(x).includes(q)));
    if (z) { take(x); take(z); } else take(y[0]);
  }
  for (const x of got.values()) { const t = ids(x).map(q => T[q].r).join(" "); x.c.es = /^\p{Lu}{2,}$/u.test(t) ? t : t.toLowerCase(); }
  for (const c of parts) {
    if (c.e && sure(c.e)) c.es = c.es || c.e.es.split(/, /)[0];
    // Se dice (casi) igual en los dos idiomas: no hace falta ni traducirla ni enseñar la frase entera.
    c.same = !c.label && !c.phr && (norm(c.es) === c.w || T.some(t => bare(t.r) === bare(c.w)));
    if (c.same) c.es = "";
  }
}
// Lee el subtítulo completo: separa acotaciones, personas que hablan y líneas.
function analyse(text) {
  const key = text;
  // Una acotación partida en dos líneas es una sola.
  text = text.replace(/\[[^\]]*\]|\([^)]*\)/g, m => m.replace(/\s*\n\s*/g, " "));
  const units = [], lines = text.split("\n").map(line => {
    const out = [];
    for (const s of allCaps(line.replace(/^[A-Z .'-]+:/, "")) ? [line] : line.split(/(\[[^\]]*\]?|\([^)]*\)?|♪[^♪]*♪?)/)) {
      if (!s.trim()) continue;
      if (/^[[(♪]/.test(s) || allCaps(s)) {
        const known = cueKnown(s), c = { raw: s.trim(), k: s.trim(), cue: true, es: known, score: 0, voc: [] };
        out.push(c); units.push({ cue: true, parts: [c], src: cueText(s), es: known });
      } else {
        const last = units[units.length - 1], fresh = !last || last.cue || /^\s*[-–—]/.test(s) || /^[A-Z][A-Z .'-]+:/.test(s.trim());
        const u = fresh ? { parts: [], src: "" } : last; if (fresh) units.push(u);
        const p = parse(s); u.parts.push(...p); out.push(...p);
        u.src = (u.src + " " + s.trim().replace(/^[-–—]\s*/, "").replace(/^[A-Z][A-Z .'-]+:\s*/, "")).trim();
      }
    }
    return out;
  });
  return { lines, units, key };
}
const plain = t => !/[[(♪]|^\s*[-–—]|\n\s*[-–—]|^[A-Z][A-Z .'-]+:/.test(t) && !allCaps(t), ends = t => /[.?!…]["”'’]?\s*$/.test(t) && !/\b(Mr|Mrs|Ms|Dr|St)\.$/.test(t);
function spread(key) {
  const o = english(); if (!o || !plain(key)) return null;
  const now = (video()?.currentTime || 0) - shift; let at = -1;
  o.cues.forEach((c, i) => { if (c.t === key && (at < 0 || Math.abs(c.a - now) < Math.abs(o.cues[at].a - now))) at = i; }); if (at < 0) return null;
  let i = at, j = at; const q = o.cues, near = (x, y) => y.a - x.a < 9 && plain(x.t) && plain(y.t) && !ends(x.t);
  while (i > 0 && at - i < 2 && near(q[i - 1], q[i])) i--;
  while (j < q.length - 1 && j - at < 2 && near(q[j], q[j + 1])) j++;
  const l = q.slice(i, j + 1).map(c => c.t); return l.length > 1 && new Set(l).size === l.length ? l : null;
}
// Reparte la traducción en proporción a lo que dice cada subtítulo, cortando donde cortaría una persona.
function share(en, es) {
  const total = en.join(" ").length, words = es.split(" "), out = []; let from = 0, sum = 0;
  en.forEach((t, n) => {
    if (n === en.length - 1) { out.push(words.slice(from).join(" ")); return; }
    sum += t.length + 1; const goal = sum / total * es.length; let best = -1, cost = 1e9, pos = words.slice(0, from).join(" ").length;
    for (let k = from; k < words.length - (en.length - 1 - n); k++) {
      pos += words[k].length + 1; let c = Math.abs(pos - goal);
      if (/[,;:.?!…]$/.test(words[k])) c -= /[,;:.?!…]$/.test(t.trim()) ? 14 : 6;
      if (/^(y|o|pero|que|porque|para|cuando|si|como|donde|aunque|con|sin|en|de|a|por)$/i.test(words[k + 1] || "")) c -= 3;
      if (/^(el|la|los|las|un|una|unos|unas|de|del|al|a|en|con|por|para|que|y|o|no|me|te|se|lo|le|les|nos|os|mi|tu|su|mis|tus|sus|muy|más|es|ha|he|has|hay|está|sin|como|si)$/i.test(words[k])) c += 14;
      if (c < cost) { cost = c; best = k; }
    }
    if (best < 0) best = from; out.push(words.slice(from, best + 1).join(" ")); from = best + 1;
  });
  return out;
}
async function solve(a) {
  if (a.nf) {   // español oficial: se reparte entre quienes hablan y el resto se queda igual
    const talk = a.units.filter(u => !u.cue), said = a.nf.split(/\n(?=\s*[-–—])/).map(x => flat(x.replace(/^\s*[-–—]\s*/, ""))).filter(Boolean);
    a.joined = talk.length > 1 && said.length !== talk.length; const all = a.joined || talk.length < 2 ? said.join(" – ") : "";
    await Promise.all(a.units.map(async u => {
      if (u.cue) { if (!u.es && /\p{L}/u.test(u.src)) u.es = await trCue(u.src).catch(() => ""); u.parts[0].es = u.es || ""; return; }
      u.es = all || said[talk.indexOf(u)]; align(u.parts, u.es); relax(a, u, u.es);
    }));
    choose(a); a.done = true; return a;
  }
  const g = AI.get(a.key);
  if (g) { regroup(a, g); choose(a); a.done = true; return a; }
  await Promise.all(a.units.map(async u => {
    if (u.cue) { if (!u.es && /\p{L}/u.test(u.src)) u.es = await trCue(u.src); u.parts[0].es = u.es || ""; return; }
    // Frase repartida en varios subtítulos: se traduce entera y luego se reparte.
    const s = a.units.length === 1 && spread(a.key);
    if (s) {
      const es = await trNames(s.map(flat).join(" ")), me = s.indexOf(a.key), all = s.map((t, i) => i === me ? u.parts : parse(flat(t)));
      align(all.flat(), es); u.es = share(s.map(flat), es)[me]; if (u.es) return;
    }
    if (/\p{L}/u.test(u.src)) u.es = await trNames(u.src); align(u.parts, u.es || ""); relax(a, u, u.es || "");
  }));
  choose(a); a.done = true; return a;
}
// Primero las más difíciles, sin pasar del máximo del nivel, y solo las confirmadas.
// Lo que no se puede confirmar se queda sin traducir; tocándolo sale la frase.
const brief = es => es.split(/\s+/).length <= 3 && es.length <= 24;
function choose(a) {
  for (const u of a.units) {
    const p = u.cue || !S.lvl ? [] : u.parts.filter(c => c.score && !c.label && !S.known.includes(c.k) && !/\(/.test(c.e?.es || ""));
    // La frase entera no da tiempo a leerla: solo sale si es tan corta como una palabra suelta ("Me ha vendido").
    u.full = !!u.es && brief(u.es) && (u.ai ? u.miss : p.some(c => !c.es && !c.same));
    for (const c of u.parts) c.full = u.full;
  }
  for (const line of a.lines) {
    line.forEach(c => { c.show = !!c.cue && S.lvl > 0 && S.lvl < 3; });
    line.filter(c => c.score && c.es && !c.cue && !c.full && !S.known.includes(c.k)).sort((x, y) => y.score - x.score).slice(0, MAX[S.lvl]).forEach(c => c.show = true);
  }
}
/* ---------- Traducción con IA (opcional) ---------- */
// AI: texto del subtítulo → por cada parte { es, g: [[expresión, significado]] }. Lo rellena aiFill().
const AI = new Map();
function regroup(a, g) {
  let n = 0;
  for (const u of a.units) {
    const d = u.es && u.cue ? null : g[n++]; if (d) u.es = d.es;
    if (u.cue) { u.parts[0].es = u.es || ""; continue; }
    u.ai = true; const gl = (d && d.g || []).map(([en, es]) => ({ w: en.split(/\s+/).map(norm).filter(Boolean), es })).filter(x => x.w.length && x.es);
    const all = [];
    for (const line of a.lines) {
      if (!line.some(c => u.parts.includes(c))) continue;
      const one = line.flatMap(c => !u.parts.includes(c) ? [c] : c.raw.split(/\s+/).map(raw => ({ raw, k: norm(raw), w: norm(raw), es: "", score: 0, voc: [], label: c.label, mine: true })));
      for (const x of gl) {
        if (x.used) continue;
        const i = one.findIndex((_, j) => x.w.every((w, q) => one[j + q]?.mine && !one[j + q].es && one[j + q].k === w)); if (i < 0) continue;
        x.used = true; one.splice(i, x.w.length, { raw: one.slice(i, i + x.w.length).map(c => c.raw).join(" "), k: x.w.join(" "), w: x.w[0], es: x.es, score: 1e5, voc: [], mine: true });
      }
      line.splice(0, line.length, ...one); all.push(...one.filter(c => c.mine));
    }
    u.parts = all; u.miss = gl.some(x => !x.used);   // partida entre dos líneas: frase entera
  }
}
window.__subnivel = { analyse, solve };

const cache = new Map();
async function tr(text) {
  if (!cache.has(text)) { const p = ask("tr", text); cache.set(text, p); p.catch(() => cache.delete(text)); }
  return cache.get(text);
}

/* ---------- Capa de subtítulos ---------- */
const host = document.createElement("div"); host.id = "subnivel-host";
host.style.cssText = "position:fixed;inset:0;z-index:2147483647;pointer-events:none";
const root = host.attachShadow({ mode: "closed" });
const css = new CSSStyleSheet();
css.replaceSync(`
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
:host{font:500 max(2.6vh,15px)/1.35 -apple-system,Helvetica,Arial,sans-serif;color:#fff}
[hidden]{display:none!important}p{margin:0}
button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;pointer-events:auto;touch-action:manipulation}
#low{position:absolute;left:0;right:0;bottom:max(5vh,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;padding:0 max(4vw,env(safe-area-inset-right)) 0 max(4vw,env(safe-area-inset-left));transition:bottom .15s}
#low.up{bottom:21vh}
#sub{display:flex;flex-direction:column;align-items:center;font-size:clamp(20px,6.2vh,54px)}#sub.big{font-size:clamp(24px,7.6vh,66px)}
.ln{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start}
.ln.gap{min-height:2.3em}
.ln button{padding:.1em .13em;line-height:1.18;text-shadow:0 0 3px #000,0 0 3px #000,0 1px 4px #000,0 0 10px #000b}
.box .ln button{background:#000;text-shadow:none}
.ln i{font-style:normal}.t i{text-decoration:underline;text-decoration-color:#ffe27a;text-decoration-thickness:2px;text-underline-offset:.16em}
.ln span{display:block;color:#ffe27a;font-size:.76em;line-height:1.2;min-height:1.2em}
.full{color:#ffe27a;font-size:.86em;line-height:1.22;min-height:1.22em;text-align:center;max-width:34em;text-shadow:0 0 3px #000,0 0 3px #000,0 1px 4px #000,0 0 10px #000b}.box .full{background:#000;text-shadow:none}
.sel i{background:#fff;color:#000;text-shadow:none;border-radius:4px}
.b{background:#fff;color:#111;font-weight:700;border-radius:8px;padding:.5em 1em;min-height:44px}.b.a{background:#ffffff30;color:#fff}
#card{pointer-events:auto;background:#10191af2;border-radius:12px;padding:.8em 1.1em;margin-bottom:.6em;max-width:min(100%,640px);display:flex;flex-wrap:wrap;align-items:center;gap:.6em 1.2em}
#card div{flex:1 1 220px}.en{font-weight:800;font-size:1.2em}.es{color:#ffe27a;font-weight:700;font-size:1.2em}.n{color:#cfd6d5;font-size:.9em}nav{display:flex;gap:.5em;flex-wrap:wrap}
#tools{position:absolute;top:max(14vh,env(safe-area-inset-top));right:max(3vw,env(safe-area-inset-right));display:flex;flex-direction:column;align-items:flex-end;gap:.5em}
#tools button{background:#000b;border-radius:22px;padding:.5em 1em;min-height:44px;font-weight:700}
#wait{position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);background:#000c;border-radius:22px;padding:.6em 1.2em;font-weight:700}
#set{pointer-events:auto;position:absolute;inset:0 0 0 auto;width:min(100%,max(46vw,340px));background:#14292c;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:1em max(1.2em,env(safe-area-inset-right)) 2em 1.2em}
#set h3{font-size:1em;margin:1em 0 .4em}.seg{display:flex;background:#081416;border-radius:10px;padding:3px}.seg button{flex:1;min-height:44px;border-radius:8px;font-weight:700}.seg .y{background:#fff;color:#111}
.sw{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:46px;text-align:left}.sw b{color:#9fb4b2}.sw.y b{color:#ffe27a}
#known{display:flex;flex-wrap:wrap;gap:.5em}#known button{background:#ffffff1f;border-radius:20px;padding:.4em 1em;min-height:40px}
#log{white-space:pre-wrap;word-break:break-word;font:13px/1.4 ui-monospace,monospace;color:#cfd6d5;margin:.6em 0}`);
root.adoptedStyleSheets = [css];
root.innerHTML = `<div id="tools" hidden><button id="gear">Subtítulos</button><button id="full">Frase en español</button><button id="fix">Vídeo parado</button></div>
<p id="wait" hidden>Retomando donde lo dejaste…</p>
<div id="low"><section id="card" hidden></section><div id="sub" lang="en"></div></div><aside id="set" hidden></aside>`;
const $ = i => root.getElementById(i);
// Los toques en nuestra capa no deben llegar al reproductor.
for (const e of ["click", "pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "dblclick"]) host.addEventListener(e, x => x.stopPropagation());

const video = () => [...document.querySelectorAll("video")].sort((a, b) => b.clientWidth - a.clientWidth)[0];
const watching = () => /\/watch\//.test(location.pathname);
let cur = "", now = null, sel = null, resume = false, hide = 0, frozen = false;

function draw() {
  $("sub").className = (S.big ? "big " : "") + (S.box ? "box" : ""); if (!now) { $("sub").replaceChildren(); return; }
  const auto = S.mode === "auto";
  $("sub").replaceChildren(...now.lines.map(line => {
    // El hueco de la traducción se reserva desde el principio para que el texto no salte.
    const d = document.createElement("div"); d.className = "ln" + (auto && S.lvl > 0 && line.some(c => c.show || (!now.done && (c.score || c.cue) && line === now.lines[now.lines.length - 1])) ? " gap" : "");
    line.forEach(c => {
      const x = document.createElement("button"), i = document.createElement("i"); i.textContent = c.raw; x.append(i);
      x.className = (c.show ? "t " : "") + (sel === c ? "sel" : "");
      if (c.show && auto) { const s = document.createElement("span"); s.lang = "es"; s.textContent = c.es; x.append(s); }
      x.onclick = () => pick(c); d.append(x);
    });
    return d;
  }));
  const full = S.lvl === 0 ? (now.done ? whole() : "") : now.done ? once(now.units.filter(u => u.full).map(u => u.es)).join(" – ") : "";
  if (auto && (S.lvl === 0 || full)) { const p = document.createElement("p"); p.className = "full"; p.lang = "es"; p.textContent = full; $("sub").append(p); }
}
const once = l => now.joined ? [...new Set(l)] : l;
const whole = () => once(now.units.map(u => u.cue ? "[" + u.es + "]" : u.es)).filter(x => x && x !== "[]").join(now.units.filter(u => !u.cue).length > 1 ? " – " : " ");
// Inglés y español salen siempre a la vez. Casi siempre la traducción ya está hecha de antes;
// si no, se espera un momento a tenerla (como mucho WAIT) en vez de enseñar primero uno y luego otro.
const WAIT = 600, ready = new Map();
const stats = { ahead: 0, late: 0 };
const needs = a => S.mode === "auto" && (S.lvl === 0 || a.lines.some(l => l.some(c => c.score || c.cue)));
// La misma frase puede tener otra traducción en otro momento: con el español oficial va por subtítulo, no por texto.
const slot = (t, c) => { const nf = official(c); return { nf, k: nf ? t + "\u0001" + c.a : t }; };
function prepare(t, c = findCue(t)) {
  const { nf, k } = slot(t, c); let a = ready.get(k); if (a) return a;
  a = analyse(t); a.nf = nf; ready.set(k, a); if (ready.size > 400) ready.delete(ready.keys().next().value);
  a.wait = solve(a).catch(e => { a.err = "No se pudo traducir: " + (e.message || e); a.done = true; ready.delete(k); });
  return a;
}
function setText(t) {
  cur = t; const a = t ? prepare(t) : null; ahead(t);
  if (!a || a.done || !needs(a)) { if (a && a.done && needs(a)) stats.ahead++; now = a; draw(); if (a && !a.done) a.wait.then(() => { if (now === a) draw(); }); return; }
  now = null; draw(); now = a; stats.late++;
  let shown = false; const show = () => { if (now !== a || cur !== t) return; if (!shown || a.done) { shown = true; draw(); } };
  a.wait.then(show); setTimeout(() => { if (!shown) show(); }, WAIT);
}
const again = () => { ready.clear(); if (ai.lvl !== S.lvl) aiLoad(); ai.rest = ai.rest === Infinity ? Infinity : 0; aiFill(); };   // al cambiar de nivel o de palabras sabidas

/* ---------- Traducir por adelantado ---------- */
let tracks = [], track = null, shift = 0, busy = false;
const flat = t => t.replace(/\s+/g, " ").trim();
function seconds(v, rate) {
  if (!v) return NaN; let m;
  if ((m = v.match(/^([\d.]+)t$/))) return m[1] / rate;
  if ((m = v.match(/^([\d.]+)(ms|s|m|h)$/))) return m[1] * { ms: .001, s: 1, m: 60, h: 3600 }[m[2]];
  if ((m = v.match(/^(?:(\d+):)?(\d+):(\d+)([.,:]\d+)?$/))) return (m[1] || 0) * 3600 + m[2] * 60 + +m[3] + (m[4] && m[4][0] !== ":" ? +m[4].replace(",", ".") : 0);
  return NaN;
}
function readTrack(raw) {
  const cues = []; let lang = "";
  if (/^\s*\uFEFF?\s*WEBVTT/.test(raw)) {
    for (const b of raw.replace(/\r/g, "").split(/\n\n+/)) {
      const m = b.match(/([\d:.]+) --> ([\d:.]+)[^\n]*\n([\s\S]+)/);
      if (m) cues.push({ a: seconds(m[1]), b: seconds(m[2]), t: m[3].replace(/<[^>]+>/g, "").replace(/&lrm;|&rlm;/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ") });
    }
  } else {
    const x = new DOMParser().parseFromString(raw, "text/xml"), root = x.documentElement;
    lang = root.getAttribute("xml:lang") || ""; const rate = +(root.getAttribute("ttp:tickRate") || 1e7);
    for (const p of x.getElementsByTagNameNS("*", "p")) {
      let t = ""; (function walk(n) { if (n.nodeType === 3) t += n.data.replace(/\s+/g, " "); else if (n.localName === "br") t += "\n"; else n.childNodes.forEach(walk); })(p);
      cues.push({ a: seconds(p.getAttribute("begin"), rate), b: seconds(p.getAttribute("end"), rate), t });
    }
  }
  const out = [];
  for (const c of cues) {
    c.t = c.t.split("\n").map(flat).filter(Boolean).join("\n"); if (!c.t || isNaN(c.a)) continue;
    const l = out[out.length - 1]; if (l && Math.abs(l.a - c.a) < .01) { l.t += "\n" + c.t; if (c.b > l.b) l.b = c.b; } else out.push(c);
  }
  out.sort((p, q) => p.a - q.a); out.forEach((c, i) => { if (!(c.b > c.a)) c.b = Math.min(c.a + 4, out[i + 1] ? out[i + 1].a : c.a + 4); });
  if (!lang) {   // sin idioma puesto: se mira por las palabras más corrientes
    const s = " " + out.slice(0, 200).map(c => c.t).join(" ").toLowerCase().replace(/[^\p{L}']+/gu, " ") + " ", n = r => (s.match(r) || []).length, e = n(/ (the|you|and|is|it's|to)(?= )/g), h = n(/ (que|de|el|la|no|es|en)(?= )/g);
    lang = e > h * 2 ? "en" : h > e * 2 ? "es" : "";
  }
  return out.length > 5 ? { lang, cues: out } : null;
}
addEventListener("message", e => {
  if (e.origin !== location.origin || typeof e.data?.subnivelTrack !== "string") return;
  try { const t = readTrack(e.data.subnivelTrack); if (t && !tracks.some(o => o.cues.length === t.cues.length && o.cues[0].t === t.cues[0].t)) { if (/^en|^$/i.test(t.lang) && learnNames(t.cues)) ready.clear(); t.asked = grabbing; tracks.push(t); if (tracks.length > 10) tracks.splice(tracks.findIndex(o => o !== track), 1); if (/^es/i.test(t.lang)) fresh(); ahead(cur); aiFill(); } } catch {}
});
window.postMessage({ subnivelAsk: true }, location.origin);
const english = () => track || [...tracks].reverse().find(x => /^en/i.test(x.lang)) || tracks.find(x => !x.lang);

/* ---------- El español oficial de Netflix ---------- */
// Lo ha hecho un traductor viendo la escena. Se empareja con el inglés por el momento en que sale cada frase.
let grabbing = false, nfState = "", nfFor = "", nfTries = 0, nfNext = 0;
const PAIR = new WeakMap(), COVER = new WeakMap();
function spanish(en) {
  if (!en || !S.nf) return null; const n = tracks.length + ":" + (tracks.at(-1)?.cues.length || 0), k = PAIR.get(en); if (k && k.n === n) return k.es;
  const starts = en.cues.filter(c => !/^[[(♪]/.test(c.t)).slice(0, 400); let best = null, top = 0;
  for (const o of tracks) if (/^es/i.test(o.lang) && o.cues.length > en.cues.length * .3) {
    let j = 0, hit = 0; for (const c of starts) { while (j < o.cues.length && o.cues[j].a < c.a - .4) j++; if (o.cues[j] && o.cues[j].a <= c.a + .4) hit++; }
    const f = hit / (starts.length || 1); if (f > (o.asked ? .33 : .45) && f > top) { top = f; best = o; }
  }
  PAIR.set(en, { n, es: best }); return best;
}
function findCue(t) {
  const o = english(); if (!o || !t) return null; const k = flat(t), at = (video()?.currentTime || 0) - shift; let best = null;
  for (const c of o.cues) if (flat(c.t) === k && (!best || Math.abs(c.a - at) < Math.abs(best.a - at))) best = c;
  return best;
}
// Lo que dice Netflix en español mientras está en pantalla este subtítulo inglés.
function official(c) {
  const es = c && spanish(english()); if (!es) return ""; const k = COVER.get(c); if (k && k.es === es) return k.t;
  const got = [], some = []; for (const q of es.cues) { if (q.a > c.b) break; const o = Math.min(q.b, c.b) - Math.max(q.a, c.a); if (o <= .15) continue; some.push([o, q]); if (o >= .5 * Math.min(q.b - q.a, c.b - c.a)) got.push(q); }
  if (!got.length && some.length) got.push(some.sort((x, y) => y[0] - x[0])[0][1]);
  const t = got.map(q => q.t.replace(/\[[^\]]*\]|\([^)]*\)|♪/g, " ").replace(/[^\S\n]+/g, " ").split("\n").map(l => l.trim()).filter(l => /\p{L}|\d/u.test(l)).join("\n")).filter(Boolean).join("\n");
  COVER.set(c, { es, t }); return t;
}
function fresh() { ready.clear(); if (cur && !frozen) setText(cur); fill(); }
function wantSpanish() {
  const v = video(), id = episode(); if (!S.nf || !S.on || !watching() || !v || v.readyState < 3 || grabbing) return;
  if (nfFor !== id) { nfFor = id; nfTries = 0; nfNext = 0; nfState = ""; if (track && !findCue(read())) { track = null; shift = 0; } }
  if (track ? spanish(track) : tracks.some(o => /^es/i.test(o.lang) && o.ep === id)) { nfState = "listo"; return; }
  if (nfTries >= 2 || Date.now() < nfNext || /^no hay/.test(nfState)) return;
  nfNext = Date.now() + 15000; window.postMessage({ subnivelWant: true }, location.origin);
}
addEventListener("message", e => {
  const s = e.origin === location.origin && e.data?.subnivelES; if (typeof s !== "string") return;
  if (s === "espera") { nfNext = Date.now() + 2000; return; }
  nfState = s; if (s === "cambiando") { nfTries++; grabbing = true; clearTimeout(wantSpanish.t); wantSpanish.t = setTimeout(() => { grabbing = false; }, 9000); }
  else { grabbing = false; if (s === "listo") for (const o of tracks) if (o.asked && !o.ep) o.ep = episode(); }
  check();
});
setInterval(wantSpanish, 1000); setInterval(() => { if (grabbing) check(); }, 200);
// Mientras está puesta la pista española, el inglés se saca del archivo y no de la pantalla.
function spoken(t) {
  const o = english(); if (!o) return grabbing ? cur : t; const k = flat(t);
  const strange = grabbing || (k && !o.cues.some(c => flat(c.t) === k) && tracks.some(x => /^es/i.test(x.lang) && x.cues.some(c => flat(c.t) === k)));
  if (!strange) return t; const p = (video()?.currentTime || 0) - shift; return o.cues.find(c => c.a <= p && c.b > p)?.t || "";
}
// Con la frase que está sonando se sabe por dónde vamos; se preparan las siguientes.
function ahead(t) {
  const v = video(); if (!v || !tracks.length || !watching()) return;
  if (t) {
    const k = flat(t); let best = null;
    for (const o of [track, ...tracks]) if (o) for (const c of o.cues) if (flat(c.t) === k) { const d = Math.abs(v.currentTime - c.a - shift); if (!best || d < best.d - .01) best = { o, c, d }; }
    if (best) { track = best.o; const d = v.currentTime - best.c.a; if (Math.abs(d - shift) > 3) shift = d; }
  }
  fill();
}
/* La IA traduce por bloques, con lo anterior como contexto, y va siempre por delante del vídeo. */
const ai = { key: null, models: null, n: 0, busy: false, rest: 0, fails: 0, state: "", lvl: -1, id: "" };
const aiOn = () => S.ai && ai.key === true;
ask("aiStatus").then(k => { ai.key = !!k; aiFill(); }).catch(() => { ai.key = null; });   // null: app antigua, sin IA
const episode = () => (location.pathname.match(/\/watch\/(\d+)/) || [])[1] || "";
const LEVEL = { 1: "un principiante no sabría: hasta 3 por texto, también palabras corrientes", 2: "alguien de nivel intermedio no sabría: hasta 2 por texto; nada de palabras básicas", 3: "alguien avanzado no sabría: solo jerga, juegos de palabras y cosas muy de Estados Unidos, hasta 2 por texto, y a menudo ninguna" };
function aiPrompt(items, before) {
  const title = document.querySelector('[data-uia="video-title"]')?.innerText?.replace(/\s+/g, " ").slice(0, 120) || document.title.replace(/netflix/i, "").trim();
  return `Traduce subtítulos de inglés a español de España para alguien que está aprendiendo inglés.${title ? " Título: " + title + "." : ""}
- Traduce por el sentido y según la escena, como lo diría un español hablando. Nada literal: ironía, bromas, dobles sentidos y frases hechas tienen que entenderse.
- Breve: es un subtítulo. Los nombres propios, también los de mascotas, se dejan igual.
- Los textos con "c":1 son sonidos o acotaciones; tradúcelos como tales, en minúscula y sin corchetes, con el orden natural del español ("fireworks popping" es "fuegos artificiales estallando", no "estallar fuegos artificiales").
- Una frase puede seguir en el texto siguiente: traduce cada texto por separado, pero que encajen.${S.lvl ? `
- "g": expresiones que ${LEVEL[S.lvl]}. Cada una es [trozo copiado exacto y seguido del inglés, su significado en ESTA frase, de 1 a 4 palabras]. Los verbos con partícula y frases hechas van enteros. Nada de nombres propios ni obviedades como "okay". Si no hay, [].` : ""}
Lo que se ha dicho justo antes, solo como contexto: ${JSON.stringify(before)}
Traduce: ${JSON.stringify(items)}
Responde solo con un array JSON, un objeto por texto y con su mismo "i": ${S.lvl ? '{"i":0,"es":"...","g":[["...","..."]]}' : '{"i":0,"es":"..."}'}`;
}
async function aiModels() {
  if (ai.models) return ai.models;
  const l = JSON.parse(await ask("ai", "", { model: "" })).models || [];
  const v = l.filter(m => (m.supportedGenerationMethods || []).includes("generateContent")).map(m => m.name.replace("models/", "")).map(n => [n, n.match(/^gemini-(\d+(?:\.\d+)?)-flash(-lite)?$/)]).filter(x => x[1]);
  v.sort((a, b) => (!!a[1][2] - !!b[1][2]) || (b[1][1] - a[1][1]));   // primero los Flash más nuevos, luego los Lite
  ai.models = v.map(x => x[0]).slice(0, 8); if (!ai.models.length) throw new Error("No hay modelos disponibles");
  return ai.models;
}
async function aiAsk(prompt) {
  const models = await aiModels(), body = JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: .3, responseMimeType: "application/json" } });
  let last;
  for (let t = 0; t < models.length; t++) {
    const m = models[(ai.n + t) % models.length];
    try {
      const r = JSON.parse(await ask("ai", body, { model: m })), txt = (r.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join("");
      const out = JSON.parse(txt.replace(/^[^[]*/, "").replace(/[^\]]*$/, "")); if (!Array.isArray(out)) throw new Error("respuesta rara");
      ai.n = (ai.n + t) % models.length; ai.model = m; return out;
    } catch (e) { last = e; if (/HTTP 40[13]|API key|SIN_CLAVE/.test(e.message || e)) throw e; }   // clave mala: no insistir
  }
  throw last;
}
// Lo traducido se guarda por capítulo: volver a verlo o recargar no gasta peticiones.
const aiSlot = () => `subnivel-ia-${episode()}-${S.lvl}`;
function aiLoad() {
  const id = episode(); if (ai.id === id && ai.lvl === S.lvl) return; ai.id = id; ai.lvl = S.lvl; AI.clear(); ready.clear();
  try { for (const [k, v] of JSON.parse(localStorage.getItem(aiSlot()) || "[]")) AI.set(k, v); } catch {}
}
function aiSave() {
  const name = aiSlot(), text = JSON.stringify([...AI]);
  for (let n = 0; n < 4; n++) {
    try { localStorage.setItem(name, text); const l = Object.keys(localStorage).filter(k => k.startsWith("subnivel-ia-")); if (l.length <= 6) return; const old = l.find(k => k !== name); localStorage.removeItem(old); return; }
    catch { const old = Object.keys(localStorage).find(k => k.startsWith("subnivel-ia-") && k !== name); if (!old) return; localStorage.removeItem(old); }
  }
}
async function aiFill() {
  if (ai.busy || grabbing || !aiOn() || Date.now() < ai.rest || !watching() || !S.on) return;
  const v = video(), o = english(); if (!v || !o) return;
  aiLoad(); const p = v.currentTime - shift, from = o.cues.findIndex(c => c.a > p - 2 && !AI.has(c.t) && !official(c));
  if (from < 0 || o.cues[from].a > p + 420) return;
  const near = o.cues[from].a < p + 30, list = [], seen = new Set();
  for (let i = from; i < o.cues.length && list.length < (near ? 14 : 45); i++) if (!AI.has(o.cues[i].t) && !official(o.cues[i]) && !seen.has(o.cues[i].t)) { seen.add(o.cues[i].t); list.push(o.cues[i]); }
  const items = [], where = [], lvl = S.lvl, id = ai.id;
  list.forEach((c, k) => { let n = 0; for (const u of analyse(c.t).units) if (!(u.cue && u.es)) { where.push([k, n++]); items.push(u.cue ? { i: items.length, t: u.src, c: 1 } : { i: items.length, t: u.src }); } });
  ai.busy = true;
  try {
    const got = items.length ? await aiAsk(aiPrompt(items, o.cues.slice(Math.max(0, from - 10), from).map(c => flat(c.t)))) : [];
    if (lvl !== S.lvl || id !== episode()) return;
    const acc = list.map(() => []), need = list.map(() => 0); where.forEach(([k]) => need[k]++);
    for (const x of got) { const w = where[x && x.i]; if (w && typeof x.es === "string" && x.es.trim()) acc[w[0]][w[1]] = { es: x.es.trim(), g: Array.isArray(x.g) ? x.g.filter(y => Array.isArray(y) && typeof y[0] === "string" && typeof y[1] === "string") : [] }; }
    let ok = 0; list.forEach((c, k) => { if (Object.keys(acc[k]).length === need[k]) { AI.set(c.t, acc[k]); ready.delete(c.t); ok++; } });
    if (!ok) throw new Error("respuesta incompleta");
    ai.fails = 0; ai.state = "funcionando (" + ai.model + ")"; aiSave(); fill();
  } catch (e) {
    const m = String(e.message || e); ai.fails++;
    if (/HTTP 40[013].*(API key|API_KEY)|HTTP 40[13]|SIN_CLAVE/i.test(m)) { ai.state = "la clave no vale"; ai.rest = Infinity; }
    else { ai.state = /HTTP 429/.test(m) ? "límite gratis alcanzado; usando el del iPhone" : "fallo: " + m.slice(0, 120); ai.rest = Date.now() + Math.min(15, ai.fails * ai.fails) * 60000; }
  } finally { ai.busy = false; if (!ai.rest || Date.now() >= ai.rest) setTimeout(aiFill, 4500); }
}

async function fill() {
  if (busy) return; busy = true;
  try {
    for (;;) {
      const v = video(), o = english(); if (!v || !o || !S.on || !watching()) break;
      const p = v.currentTime - shift, c = o.cues.find(c => c.a > p - .5 && c.a < p + 60 && !ready.has(slot(c.t, c).k)); if (!c) break;
      await prepare(c.t, c).wait; if (!ready.has(slot(c.t, c).k)) break;   // si falla la traducción no se insiste
    }
  } finally { busy = false; }
}
setInterval(() => { if (tracks.length && watching()) { aiFill(); fill(); } }, 3000);

function card(en, es, note, known) {
  const c = $("card"); c.hidden = false; c.replaceChildren();
  const d = document.createElement("div"), n = document.createElement("nav");
  for (const [k, v] of [["en", en], ["es", es], ["n", note]]) if (v) { const p = document.createElement("p"); p.className = k; p.textContent = v; d.append(p); }
  const go = document.createElement("button"); go.className = "b"; go.textContent = "Seguir"; go.onclick = () => close(true); n.append(go);
  if (known) { const b = document.createElement("button"), is = S.known.includes(known); b.className = "b a"; b.textContent = is ? "Volver a traducirla" : "Ya me la sé";
    b.onclick = () => { S.known = is ? S.known.filter(x => x !== known) : [...S.known, known]; save(); again(); close(true); }; n.append(b); }
  c.append(d, n);
}
function stop() { const v = video(); if (!frozen) resume = !!v && !v.paused; frozen = true; v?.pause(); }
function close(play) { sel = null; frozen = false; $("card").hidden = true; if (play && resume) video()?.play().catch(() => {}); setText(spoken(read())); }
async function pick(c) {
  const a = now; stop(); sel = c; draw(); const en = c.raw.replace(/[.,?!]+$/, "");
  card(en, "Traduciendo…", "", c.cue ? "" : c.k); await a.wait; if (sel !== c) return;
  const u = a.units.find(u => u.parts.includes(c)), own = c.es || (c.e ? c.e.es : "");
  // Sin una traducción confirmada se enseña la frase, no una palabra al azar.
  card(en, own || (u && u.es) || a.err || "Sin traducción", [c.note, own && !c.cue && u && u.es ? "En esta frase: " + u.es : ""].filter(Boolean).join(" · "), c.cue ? "" : c.k);
}
async function sentence() {
  if (!now) return; const a = now, me = {}; stop(); sel = me; card("", "Traduciendo…"); await a.wait;
  if (sel === me) card("", a.err || whole());
}

/* ---------- Lectura del subtítulo que pinta la web ---------- */
const BOX = ".player-timedtext";
const sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
function look() { sheet.replaceSync((S.on ? `${BOX}{opacity:0!important}` : "") + (S.fill ? "video{object-fit:cover!important}" : "")); host.style.display = ""; }
function read() {
  if (!S.on || !watching()) return "";
  const out = [];
  for (const c of document.querySelectorAll(BOX + " .player-timedtext-text-container")) {
    let s = ""; (function walk(n) { if (n.nodeType === 3) s += n.data; else if (n.nodeName === "BR") s += "\n"; else n.childNodes.forEach(walk); })(c);
    s = s.replace(/[^\S\n]+/g, " ").trim(); if (s && !out.includes(s)) out.push(s);
  }
  return out.join("\n");
}
let queued = false;
function check() { queued = false; if (!host.isConnected) document.documentElement.append(host); if (!frozen) { const t = spoken(read()); if (t !== cur) setText(t); } }
new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(check); } }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });

/* ---------- Volver del segundo plano ---------- */
// iOS le quita al vídeo el descodificador al salir de la app y la imagen se queda congelada
// aunque el tiempo avance. Lo fiable es volver a abrir el capítulo en el mismo segundo.
let away = null;
function moment() { const v = video(); return v ? { t: Math.floor(v.currentTime), paused: frozen ? !resume : v.paused } : null; }
function recover(m) {
  if (!m || !watching()) return;
  try { sessionStorage.setItem("subnivel-back", JSON.stringify({ paused: m.paused, at: Date.now() })); } catch {}
  $("wait").hidden = false;
  location.replace(location.pathname + (m.t > 5 ? "?t=" + (m.t - 2) : ""));
}
window.__subnivelApp = e => {
  if (e === "bg") { away = watching() ? moment() : null; if (away) video().pause(); }
  if (e === "fg" && away) { const m = away; away = null; recover(m); }
};
(() => {
  let b; try { b = JSON.parse(sessionStorage.getItem("subnivel-back")); sessionStorage.removeItem("subnivel-back"); } catch {}
  if (!b || Date.now() - b.at > 60000 || !watching()) return;
  $("wait").hidden = false;
  const done = () => { $("wait").hidden = true; document.removeEventListener("playing", on, true); };
  // Si estaba en pausa al salir, se queda en pausa al volver.
  const on = e => { done(); if (b.paused) setTimeout(() => e.target.pause(), 250); };
  document.addEventListener("playing", on, true); setTimeout(done, 20000);
})();

/* ---------- Botones y ajustes ---------- */
function wake() { $("tools").hidden = false; $("low").classList.toggle("up", watching()); $("full").hidden = $("fix").hidden = !watching(); clearTimeout(hide); hide = setTimeout(() => { $("tools").hidden = true; $("low").classList.remove("up"); }, 4000); }
document.addEventListener("pointerdown", e => { if (e.target === host) return; if (frozen) close(false); $("set").hidden = true; wake(); }, true);
$("gear").onclick = () => settings(); $("full").onclick = () => sentence();
$("fix").onclick = () => recover(moment());

// Prueba si el iPhone acepta el vídeo protegido (FairPlay) dentro de la app.
let drm = "sin probar";
(async () => {
  try {
    await navigator.requestMediaKeySystemAccess("com.apple.fps", [{ initDataTypes: ["cenc", "sinf", "skd"], videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.640028"' }] }]);
    drm = "sí";
  } catch (e) { drm = "no (" + (e.name || e) + ")"; }
})();
function info() {
  const v = video(), e = v?.error;
  return [`Versión: ${"__VERSION__"}`, `Página: ${location.pathname}`, `Compatibilidad: ${"__COMPAT__" === true ? "sí" : "no"}`, `MediaSource: ${"MediaSource" in window}`, `ManagedMediaSource: ${"ManagedMediaSource" in window}`,
    `FairPlay: ${drm}`,
    `EME: ${"requestMediaKeySystemAccess" in navigator} / WebKit: ${"WebKitMediaKeys" in window}`, `Vídeo: ${v ? `estado ${v.readyState}, ${v.videoWidth}x${v.videoHeight}, pausa ${v.paused}` : "no hay"}`,
    `Error del vídeo: ${e ? e.code + " " + e.message : "ninguno"}`, `Por adelantado: ${tracks.length} archivos, ${track ? "en uso" : "sin usar"}; a tiempo ${stats.ahead}, con espera ${stats.late}`, `Español de Netflix: ${S.nf ? spanish(english()) ? "en uso" : "no" : "apagado"}; ${nfState || "sin pedir"}; intentos ${nfTries}; idiomas ${tracks.map(o => (o.lang || "?") + o.cues.length).join(" ") || "ninguno"}`, `IA: ${ai.key === null ? "no disponible" : ai.key ? ai.state || "con clave" : "sin clave"}, ${AI.size} frases`, `Subtítulo de la web: ${document.querySelector(BOX) ? "encontrado" : "no encontrado"}`,
    `Mensaje: ${(document.querySelector("[data-uia*=error],.error-page,.nfp-fatal-error")?.innerText || "ninguno").slice(0, 300)}`, `iOS: ${navigator.userAgent.slice(0, 90)}`].join("\n");
}
function settings() {
  const a = $("set"); a.hidden = false; a.replaceChildren();
  const add = (tag, cls, txt, fn, to = a) => { const x = document.createElement(tag); x.className = cls; x.textContent = txt; if (fn) x.onclick = fn; to.append(x); return x; };
  const done = () => { save(); again(); look(); if (!frozen) setText(spoken(read())); settings(); };
  add("button", "b", "Listo", () => { a.hidden = true; });
  const seg = (title, key, opts) => { add("h3", "", title); const d = add("div", "seg", ""); for (const [v, n] of opts) add("button", S[key] === v ? "y" : "", n, () => { S[key] = v; done(); }, d); };
  seg("Nivel", "lvl", [[0, "Desde cero"], [1, "Fácil"], [2, "Medio"], [3, "Difícil"]]);
  add("p", "n", ["La frase entera en español debajo.", "Hasta 3 palabras por línea, también básicas. Para ver la frase, tócala.", "Hasta 2 por línea: expresiones y palabras menos comunes.", "Hasta 2 por línea: solo jerga y palabras raras."][S.lvl]).style.marginTop = ".5em";
  seg("Traducción", "mode", [["auto", "Automática"], ["tap", "Al tocar"]]);
  add("p", "n", "Pon el audio y los subtítulos en inglés en el menú del vídeo.").style.marginTop = ".6em";
  for (const [k, n] of [["on", "Subtítulos con traducción"], ["big", "Letra grande"], ["box", "Fondo negro"], ["fill", "Llenar la pantalla (recorta bordes)"]]) {
    const b = add("button", "sw" + (S[k] ? " y" : ""), n, () => { S[k] = !S[k]; done(); }); add("b", "", S[k] ? "Sí" : "No", null, b); }
  { const b = add("button", "sw" + (S.nf ? " y" : ""), "Español oficial de Netflix", () => { S.nf = !S.nf; nfFor = ""; done(); }); add("b", "", S.nf ? "Sí" : "No", null, b);
    if (S.nf) add("p", "n", spanish(english()) ? "En uso: la traducción es la de Netflix." : /^no hay/.test(nfState) ? "Este título no tiene español; se usa el traductor." : watching() ? "Buscándolo… (" + (nfState || "esperando al vídeo") + ")" : "Empieza al poner un capítulo."); }
  if (ai.key !== null) {
    add("h3", "", "Traducción con IA (Gemini)");
    if (ai.key) { const b = add("button", "sw" + (S.ai ? " y" : ""), "Usar la IA", () => { S.ai = !S.ai; if (!S.ai) AI.clear(), ai.id = ""; done(); }); add("b", "", S.ai ? "Sí" : "No", null, b); }
    add("p", "n", ai.key ? "Estado: " + (S.ai ? ai.state || "empieza al poner un capítulo" : "apagada") + "." : "Entiende el contexto y las bromas. Los subtítulos de lo que ves se envían a Google. Sin clave se usa el traductor del iPhone.");
    const n = document.createElement("nav"); n.style.marginTop = ".5em"; a.append(n);
    add("button", "b a", ai.key ? "Cambiar o borrar la clave" : "Poner la clave", async () => {
      const r = await ask("aiKey"); if (r === "guardada" || r === "borrada") { ai.key = r === "guardada"; ai.models = null; ai.rest = 0; ai.fails = 0; ai.state = ""; if (!ai.key) { AI.clear(); ai.id = ""; } ready.clear(); aiFill(); } settings();
    }, n);
  }
  add("h3", "", "Palabras que ya te sabes"); const kn = document.createElement("div"); kn.id = "known"; a.append(kn);
  if (!S.known.length) add("p", "n", "Ninguna todavía.", null, kn);
  S.known.forEach(k => add("button", "", k + " ×", () => { S.known = S.known.filter(x => x !== k); done(); }, kn));
  add("h3", "", "Si el vídeo no se ve");
  const nav = document.createElement("nav"); a.append(nav);
  add("button", "b a", "Volver al inicio", () => ask("home"), nav);
  add("button", "b a", "__COMPAT__" === true ? "Quitar compatibilidad" : "Modo compatibilidad", () => ask("compat"), nav);
  const cp = add("button", "b a", "Copiar diagnóstico", () => ask("copy", info()).then(() => { cp.textContent = "Copiado"; }), nav);
  const log = add("p", "", info()); log.id = "log";
}
look(); check(); wake(); ask("ready").catch(() => {});
})();
