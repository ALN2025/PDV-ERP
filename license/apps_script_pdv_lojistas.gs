/**
 * SISTEMAS A.L.N PDV+ERP — painel de lojistas (estilo ROTA PRIME).
 *
 * Propriedades do script:
 *   GITHUB_TOKEN      - token GitHub (repo ALN2025/PDV-ERP, Contents R/W)
 *   REGISTER_SECRET   - senha do painel (?key=)
 *
 * Implantar → App da Web → Qualquer pessoa → Nova versão após cada alteração.
 *
 * Painel:
 *   https://script.google.com/macros/s/SEU_ID/exec?key=SUA_REGISTER_SECRET
 *
 * Também gera chave ALN-XXXX-XXXX (igual ao painel local) e grava no GitHub.
 * O PDV/servidor importa essa chave na ativação.
 */

var REPO_OWNER = 'ALN2025';
var REPO_NAME = 'PDV-ERP';
var FILE_PATH = 'license/controle_pdv.json';

function doGet(e) {
  var key = (e && e.parameter && e.parameter.key) || '';
  if (!checkAdminKey_(key)) {
    return HtmlService.createHtmlOutput(
      '<body style="font-family:Segoe UI,sans-serif;background:#111;color:#eee;padding:24px">' +
        '<h2 style="color:#FF7A00">SISTEMAS A.L.N — acesso negado</h2>' +
        '<p>Abra com <code>?key=</code> + sua <b>REGISTER_SECRET</b>.</p>' +
      '</body>'
    );
  }
  return HtmlService.createHtmlOutput(buildAdminHtml_(key))
    .setTitle('SISTEMAS A.L.N — Lojistas')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function checkAdminKey_(key) {
  var secret = PropertiesService.getScriptProperties().getProperty('REGISTER_SECRET') || '';
  return secret && String(key || '') === String(secret);
}

function assertAdmin_(adminKey) {
  if (!checkAdminKey_(adminKey)) throw new Error('unauthorized');
}

function githubHeaders_() {
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN') || '';
  if (!token) throw new Error('GITHUB_TOKEN ausente nas propriedades do script');
  return {
    Authorization: 'Bearer ' + token,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'SISTEMAS-ALN-PDV-painel'
  };
}

function emptyDoc_() {
  return {
    atualizadoEm: new Date().toISOString(),
    chaves: {},
    bloqueadas: [],
    revogadas: []
  };
}

function ensureDoc_(doc) {
  if (!doc || typeof doc !== 'object') doc = emptyDoc_();
  if (!doc.chaves || typeof doc.chaves !== 'object') doc.chaves = {};
  if (!Array.isArray(doc.bloqueadas)) doc.bloqueadas = [];
  if (!Array.isArray(doc.revogadas)) doc.revogadas = [];
  return doc;
}

function readDoc_() {
  var url = 'https://api.github.com/repos/' + REPO_OWNER + '/' + REPO_NAME + '/contents/' + FILE_PATH;
  var res = UrlFetchApp.fetch(url, {
    method: 'get',
    headers: githubHeaders_(),
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  if (code === 404) return { doc: emptyDoc_(), sha: null };
  if (code < 200 || code >= 300) throw new Error('GitHub GET ' + code + ': ' + res.getContentText());
  var body = JSON.parse(res.getContentText());
  var raw = Utilities.newBlob(Utilities.base64Decode(String(body.content || '').replace(/\n/g, ''))).getDataAsString('UTF-8');
  var doc = emptyDoc_();
  try { doc = ensureDoc_(JSON.parse(raw)); } catch (err) { doc = emptyDoc_(); }
  return { doc: doc, sha: body.sha || null };
}

function writeDoc_(doc, sha, message) {
  doc = ensureDoc_(doc);
  doc.atualizadoEm = new Date().toISOString();
  var payload = {
    message: message || ('controle PDV ' + doc.atualizadoEm),
    content: Utilities.base64Encode(JSON.stringify(doc, null, 2), Utilities.Charset.UTF_8),
    branch: 'main'
  };
  if (sha) payload.sha = sha;
  var url = 'https://api.github.com/repos/' + REPO_OWNER + '/' + REPO_NAME + '/contents/' + FILE_PATH;
  var res = UrlFetchApp.fetch(url, {
    method: 'put',
    contentType: 'application/json',
    headers: githubHeaders_(),
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  if (code < 200 || code >= 300) throw new Error('GitHub PUT ' + code + ': ' + res.getContentText());
  return ensureDoc_(doc);
}

function withDoc_(mutator, message) {
  var pack = readDoc_();
  var doc = ensureDoc_(pack.doc);
  mutator(doc);
  return writeDoc_(doc, pack.sha, message);
}

function normChave_(valor) {
  var c = String(valor || '').replace(/\s+/g, '').toUpperCase();
  if (!/^ALN-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(c)) return '';
  return c;
}

function syncLists_(doc) {
  var bloqueadas = [];
  var revogadas = [];
  var mapa = doc.chaves || {};
  Object.keys(mapa).forEach(function (chave) {
    var item = mapa[chave] || {};
    var st = String(item.status || '').toLowerCase();
    if (st === 'bloqueada') bloqueadas.push(chave);
    if (st === 'transferida' || st === 'excluida' || st === 'revogada') revogadas.push(chave);
  });
  bloqueadas.sort();
  revogadas.sort();
  doc.bloqueadas = bloqueadas;
  doc.revogadas = revogadas;
}

function formatBr_(iso) {
  if (!iso) return '-';
  var d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return Utilities.formatDate(d, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
}

function apiLoad(adminKey) {
  assertAdmin_(adminKey);
  var pack = readDoc_();
  var doc = ensureDoc_(pack.doc);
  var lista = [];
  Object.keys(doc.chaves || {}).sort().forEach(function (chave) {
    var item = doc.chaves[chave] || {};
    lista.push({
      chave: chave,
      cliente: item.cliente || '',
      plano: item.plano || '',
      status: item.status || 'ativa',
      motivo: item.motivo || '',
      atualizadoEm: item.atualizadoEm || '',
      atualizadoEmBr: formatBr_(item.atualizadoEm || doc.atualizadoEm)
    });
  });
  return {
    ok: true,
    atualizadoEm: doc.atualizadoEm,
    atualizadoEmBr: formatBr_(doc.atualizadoEm),
    github_file: REPO_OWNER + '/' + REPO_NAME + '/' + FILE_PATH,
    raw_url: 'https://raw.githubusercontent.com/' + REPO_OWNER + '/' + REPO_NAME + '/main/' + FILE_PATH,
    lista: lista,
    bloqueadas: doc.bloqueadas || [],
    revogadas: doc.revogadas || []
  };
}

function gerarChaveAln_() {
  var alfa = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var corpo = '';
  for (var i = 0; i < 8; i++) {
    corpo += alfa.charAt(Math.floor(Math.random() * alfa.length));
  }
  return 'ALN-' + corpo.slice(0, 4) + '-' + corpo.slice(4);
}

function apiGerar(adminKey, cliente, plano) {
  assertAdmin_(adminKey);
  var nome = String(cliente || '').trim().slice(0, 80);
  if (nome.length < 2) throw new Error('Informe o nome do lojista');
  var p = String(plano || 'vitalicia').toLowerCase();
  if (p !== 'mensal' && p !== 'anual' && p !== 'vitalicia') p = 'vitalicia';
  var gerada = '';
  withDoc_(function (doc) {
    var tentativas = 0;
    do {
      gerada = gerarChaveAln_();
      tentativas++;
    } while (doc.chaves[gerada] && tentativas < 8);
    if (doc.chaves[gerada]) throw new Error('Não foi possível gerar. Tente de novo.');
    doc.chaves[gerada] = {
      cliente: nome,
      plano: p,
      status: 'ativa',
      motivo: '',
      origem: 'painel-remoto',
      atualizadoEm: new Date().toISOString()
    };
    syncLists_(doc);
  }, 'pdv: gerar ' + gerada);
  var data = apiLoad(adminKey);
  data.chaveGerada = gerada;
  return data;
}

function apiRegistrar(adminKey, chave, cliente, plano) {
  assertAdmin_(adminKey);
  var c = normChave_(chave);
  if (!c) throw new Error('Chave inválida. Use ALN-XXXX-XXXX');
  var nome = String(cliente || '').trim().slice(0, 80);
  if (nome.length < 2) throw new Error('Informe o nome do lojista');
  var p = String(plano || 'vitalicia').toLowerCase();
  if (p !== 'mensal' && p !== 'anual' && p !== 'vitalicia') p = 'vitalicia';
  withDoc_(function (doc) {
    var atual = doc.chaves[c] || {};
    doc.chaves[c] = {
      cliente: nome,
      plano: p,
      status: atual.status === 'bloqueada' ? 'bloqueada' : 'ativa',
      motivo: atual.motivo || '',
      origem: atual.origem || 'manual',
      atualizadoEm: new Date().toISOString()
    };
    syncLists_(doc);
  }, 'pdv: registrar ' + c);
  return apiLoad(adminKey);
}

function apiBloquear(adminKey, chave, motivo) {
  assertAdmin_(adminKey);
  var c = normChave_(chave);
  if (!c) throw new Error('Chave inválida');
  var m = String(motivo || 'Bloqueada por clone ou revenda').trim().slice(0, 160);
  withDoc_(function (doc) {
    var item = doc.chaves[c] || { cliente: '', plano: 'vitalicia' };
    item.status = 'bloqueada';
    item.motivo = m;
    item.atualizadoEm = new Date().toISOString();
    doc.chaves[c] = item;
    syncLists_(doc);
  }, 'pdv: bloquear ' + c);
  return apiLoad(adminKey);
}

function apiDesbloquear(adminKey, chave) {
  assertAdmin_(adminKey);
  var c = normChave_(chave);
  if (!c) throw new Error('Chave inválida');
  withDoc_(function (doc) {
    var item = doc.chaves[c];
    if (!item) throw new Error('Chave não encontrada na lista');
    item.status = 'ativa';
    item.motivo = '';
    item.atualizadoEm = new Date().toISOString();
    doc.chaves[c] = item;
    syncLists_(doc);
  }, 'pdv: desbloquear ' + c);
  return apiLoad(adminKey);
}

function apiTransferir(adminKey, chave) {
  assertAdmin_(adminKey);
  var c = normChave_(chave);
  if (!c) throw new Error('Chave inválida');
  withDoc_(function (doc) {
    var item = doc.chaves[c] || { cliente: '', plano: 'vitalicia' };
    item.status = 'transferida';
    item.motivo = 'Transferida — PCs desvinculados';
    item.atualizadoEm = new Date().toISOString();
    doc.chaves[c] = item;
    syncLists_(doc);
  }, 'pdv: transferir ' + c);
  return apiLoad(adminKey);
}

function apiExcluir(adminKey, chave) {
  assertAdmin_(adminKey);
  var c = normChave_(chave);
  if (!c) throw new Error('Chave inválida');
  withDoc_(function (doc) {
    if (doc.chaves[c]) {
      doc.chaves[c].status = 'excluida';
      doc.chaves[c].motivo = 'Excluída no painel';
      doc.chaves[c].atualizadoEm = new Date().toISOString();
    } else {
      doc.chaves[c] = {
        cliente: '',
        plano: '',
        status: 'excluida',
        motivo: 'Excluída no painel',
        atualizadoEm: new Date().toISOString()
      };
    }
    syncLists_(doc);
  }, 'pdv: excluir ' + c);
  return apiLoad(adminKey);
}

function buildAdminHtml_(adminKey) {
  var keyJson = JSON.stringify(String(adminKey || ''));
  return '' +
'<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">' +
'<meta name="viewport" content="width=device-width,initial-scale=1">' +
'<title>SISTEMAS A.L.N — Lojistas</title>' +
'<style>' +
'*{box-sizing:border-box}body{margin:0;font-family:Segoe UI,sans-serif;background:#0f1115;color:#eee}' +
'header{padding:18px 20px;border-bottom:1px solid #2a2f3a}' +
'h1{margin:0;color:#FF7A00;font-size:22px}p.lead{margin:8px 0 0;color:#9aa3b2;font-size:13px;line-height:1.45}' +
'.ok{display:inline-block;margin-top:10px;padding:8px 12px;border-radius:10px;background:#143d2a;color:#7dffa6;font-size:12px}' +
'main{padding:18px 20px 40px;max-width:980px;margin:0 auto}' +
'label{display:block;margin:0 0 6px;font-size:12px;color:#9aa3b2;font-weight:700}' +
'input,select{width:100%;height:44px;border-radius:10px;border:1px solid #333846;background:#171a21;color:#fff;padding:0 12px;font:600 14px Segoe UI,sans-serif}' +
'.row{display:grid;gap:10px;grid-template-columns:1fr;margin-bottom:12px}' +
'@media(min-width:720px){.row.two{grid-template-columns:1.2fr .8fr}.row.three{grid-template-columns:1fr 1fr 1fr}}' +
'.btns{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 18px}' +
'button{border:0;border-radius:10px;padding:11px 14px;font:800 12px Segoe UI,sans-serif;cursor:pointer}' +
'.laranja{background:#FF7A00;color:#111}.vermelho{background:#E53935;color:#fff}.cinza{background:#2a2f3a;color:#eee}.verde{background:#1DB954;color:#fff}' +
'button:disabled{opacity:.45;cursor:default}' +
'.sec{margin-top:18px;padding-top:14px;border-top:1px solid #2a2f3a}' +
'.sec h2{margin:0 0 10px;font-size:15px;color:#FF7A00}' +
'.card{background:#171a21;border:1px solid #2a2f3a;border-radius:12px;padding:12px;margin-bottom:8px}' +
'.meta{color:#9aa3b2;font-size:12px;margin-top:4px}' +
'.badge{display:inline-block;padding:3px 8px;border-radius:999px;font-size:11px;font-weight:800;margin-left:6px}' +
'.ativa{background:#143d2a;color:#7dffa6}.bloqueada{background:#3d1414;color:#ff8e8e}.transferida,.excluida,.revogada{background:#3d2f14;color:#ffd27d}' +
'.err{color:#ff8e8e;font-size:13px;min-height:18px}' +
'</style></head><body>' +
'<header><h1>SISTEMAS A.L.N — Lojistas</h1>' +
'<p class="lead">Painel remoto + GitHub (estilo ROTA PRIME). ' +
'Preencha o <b>nome</b> e o <b>plano</b> e clique em <b>+ GERAR CHAVE</b>. ' +
'Depois use Bloquear / Transferir / Excluir. O PDV lê <code>license/controle_pdv.json</code>.</p>' +
'<div class="ok" id="status">Carregando…</div></header>' +
'<main>' +
'<div class="row two">' +
'<div><label>Chave ALN (gerada ou colada)</label><input id="chave" placeholder="Clique em GERAR ou cole ALN-XXXX-XXXX" autocomplete="off"></div>' +
'<div><label>Plano</label><select id="plano"><option value="vitalicia">Vitalício</option><option value="anual">Anual</option><option value="mensal">Mensal</option></select></div>' +
'</div>' +
'<div class="row"><div><label>Nome do lojista</label><input id="cliente" placeholder="Ex.: Padaria do João"></div></div>' +
'<div class="row"><div><label>Motivo (bloqueio)</label><input id="motivo" placeholder="Revenda / clone / falta de pagamento"></div></div>' +
'<div class="btns">' +
'<button class="laranja" onclick="gerar()">+ GERAR CHAVE</button>' +
'<button class="laranja" onclick="registrar()">Registrar / atualizar</button>' +
'<button class="laranja" onclick="bloquear()">Bloquear</button>' +
'<button class="verde" onclick="desbloquear()">Desbloquear</button>' +
'<button class="laranja" onclick="transferir()">Transferir (desvincular PCs)</button>' +
'<button class="vermelho" onclick="excluir()">Excluir</button>' +
'<button class="cinza" onclick="atualizar()">Atualizar listas</button>' +
'</div>' +
'<div class="ok" id="gerada" style="display:none;margin-bottom:12px"></div>' +
'<div class="err" id="erro"></div>' +
'<div class="sec"><h2>Lojistas (<span id="nTotal">0</span>)</h2><div id="lista"></div></div>' +
'<div class="sec"><h2>Bloqueadas (<span id="nBloq">0</span>)</h2><div id="listaBloq"></div></div>' +
'<div class="sec"><h2>Revogadas / transferidas / excluídas (<span id="nRev">0</span>)</h2><div id="listaRev"></div></div>' +
'</main>' +
'<script>' +
'var ADMIN_KEY=' + keyJson + ';' +
'function $(id){return document.getElementById(id)}' +
'function setErr(t){$("erro").textContent=t||""}' +
'function busy(on){document.querySelectorAll("button").forEach(function(b){b.disabled=!!on})}' +
'function badge(st){var s=String(st||"ativa").toLowerCase();return \'<span class="badge \'+s+\'">\'+s+\'</span>\'}' +
'function card(item){' +
'  return \'<div class="card"><div><b>\'+item.chave+\'</b>\'+badge(item.status)+\'</div>\'+' +
'  \'<div class="meta">\'+(item.cliente||"-")+\' · \'+(item.plano||"-")+\' · \'+ (item.atualizadoEmBr||"-") +' +
'  (item.motivo?(" · "+item.motivo):"")+\'</div></div>\';' +
'}' +
'function render(data){' +
'  $("status").textContent="Atualizado · "+(data.atualizadoEmBr||"-")+" · "+(data.github_file||"");' +
'  var lista=data.lista||[]; $("nTotal").textContent=lista.length;' +
'  $("lista").innerHTML=lista.length?lista.map(card).join(""):\'<div class="meta">Nenhum lojista registrado.</div>\';' +
'  var bloq=data.bloqueadas||[]; $("nBloq").textContent=bloq.length;' +
'  $("listaBloq").innerHTML=bloq.length?bloq.map(function(c){return \'<div class="card"><b>\'+c+\'</b></div>\'}).join(""):\'<div class="meta">Nenhuma.</div>\';' +
'  var rev=data.revogadas||[]; $("nRev").textContent=rev.length;' +
'  $("listaRev").innerHTML=rev.length?rev.map(function(c){return \'<div class="card"><b>\'+c+\'</b></div>\'}).join(""):\'<div class="meta">Nenhuma.</div>\';' +
'}' +
'function run(name, args, after){' +
'  setErr(""); busy(true); $("gerada").style.display="none";' +
'  google.script.run.withSuccessHandler(function(data){busy(false);render(data); if(after) after(data);}).withFailureHandler(function(err){busy(false);setErr(String(err&&err.message||err))})[name].apply(null,args);' +
'}' +
'function atualizar(){run("apiLoad",[ADMIN_KEY])}' +
'function gerar(){run("apiGerar",[ADMIN_KEY,$("cliente").value,$("plano").value],function(data){ if(data&&data.chaveGerada){ $("chave").value=data.chaveGerada; $("gerada").style.display="inline-block"; $("gerada").textContent="Chave gerada: "+data.chaveGerada+" (copie e envie ao lojista)"; } })}' +
'function registrar(){run("apiRegistrar",[ADMIN_KEY,$("chave").value,$("cliente").value,$("plano").value])}' +
'function bloquear(){run("apiBloquear",[ADMIN_KEY,$("chave").value,$("motivo").value||"Bloqueada por clone ou revenda"])}' +
'function desbloquear(){run("apiDesbloquear",[ADMIN_KEY,$("chave").value])}' +
'function transferir(){if(!confirm("Transferir desvincula os PCs desta chave. Continuar?"))return;run("apiTransferir",[ADMIN_KEY,$("chave").value])}' +
'function excluir(){if(!confirm("Excluir esta chave da lista remota?"))return;run("apiExcluir",[ADMIN_KEY,$("chave").value])}' +
'atualizar();' +
'setInterval(atualizar,90000);' +
'</script></body></html>';
}
