// Guarda una o più scene per telefono: nel terminale (senza colori) oppure in un PNG a colori, fatto con Chrome.
// Uso: node scripts/scena-ascii.js <id[:t[:statoJSON]]> ...            stampa nel terminale
//      node scripts/scena-ascii.js --png /tmp/foglio.png <id[:t[:statoJSON]]> ...   una colonna di scene, 390 punti di larghezza
//      aggiungi --sagome per vedere la versione vecchia (a sagome) di una scena che ha anche quella «film»
//      un reperto: o_<nome> (per esempio o_pistola), reso come nel gioco, dalla tavoletta di Via Libera
// Carica src/ascii/render.js, kit.js, scene-*.js (stile a sagome) e film.js, film-*.js (stile film).
var fs = require('fs'), vm = require('vm'), path = require('path'), cp = require('child_process'), os = require('os');
var src = path.join(__dirname, '..', 'src'), dir = path.join(src, 'ascii'), args = process.argv.slice(2), png = null, old = false;
if (args.indexOf('--sagome') >= 0) { old = true; args.splice(args.indexOf('--sagome'), 1); }
if (args[0] === '--png') { png = args[1]; args = args.slice(2); }
var all = fs.readdirSync(dir).sort();
var files = ['render.js', 'kit.js'].concat(all.filter(function (f) { return /^scene-.*\.js$/.test(f); })).concat(['film.js']).concat(all.filter(function (f) { return /^film-.*\.js$/.test(f); }));
// i reperti: --acqua per prenderli da Acqua Cheta invece che da Via Libera
var acqua = args.indexOf('--acqua') >= 0; if (acqua) { args.splice(args.indexOf('--acqua'), 1); }
var code = fs.readFileSync(path.join(src, 'gfx.js'), 'utf8') + '\n' + (acqua ? fs.readFileSync(path.join(src, 'acqua-cheta', 'pix-oggetti.js'), 'utf8') : fs.readFileSync(path.join(src, 'via-libera', 'pix.js'), 'utf8')) + '\n' + files.map(function (f) { return fs.readFileSync(path.join(dir, f), 'utf8'); }).join('\n');
function parse(s) { var p = s.split(':'); return { id: p[0], t: +(p[1] || 3), st: p.length > 2 ? JSON.parse(p.slice(2).join(':')) : {} }; }
// lo stesso codice gira in Node (terminale) e nella pagina (PNG)
var PAINT = 'function isFilm(q){return !OLD && (Film.scenes[q.id] || /^o_/.test(q.id));}\n' +
  'function film(q){var F=new Film.Frame();if(/^o_/.test(q.id)){Film.plate(F,Pix.render(q.id,0),q.t,"REPERTO");}else{Film.render(q.id,F,q.t,q.st);}return F;}\n' +
  'function sagome(q){var F=new Ascii.Field();F.clear();F.cam();Ascii.scenes[q.id](F,q.t,q.st);return F;}\n';
if (!png) {
  var ctx = { console: console }; vm.createContext(ctx);
  vm.runInContext(code + '\nvar OLD=' + old + ';\n' + PAINT + 'this.go=function(q){if(!isFilm(q)&&!Ascii.scenes[q.id]){return null;}return isFilm(q)?Film.dump(film(q),q.t):Ascii.dump(sagome(q),q.t);};this.names=function(){return "film: "+Object.keys(Film.scenes).join(", ")+"\\nsagome: "+Object.keys(Ascii.scenes).join(", ");};', ctx);
  args.forEach(function (a) { var r = ctx.go(parse(a)); console.log(r === null ? 'scena sconosciuta: ' + a + '\n' + ctx.names() : '==== ' + a + '\n' + r); });
} else {
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scena-')), html = path.join(tmp, 'p.html');
  fs.writeFileSync(html, '<!doctype html><meta charset=utf-8><body style="margin:0;background:#07090d"><script>' + code + '\nvar OLD=' + old + ';\n' + PAINT + 'var L=' + JSON.stringify(args.map(parse)) +
    ';L.forEach(function(q){var c=document.createElement("canvas");c.style.cssText="display:block;width:390px;margin:0 0 6px";document.body.appendChild(c);var r;if(isFilm(q)){r=new Film.Renderer(c);r.resize(390);r.draw(film(q),q.t,null,0);}else{r=new Ascii.Renderer(c);r.resize(390);r.draw(sagome(q),q.t);}});</script>');
  cp.execFileSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', '--user-data-dir=' + path.join(tmp, 'prof'),
    '--window-size=500,' + (args.length * 441 + 10), '--screenshot=' + png, 'file://' + html], { stdio: 'ignore' });
  console.log(png + ': ' + args.length + ' scene');
}
