"use strict";
const examples={
 hello:'# Your first Ebbloop program\nlet name = "Ebbloop"\nprint("Hello, " + name)\nprint(2 + 3 * 4)\n',
 csv:'# Paid orders from an inline CSV\nlet rows = csvDecode("Estado,Importe\\npagado,15\\npendiente,20\\npagado,29\\npagado,30")\nlet paid = filter(slice(rows, 1, len(rows)), fn(row) { row[0] == "pagado" })\nlet total = sum(for row in paid { parseInt(row[1]) })\nprint("Pagados: " + toText(len(paid)))\nprint("Total: " + toText(total) + " EUR")\n',
 functions:'fn factorial(n: Int) -> Int {\n    return if n < 2 { 1 } else { n * factorial(n - 1) }\n}\n\nprint(factorial(6))\n',
 collections:'fn prices(items: Dict[List[Int]]) -> List[Int] {\n    for price in items["games"] { price * 2 }\n}\nlet catalog = dict { "games": [5, 12, 20] }\nprint(jsonEncode(prices(catalog)))\n'
,
 bot:'let value = "!ping"\nprint(if value == "!ping" {"pong"} else {"ignored"})\n',
 drawing:'let value = 5\nlet rows = for y in range(0,value) { if y == 2 {"#####"} else {"  #  "} }\nfor row in rows { print(row) }\n',
 named:"fn invoice(quantity:Int,price:Int,discount:Int=0)->Int {quantity*price-discount}\nprint(invoice(price:12,quantity:4,discount:5))\n",
 mailbox:"let q=channelOf([10],4)\nlet (filled,accepted)=channelSendAll(q,[20,30])\nlet (rest,items)=channelReceiveUpTo(filled,2)\nprint(jsonEncode(items))\nprint(channelSize(q))\n",
 frame:"print(mediaFrameConvert(24000,24000,1001,30000,1001,\"halfEven\"))\n",
 rational:"print(jsonEncode(ratioReduce(-48000,30000)))\n",
 sliding:"let times=[9,10,11,15,16]\nprint(jsonEncode(integerWindowCounts(times,3)))\n",
 mutual:"let decide=mutual {\n fn predicate(n:Int)->Bool{if n==0{true}else{score(n-1,\"x\")>0}}\n fn score(n:Int,label:String)->Int{if n==0{textLength(label)}else{if predicate(n-1){2}else{0}}}\n in predicate\n}\nprint(jsonEncode([decide(1),decide(2)]))\n"
};
const $=id=>document.getElementById(id);
const assetBase=new URL(".",document.currentScript.src);
const buildID=assetBase.pathname.match(/\/assets\/([0-9a-f]{64})\/$/)?.[1];
let offlineState="checking";
function offlineLabel(){const labels={checking:["Preparando acceso sin conexión…","Preparing offline access…"],ready:["Disponible sin conexión","Available offline"],unavailable:["Acceso sin conexión no disponible","Offline access unavailable"],updateFailed:["Disponible sin conexión · actualización fallida; se conserva esta versión.","Available offline · update failed; keeping this version."],update:["Actualización lista: cierra las pestañas de Playground y vuelve a abrirlo.","Update ready: close Playground tabs and reopen."]};text($("offlineStatus"),...labels[offlineState]);}
function setOfflineState(state){offlineState=state;offlineLabel();}
async function probeOffline(goodState="ready"){if(!buildID||!navigator.serviceWorker?.controller){setOfflineState("unavailable");return;}const channel=new MessageChannel();const timer=setTimeout(()=>{channel.port1.close();setOfflineState("unavailable");},2000);channel.port1.onmessage=({data})=>{clearTimeout(timer);channel.port1.close();setOfflineState(data?.ready&&data.version===buildID?goodState:"unavailable");};navigator.serviceWorker.controller.postMessage({type:"offline-status",version:buildID},[channel.port2]);}
async function setupOffline(){if(!buildID||!navigator.serviceWorker){setOfflineState("unavailable");return;}try{navigator.serviceWorker.addEventListener("controllerchange",()=>probeOffline());const scope=new URL("../../",assetBase);const existing=await navigator.serviceWorker.getRegistration(scope);const registration=existing?.scope===scope.href?existing:await navigator.serviceWorker.register(new URL("sw.js",scope),{updateViaCache:"none"});const observe=()=>{const installing=registration.installing;if(installing)installing.addEventListener("statechange",()=>{if(installing.state==="redundant"){if(navigator.serviceWorker.controller)probeOffline("updateFailed");else setOfflineState("unavailable");}if(installing.state==="installed"&&navigator.serviceWorker.controller)setOfflineState("update");});};registration.addEventListener("updatefound",observe);observe();if(existing===registration&&navigator.onLine)registration.update().catch(()=>{});if(registration.waiting&&navigator.serviceWorker.controller){setOfflineState("update");return;}if(navigator.serviceWorker.controller)await probeOffline();else if(!registration.installing&&!registration.active)setOfflineState("unavailable"); }catch{if(navigator.serviceWorker?.controller)await probeOffline();else setOfflineState("unavailable");}}
let runtimeVersion="";
function validRuntimeVersion(v){return typeof v==="string"&&/^v(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})(-alpha(?:\.(0|[1-9][0-9]{0,5}))?)?$/.test(v);}
let lang="es",worker=null,ready=false,active=false,timer=null,seq=0,revision=0,submitted=0,issue=null,lastValue="",resultState="ready",started=0,snapshot=null;
try{lang=localStorage.getItem("ebbloop-language")==="en"?"en":"es";}catch{}
const tr=(a,b)=>lang==="es"?a:b;
const code=$("code"),output=$("output"),run=$("run"),stop=$("stop"),status=$("runtimeStatus");
const modules=new Map();let moduleActive="",moduleRevision=0;const moduleSource=$("moduleSource");
function text(el,es,en){el.textContent=tr(es,en);}
function updateStatus(state){status.dataset.state=state;text(status.querySelector("span"),...({loading:["Preparando motor…","Loading engine…"],ready:["Motor listo · "+runtimeVersion,"Engine ready · "+runtimeVersion],error:["Motor no disponible","Engine unavailable"]}[state]));}
const labels={ready:["Listo · Pulsa Ejecutar","Ready · Press Run"],running:["Ejecutando…","Running…"],passed:["Ejecución correcta","Execution succeeded"],failed:["No se pudo ejecutar","Execution failed"],changed:["Código modificado · Ejecuta de nuevo","Code changed · Run again"],cancelled:["Ejecución cancelada","Execution cancelled"],timeout:["Límite alcanzado","Limit reached"],copied:["Código copiado","Code copied"],copy:["Pulsa Ctrl+C","Press Ctrl+C"]};
const kinds={syntax:["Error de sintaxis","Syntax error"],semantic:["Error de tipos o nombres","Type or name error"],runtime:["Error de ejecución","Runtime error"],import:["Importación no disponible · Revisa los módulos locales","Import unavailable · Check local modules"],host:["Función de escritorio · Disponible en Studio","Desktop feature · Available in Studio"],input:["Entrada no válida","Invalid input"],timeout:["Tiempo agotado","Time limit"],cancelled:["Cancelado","Cancelled"],internal:["Error del motor","Engine error"]};
function result(s){resultState=s;text($("resultStatus"),...labels[s]);}
function snapshotUI(){const time=$("resultTime"),download=$("downloadResult");time.hidden=download.hidden=!snapshot;time.textContent=snapshot?`${snapshot.elapsedMs} ms · ${tr("respuesta","response")}`:"";}
function clearSnapshot(){snapshot=null;snapshotUI();}
$("downloadResult").addEventListener("click",()=>{if(!snapshot||snapshot.revision!==revision||active)return;const data={format:"ebbloop-playground-result-v1",elapsedMs:snapshot.elapsedMs,result:snapshot.result};const href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+"\n"],{type:"application/json"}));const a=document.createElement("a");a.href=href;a.download="ebbloop-result.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);});
function diagnostic(){const box=$("diagnostic"),jump=$("jump"),kind=$("diagnosticKind");box.hidden=!issue;jump.hidden=true;code.setAttribute("aria-invalid","false");moduleSource.setAttribute("aria-invalid","false");if(!issue){kind.textContent="";return;}let message=tr(...(kinds[issue.kind]||kinds.internal));if(position(issue)!==null){jump.hidden=false;if(issue.file&&issue.file!=="main.ebb"){if(issue.file===moduleActive)moduleSource.setAttribute("aria-invalid","true");}else code.setAttribute("aria-invalid","true");const location=tr(`Línea ${issue.line}, columna ${issue.column}`,`Line ${issue.line}, column ${issue.column}`);message+=` · ${issue.file?issue.file+" · ":""}${location}`;jump.textContent=issue.file&&issue.file!=="main.ebb"?tr(`Ir a ${issue.file}:${issue.line}`,`Go to ${issue.file}:${issue.line}`):tr(`Ir a línea ${issue.line}, columna ${issue.column}`,`Go to line ${issue.line}, column ${issue.column}`);}kind.textContent=message;}
// Go positions count Unicode code points; textarea offsets count UTF-16 units.
function position(d){if(!d||d.revision!==revision||!Number.isInteger(d.line)||!Number.isInteger(d.column)||d.line<1||d.column<1)return null;const source=d.file&&d.file!=="main.ebb"?modules.get(d.file):code.value;if(typeof source!=="string")return null;const rows=source.split("\n");if(d.line>rows.length)return null;let offset=0;for(let i=0;i<d.line-1;i++)offset+=rows[i].length+1;let row=rows[d.line-1];if(d.line===1&&row.startsWith("\uFEFF")){offset++;row=row.slice(1);}const chars=Array.from(row);if(d.column>chars.length+1)return null;for(let i=0;i<d.column-1;i++)offset+=chars[i].length;return [offset,offset+(chars[d.column-1]?.length||0)];}
$("jump").addEventListener("click",()=>{const p=position(issue);if(!p)return;let target=code;if(issue.file&&issue.file!=="main.ebb"){moduleActive=issue.file;renderModules();diagnostic();target=moduleSource;}target.focus();target.setSelectionRange(...p);const h=parseFloat(getComputedStyle(target).lineHeight);target.scrollTop=Math.max(0,(issue.line-2)*h);if(target===code)$("numbers").scrollTop=code.scrollTop;});
// Local literal search is bounded by the same source and project byte limits
// as execution. Normalize CRLF for textarea offsets; labels count code points.
function searchProjectSources(sources,query){
 const report={matches:[],limited:false,invalid:false};
 if(typeof query!=="string"||Array.from(query).length>128||/[\r\n]/.test(query)){report.invalid=true;return report;}
 if(!query)return report;
 let size=0;
 for(const [,source] of sources){
  if(typeof source!=="string"||source.length>8192){report.invalid=true;return report;}
  const bytes=new TextEncoder().encode(source).length;
  size+=bytes;
  if(bytes>8192||size>32768){report.invalid=true;return report;}
 }
 for(const [file,original] of sources){
  const source=original.replace(/\r\n?/g,"\n");
  for(let at=source.indexOf(query);at>=0;at=source.indexOf(query,at+query.length)){
   if(report.matches.length===100){report.limited=true;return report;}
   const lines=source.slice(0,at).split("\n");
   const column=Array.from(lines[lines.length-1]).length+1;
   report.matches.push({file,line:lines.length,column,start:at,end:at+query.length});
  }
 }
 return report;
}
function renderProjectSearch(){
 const input=$("projectSearch"),list=$("projectSearchResults"),state=$("projectSearchState");
 const query=input.value, stamp=revision;
 list.replaceChildren();list.hidden=true;list.setAttribute("aria-label",tr("Coincidencias","Matches"));
 if(!query){text(state,"Escribe texto para buscar en el proyecto.","Enter text to search the project.");return;}
 const files=[["main.ebb",code.value],...[...modules.keys()].sort().map(name=>[name,modules.get(name)])];
 const report=searchProjectSources(files,query);
 if(report.invalid){text(state,"Búsqueda fuera de los límites de código o consulta.","Source or query exceeds search limits.");return;}
 const n=report.matches.length+(report.limited?"+":"");
 text(state,n+" coincidencias · distingue mayúsculas",n+" matches · case-sensitive");
 for(const match of report.matches){
  const item=document.createElement("li"),button=document.createElement("button");
  button.type="button";button.className="quiet";button.textContent=match.file+":"+match.line+":"+match.column;
  button.addEventListener("click",()=>{
   if(stamp!==revision||input.value!==query){renderProjectSearch();return;}
   let target=code;
   if(match.file!=="main.ebb"){
    if(!modules.has(match.file))return;
    moduleActive=match.file;renderModules();diagnostic();target=moduleSource;
   }
   if(target.value.slice(match.start,match.end)!==query){renderProjectSearch();return;}
   target.focus();target.setSelectionRange(match.start,match.end);
   const h=parseFloat(getComputedStyle(target).lineHeight);target.scrollTop=Math.max(0,(match.line-2)*h);
   if(target===code)$("numbers").scrollTop=code.scrollTop;
  });
  item.append(button);list.append(item);
 }
 list.hidden=report.matches.length===0;
}
$("projectSearch").disabled=false;
$("projectSearch").addEventListener("input",renderProjectSearch);
function changed(){if(code.value!==lastValue){lastValue=code.value;revision++;invalidateRegression();invalidateLibrary();invalidateOutline();renderProjectSearch();resetShare();issue=null;diagnostic();clearSnapshot();log("›");result("changed");if(activeLesson)setLessonState("pending");}sync();renderModuleStatus();formatButtons();}
function locale(){
 document.documentElement.lang=lang;$("language").textContent=lang==="es"?"EN":"ES";$("language").setAttribute("aria-label",tr("Cambiar a inglés","Switch to Spanish"));code.setAttribute("aria-label",tr("Código Ebbloop","Ebbloop code"));$("editorScale").setAttribute("aria-label",tr("Tamaño del código","Code size"));$("examples").setAttribute("aria-label",tr("Ejemplos","Examples"));$("shareText").setAttribute("aria-label",tr("Enlace de código","Code link"));
 for(const el of document.querySelectorAll("[data-es]")){let t=el.dataset[lang];if(t.includes("<br>")){const parts=t.split("<br>");el.replaceChildren(document.createTextNode(parts[0]),document.createElement("br"),document.createTextNode(parts[1]));}else el.textContent=t;}
 $("examples").options[0].textContent=tr("Hola, Ebbloop","Hello, Ebbloop");
 $("examples").options[2].textContent=tr("Funciones","Functions");
 $("examples").options[3].textContent=tr("Colecciones","Collections");$("examples").options[4].textContent=tr("Bot simulado","Simulated bot");$("examples").options[5].textContent=tr("Dibujo de texto","Text drawing");renderLesson();updateStatus(ready?"ready":status.dataset.state||"loading");result(resultState);diagnostic();snapshotUI();offlineLabel();dataLabel();metricsLabel();renderModuleStatus();renderProjectSearch();refreshLibrary(false);refreshRegression(false);renderRegressionReport();
}
function sync(){const n=Math.min(8193,code.value.split("\n").length);$("numbers").textContent=Array.from({length:n},(_,i)=>i+1).join("\n");$("numbers").scrollTop=code.scrollTop;$("counter").textContent=new TextEncoder().encode(code.value).length+" / 8192 bytes";}
const lessons={
 total:{starter:'let prices = [15,29,30]\n# Print the total\nprint(0)\n',goal:["Imprime el total de los tres pedidos: 74.","Print the total of the three orders: 74."],expected:["74"]},
 double:{starter:'fn double(n: Int) -> Int { n }\n# Return twice the input\nprint(double(21))\n',goal:["Haz que la salida sea 42.","Make the output 42."],expected:["42"]},
 named:{"starter": "fn invoice(quantity:Int,price:Int,discount:Int=0)->Int{quantity*price-discount}\nprint(invoice(price:12,quantity:4,discount:0))\n", "goal": ["Usa un descuento de 5 para obtener 43.", "Apply a discount of 5 to obtain 43."], "expected": ["43"]},
 mailbox:{"starter": "let q=channelOf([10],4)\nlet (filled,accepted)=channelSendAll(q,[20,30])\nlet (rest,items)=channelReceiveUpTo(filled,1)\nprint(jsonEncode(items))\nprint(channelSize(q))\n", "goal": ["Recibe dos mensajes en orden y conserva el tamaño original: [10,20] y 1.", "Receive two messages in order and keep the original size: [10,20] and 1."], "expected": ["[10,20]", "1"]},
 frame:{"starter": "print(mediaFrameAtUs(0,30000,1001,\"floor\"))\n", "goal": ["Convierte 1 001 000 microsegundos a fotogramas de 30000/1001 fps. El resultado debe ser 30.", "Convert 1,001,000 microseconds to frames at 30000/1001 fps. The result should be 30."], "expected": ["30"]},
 rational:{"starter": "print(jsonEncode(ratioReduce(-48000,24000)))\n", "goal": ["Simplifica -48000/30000. Debe quedar numerador -8 y denominador 5.", "Reduce -48000/30000. The numerator must be -8 and denominator 5."], "expected": ["{\"numerator\":-8,\"denominator\":5}"]},
 sliding:{"starter": "let times=[9,10,11,15,16]\nprint(jsonEncode(integerWindowCounts(times,1)))\n", "goal": ["Cambia el ancho de ventana a 3. La salida debe ser [1,2,3,1,2].", "Set the window width to 3. The output must be [1,2,3,1,2]."], "expected": ["[1,2,3,1,2]"]},
 mutual:{"starter": "let decide=mutual {\n fn predicate(n:Int)->Bool{if n==0{true}else{score(n-1,\"x\")>0}}\n fn score(n:Int,label:String)->Int{if n==0{0}else{if predicate(n-1){2}else{0}}}\n in predicate\n}\nprint(jsonEncode([decide(1),decide(2)]))\n", "goal": ["En score, devuelve textLength(label) cuando n sea 0. La salida debe ser [true,true].", "In score, return textLength(label) when n is 0. Output must be [true,true]."], "expected": ["[true,true]"]},projection: {"starter": "let config=record{host:\"local\",port:8080,enabled:true}\nprint(jsonEncode(recordPick(config,[\"host\",\"port\"])))", "goal": ["Conserva únicamente host y enabled. No incluyas port.", "Keep only host and enabled. Do not include port."], "expected": ["{\"host\":\"local\",\"enabled\":true}"]},
windowPage: {"starter": "let r=integerWindowSummaryPage([2,4,8,16],2,1,record{partial:false,offset:0,count:1})\nprint(r.items[0].total)", "goal": ["Revisa la segunda ventana de dos elementos. Su total debe ser 12.", "Review the second two-item window. Its total must be 12."], "expected": ["12"]},
cohorts: {"starter": "let r=compositeKeyCohorts([[\"a\"],[\"a\"],[\"b\"]],[0],3)\nprint(r.atRiskRows)", "goal": ["Con umbral 2 detecta una única fila en un grupo pequeño. Son datos ficticios.", "Use threshold 2 to find one row in a small group. These are synthetic data."], "expected": ["1"]},
ranking: {"starter": "let r=binaryScoreRankingMilli([true,false],[500,500])\nprint(jsonEncode(r.aucMilli))", "goal": ["Asigna mayor puntuación a la muestra positiva. AUC debe ser 1000.", "Assign a higher score to the positive sample. AUC must be 1000."], "expected": ["1000"]},
reservations: {"starter": "let s=[record{sku:\"board\",onHand:8,reserved:2,safety:0}]\nlet q=[record{id:\"a\",sku:\"board\",quantity:3,priority:1},record{id:\"b\",sku:\"board\",quantity:3,priority:2}]\nprint(inventoryReservationQueue(s,q).taken)", "goal": ["Protege dos unidades de seguridad. Se asignarán cuatro unidades.", "Protect two units as safety stock. Four units will be allocated."], "expected": ["4"]},
weighted: {"starter": "print(jsonEncode(weightedTicketIndices([2,0,3,1],[2,0,0],false)))", "goal": ["Activa selección sin repetición. Obtén [2,0,3] con los tickets dados.", "Enable selection without replacement. Get [2,0,3] with the supplied tickets."], "expected": ["[2,0,3]"]},
contrast: {"starter": "let black=record{r:0,g:0,b:0}\nlet other=record{r:0,g:0,b:0}\nprint(srgbContrastMilli(black,other))", "goal": ["Cambia el segundo color a blanco. La relación debe ser 21000 milésimas.", "Change the second color to white. The ratio must be 21000 milli-units."], "expected": ["21000"]},
phase: {"starter": "let r=stereoPhasePCM16([100,100,100,100])\nprint(r.monoRMS)", "goal": ["Invierte el canal derecho de estas muestras numéricas. RMS mono debe ser 0.", "Invert the right channel of these numeric samples. Mono RMS must be 0."], "expected": ["0"]},
receipts: {"starter": "let r=progressReceiptLookup([record{id:\"event-1\",objective:\"wood\",amount:3,revisionBefore:0,added:2}],1,[\"wood\"],\"event-2\")\nprint(match r {some(x){x.added} none{0}})", "goal": ["Busca event-1 para recuperar el valor aplicado: 2.", "Look up event-1 to recover the applied value: 2."], "expected": ["2"]}
};
let activeLesson=null,lessonState="none";
const lessonLabels={none:["",""],pending:["Edita el código y ejecútalo para comprobar el resultado.","Edit and run your code to check the result."],passed:["¡Reto completado! Tu resultado es correcto.","Challenge complete! Your result is correct."],retry:["Todavía no coincide. Prueba otra solución.","Not quite. Try another solution."],error:["Corrige el error del programa y vuelve a ejecutar.","Fix the program error and run again."]};
function renderLesson(){const goal=$("lessonGoal");goal.hidden=!activeLesson;$("leaveLesson").hidden=!activeLesson;if(activeLesson)text(goal,...lessons[activeLesson].goal);else goal.textContent="";text($("lessonFeedback"),...lessonLabels[lessonState]);}
function setLessonState(state){lessonState=state;renderLesson();}
function lessonResult(r){if(!activeLesson)return;const expected=lessons[activeLesson].expected;setLessonState(r.status!=="ok"?"error":!r.truncated&&r.lines.length===expected.length&&r.lines.every((v,i)=>v===expected[i])?"passed":"retry");}
$("loadLesson").addEventListener("click",()=>{const id=$("lesson").value;if(!lessons[id])return;activeLesson=id;code.value=lessons[id].starter;changed();setLessonState("pending");code.focus();});
$("leaveLesson").addEventListener("click",()=>{activeLesson=null;setLessonState("none");$("loadLesson").focus();});
function loadExample(){activeLesson=null;setLessonState("none");code.value=examples[$("examples").value];changed();}
function log(message,err=false){output.textContent=message;output.classList.toggle("error",err);}
function busy(b){active=b;run.disabled=b||!ready;stop.hidden=!b;libraryButtons();regressionButtons();}
function init(){
 if(worker)worker.terminate();worker=null;ready=false;runtimeVersion="";busy(false);updateStatus("loading");clearTimeout(timer);
 try{if(typeof Worker!=="function"||typeof WebAssembly!=="object"||typeof WebAssembly.instantiate!=="function")throw Error("unsupported");worker=new Worker(new URL("worker.js",assetBase));}catch{updateStatus("error");issue=null;diagnostic();clearSnapshot();result("failed");log(tr("Este navegador no permite ejecutar WebAssembly. Puedes editar y descargar el código o usar Ebbloop Studio.","This browser cannot run WebAssembly. You can still edit and download your code or use Ebbloop Studio."),true);return;}const current=worker;
 clearTimeout(timer);timer=setTimeout(()=>{if(worker===current&&!ready){worker.terminate();updateStatus("error");issue=null;diagnostic();clearSnapshot();result("failed");log(tr("No se pudo cargar el intérprete. Recarga la página.","Could not load the interpreter. Reload the page."),true);}},25000);
 worker.onmessage=({data})=>{if(worker!==current)return;if(data.type==="ready"){clearTimeout(timer);if(!validRuntimeVersion(data.version)){current.terminate();ready=false;busy(false);updateStatus("error");result("failed");log(tr("Identidad del intérprete no válida.","Invalid interpreter identity."),true);return;}runtimeVersion=data.version;ready=true;busy(false);updateStatus("ready");return;}
 if(data.type==="result"&&data.id===seq&&active){clearTimeout(timer);busy(false);if(submitted!==revision){issue=null;diagnostic();log("›");result("changed");return;}const r=data.output;snapshot={revision,elapsedMs:Math.round(performance.now()-started),result:r};recordMetric(r.status==="ok"?"ok":"error",snapshot.elapsedMs);snapshotUI();lessonResult(r);if(r.status==="ok"){issue=null;diagnostic();log(r.lines.map(v=>"› "+v).join("\n")+(r.truncated?"\n…":""));result("passed");}else{issue={kind:r.kind,line:r.line,column:r.column,file:r.file,revision};diagnostic();log(r.error||"Error",true);result("failed");}return;}
 if(data.type==="fatal"){clearTimeout(timer);ready=false;busy(false);updateStatus("error");issue=null;diagnostic();clearSnapshot();result("failed");log(tr("Error del motor: ","Engine error: ")+data.error,true);}
 };worker.onerror=()=>{clearTimeout(timer);ready=false;busy(false);updateStatus("error");issue=null;diagnostic();clearSnapshot();result("failed");log(tr("No se pudo ejecutar el motor.","Engine error."),true);};
}
function execute(){if(!ready||active||regressionJob)return;const source=code.value;issue=null;diagnostic();clearSnapshot();if(new TextEncoder().encode(source).length>8192||!source.trim()){log(tr("Introduce entre 1 y 8192 bytes de código.","Enter between 1 and 8192 bytes of code."),true);result("failed");return;}if(modules.size&&([...modules.values()].some(s=>!s.trim()||moduleSize(s)>8192)||moduleSize(source)+[...modules.values()].reduce((n,s)=>n+moduleSize(s),0)>32768)){log(tr("Módulo vacío o proyecto fuera del límite de 32 KiB.","Empty module or project exceeds the 32 KiB limit."),true);result("failed");return;}submitted=revision;if(activeLesson)setLessonState("pending");started=performance.now();busy(true);result("running");log(tr("Ejecutando…","Running…"));const id=++seq;metricEligible=metricsConsentCurrent();worker.postMessage({type:"run",id,source,...(modules.size?{modules:JSON.stringify([...modules])}:{}),...(selectedData===null?{}:{input:selectedData})});timer=setTimeout(()=>{if(active&&seq===id){log(tr("Tiempo de ejecución agotado.","Execution timed out."),true);result("timeout");if(submitted===revision)recordMetric("timeout",Math.round(performance.now()-started));init();}},5000);}
const editorScale=$("editorScale");
const applyScale=()=>{const v=editorScale.value;if(!["100","125","150","200"].includes(v))return;document.querySelector(".workspace").setAttribute("data-code-scale",v);sync();};
editorScale.addEventListener("change",applyScale);
$("language").addEventListener("click",()=>{lang=lang==="es"?"en":"es";try{localStorage.setItem("ebbloop-language",lang);}catch{}locale();});
$("examples").addEventListener("change",loadExample);$("reset").addEventListener("click",loadExample);
$("copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(code.value);result("copied");}catch{code.select();result("copy");}});
code.addEventListener("input",changed);code.addEventListener("scroll",()=>{$("numbers").scrollTop=code.scrollTop;});code.addEventListener("keydown",ev=>{if((ev.ctrlKey||ev.metaKey)&&ev.key==="Enter"){ev.preventDefault();execute();}});
run.addEventListener("click",execute);stop.addEventListener("click",()=>{if(active){clearTimeout(timer);log(tr("Ejecución cancelada.","Execution cancelled."));issue=null;diagnostic();result("cancelled");if(submitted===revision)recordMetric("cancelled",Math.round(performance.now()-started));init();}});
let metricEligible=false;
const metricsKey="ebbloop-opt-in-aggregate-v1";
const freshMetrics=()=>({format:"ebbloop-local-metrics-v1",ok:0,error:0,timeout:0,cancelled:0,fast:0,slow:0});
function readMetrics(){try{
 const raw=localStorage.getItem(metricsKey);if(!raw||raw.length>512)return null;
 const v=JSON.parse(raw);const keys=["ok","error","timeout","cancelled","fast","slow"];
 if(!v||v.format!=="ebbloop-local-metrics-v1"||Object.keys(v).length!==7||keys.some(k=>!Number.isSafeInteger(v[k])||v[k]<0||v[k]>1000000))return null;
 if(v.ok+v.error+v.timeout+v.cancelled!==v.fast+v.slow||v.fast+v.slow>1000000)return null;
 return v;
 }catch{return null;}}
function metricsConsentCurrent(){return $("metricsConsent").checked&&readMetrics()!==null;}
function metricsLabel(){const v=readMetrics();$("metricsConsent").checked=v!==null;$("metricsExport").disabled=v===null;
 const total=v?v.ok+v.error+v.timeout+v.cancelled:0;
 text($("metricsState"),v?total+" ejecuciones · "+v.ok+" correctas · "+v.fast+" rápidas":"Desactivadas",v?total+" runs · "+v.ok+" successful · "+v.fast+" fast":"Disabled");}
function recordMetric(kind,elapsed){if(!metricEligible)return;metricEligible=false;const v=readMetrics();
 if(!v||!$("metricsConsent").checked||v.fast+v.slow>=1000000)return;
 v[kind]++;v[elapsed<250?"fast":"slow"]++;
 try{localStorage.setItem(metricsKey,JSON.stringify(v));}catch{}
 metricsLabel();
}
$("metricsConsent").addEventListener("change",()=>{metricEligible=false;
 try{if($("metricsConsent").checked){if(!readMetrics())localStorage.setItem(metricsKey,JSON.stringify(freshMetrics()));}else{localStorage.removeItem(metricsKey);}}catch{}
 metricsLabel();});
$("metricsClear").addEventListener("click",()=>{metricEligible=false;try{localStorage.removeItem(metricsKey);}catch{}metricsLabel();});
$("metricsExport").addEventListener("click",()=>{const v=readMetrics();if(!v)return;const href=URL.createObjectURL(new Blob([JSON.stringify(v,null,2)+"\n"],{type:"application/json"}));const a=document.createElement("a");a.href=href;a.download="ebbloop-local-metrics.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);});
window.addEventListener("storage",e=>{if(e.key===metricsKey||e.key===null){metricEligible=false;metricsLabel();}});
let selectedData=null,dataRevision=0,sourceRevision=0;
const draftKey="ebbloop-opt-in-source-draft-v1";
function validUnicode(str){if(typeof str!=="string")return false;for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){if(++i>=str.length)return false;const next=str.charCodeAt(i);if(next<0xdc00||next>0xdfff)return false;}else if(c>=0xdc00&&c<=0xdfff)return false;}return true;}
const encodeSource=str=>{if(!validUnicode(str))throw Error("unicode");const bytes=new TextEncoder().encode(str);if(bytes.length<1||bytes.length>8192||!str.trim())throw Error("size");return bytes;};
function resetShare(){$("shareConsent").checked=false;$("shareSource").disabled=true;$("shareText").hidden=true;$("shareText").value="";}
function localMessage(es,en){text($("localState"),es,en);}
function dataChanged(){revision++;invalidateRegression();invalidateLibrary();invalidateOutline();renderProjectSearch();issue=null;diagnostic();clearSnapshot();log("›");result("changed");formatButtons();}
function dataLabel(){text($("dataState"),selectedData===null?"Sin datos":new TextEncoder().encode(selectedData).length+" bytes · local",selectedData===null?"No data":new TextEncoder().encode(selectedData).length+" bytes · local");}
async function selectedText(file,limit){if(!file||file.size<1||file.size>limit)throw Error("size");const bytes=await file.arrayBuffer();if(bytes.byteLength>limit)throw Error("size");return new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
$("dataFile").addEventListener("change",async()=>{const token=++dataRevision;selectedData=null;$("dataFile").setAttribute("aria-invalid","false");dataChanged();dataLabel();const file=$("dataFile").files[0];try{if(!file||!/\.(csv|json)$/i.test(file.name))throw Error("extension");const value=await selectedText(file,4096);if(token!==dataRevision)return;selectedData=value;dataChanged();dataLabel();}catch{if(token!==dataRevision)return;$("dataFile").value="";$("dataFile").setAttribute("aria-invalid","true");localMessage("CSV/JSON UTF-8 de 1 a 4096 bytes requerido.","Choose a 1–4096 byte UTF-8 CSV/JSON.");}});
$("clearData").addEventListener("click",()=>{dataRevision++;selectedData=null;$("dataFile").value="";$("dataFile").setAttribute("aria-invalid","false");dataChanged();dataLabel();localMessage("Datos eliminados.","Data cleared.");});
$("sourceFile").addEventListener("change",()=>{sourceRevision++;});
$("loadSource").addEventListener("click",async()=>{const token=++sourceRevision, old=revision,file=$("sourceFile").files[0];try{if(!file||!/\.ebb$/i.test(file.name))throw Error("extension");const value=await selectedText(file,8192);encodeSource(value);if(token!==sourceRevision||old!==revision)return;code.value=value;changed();localMessage("Código cargado. No se ha ejecutado.","Code loaded. Not executed.");}catch{localMessage("Archivo .ebb UTF-8 no válido.","Invalid UTF-8 .ebb file.");}});
$("saveSource").addEventListener("click",()=>{try{encodeSource(code.value);const href=URL.createObjectURL(new Blob([code.value],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=href;a.download="main.ebb";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);localMessage("Código descargado.","Source downloaded.");}catch{localMessage("Código vacío o demasiado largo.","Empty or oversized source.");}});
$("saveDraft").addEventListener("click",()=>{try{encodeSource(code.value);localStorage.setItem(draftKey,code.value);localMessage("Borrador guardado en este navegador.","Draft saved in this browser.");}catch(error){if(error?.name==="QuotaExceededError"){localMessage("Almacenamiento lleno. Descarga el archivo .ebb para conservar tu código.","Storage is full. Download the .ebb file to keep your code.");}else{localMessage("No se pudo guardar el borrador. Puedes descargar el archivo .ebb.","Could not save draft. You can download the .ebb file.");}}});
$("restoreDraft").addEventListener("click",()=>{try{const value=localStorage.getItem(draftKey);if(value===null)throw Error("missing");encodeSource(value);code.value=value;changed();localMessage("Borrador recuperado, sin ejecutar.","Draft restored, not executed.");}catch{localMessage("No hay borrador válido.","No valid draft.");}});
$("clearDraft").addEventListener("click",()=>{try{localStorage.removeItem(draftKey);localMessage("Borrador eliminado.","Draft deleted.");}catch{localMessage("No se pudo borrar el borrador.","Could not delete draft.");}});
function linkPayload(str){const bytes=encodeSource(str);return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");}
function decodeLink(hash){if(hash.length>10930||!/^#ebb=[A-Za-z0-9_-]+$/.test(hash))throw Error("format");const token=hash.slice(5);const bytes=Uint8Array.from(atob(token.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));const value=new TextDecoder("utf-8",{fatal:true}).decode(bytes);encodeSource(value);if(linkPayload(value)!==token)throw Error("canonical");return value;}
$("shareConsent").addEventListener("change",()=>{$("shareSource").disabled=!$("shareConsent").checked;if(!$("shareConsent").checked){$("shareText").hidden=true;$("shareText").value="";}});
$("shareSource").addEventListener("click",async()=>{if(!$("shareConsent").checked)return;if(modules.size){localMessage("Los enlaces solo permiten main.ebb. Descarga los módulos por separado.","Links only support main.ebb. Download the modules separately.");return;}try{const source=code.value;if(/(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:password|api[_-]?key|token|secret)\s*[:=]\s*["'][^"']+)/i.test(source))throw Error("possible secret");const url=new URL(location.href);url.search="";url.hash="ebb="+linkPayload(source);$("shareText").value=url.href;$("shareText").hidden=false;try{await navigator.clipboard.writeText(url.href);localMessage("Enlace copiado. Revisa antes de enviarlo.","Link copied. Review before sending.");}catch{$("shareText").focus();$("shareText").select();localMessage("Copia el enlace seleccionado.","Copy the selected link.");}}catch{localMessage("Código inválido o posible secreto; no se creó el enlace.","Invalid source or possible secret; no link created.");}});
function updateLink(){$("loadLink").hidden=!location.hash.startsWith("#ebb=");}
$("loadLink").addEventListener("click",()=>{try{const value=decodeLink(location.hash);code.value=value;changed();history.replaceState(null,"",location.pathname+location.search);updateLink();localMessage("Código del enlace cargado. No se ha ejecutado.","Linked code loaded. Not executed.");}catch{localMessage("Enlace de código no válido.","Invalid code link.");}});
window.addEventListener("hashchange",updateLink);

const moduleSize=s=>new TextEncoder().encode(s).length;
function validModuleName(n){return /^[A-Za-z][A-Za-z0-9_-]{0,43}\.ebb$/.test(n)&&n.toLowerCase()!=="main.ebb";}
function renderModuleStatus(){const size=moduleSize(code.value)+[...modules.values()].reduce((n,s)=>n+moduleSize(s),0);text($("moduleState"),`${modules.size}/7 módulos · ${size}/32768 bytes`,`${modules.size}/7 modules · ${size}/32768 bytes`);}
function renderModules(){
 const select=$("moduleSelect");select.replaceChildren();for(const name of modules.keys()){const opt=document.createElement("option");opt.value=name;opt.textContent=name;select.append(opt);}
 if(!modules.has(moduleActive))moduleActive=modules.keys().next().value||"";
 select.value=moduleActive;moduleSource.value=modules.get(moduleActive)||"";select.disabled=!moduleActive;moduleSource.disabled=!moduleActive;$("moduleRemove").disabled=!moduleActive;$("moduleDownload").disabled=!moduleActive;$("moduleAdd").disabled=modules.size>=7;renderModuleStatus();formatButtons();
}
function changedModules(){moduleRevision++;revision++;invalidateRegression();invalidateLibrary();invalidateOutline();renderProjectSearch();resetShare();issue=null;diagnostic();clearSnapshot();log("›");result("changed");if(activeLesson)setLessonState("pending");renderModuleStatus();formatButtons();}
function moduleMessage(es,en){text($("moduleState"),es,en);}
$("moduleSelect").addEventListener("change",()=>{moduleActive=$("moduleSelect").value;renderModules();diagnostic();});
$("moduleSource").addEventListener("input",()=>{if(!modules.has(moduleActive))return;modules.set(moduleActive,moduleSource.value);changedModules();});
$("moduleAdd").addEventListener("click",()=>{const n=$("moduleName").value.trim();if(modules.size>=7||!validModuleName(n)||[...modules.keys()].some(k=>k.toLowerCase()===n.toLowerCase())){moduleMessage("Nombre no válido, repetido o límite de módulos.","Invalid or duplicate name, or module limit.");return;}modules.set(n,"export let value = 42\n");moduleActive=n;changedModules();renderModules();moduleSource.focus();});
$("moduleRemove").addEventListener("click",()=>{if(!modules.has(moduleActive))return;modules.delete(moduleActive);changedModules();renderModules();});
$("moduleDownload").addEventListener("click",()=>{if(!modules.has(moduleActive))return;try{encodeSource(modules.get(moduleActive));const href=URL.createObjectURL(new Blob([modules.get(moduleActive)],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=href;a.download=moduleActive;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);}catch{moduleMessage("El módulo está vacío o supera el límite.","Module is empty or oversized.");}});
$("moduleImport").addEventListener("change",async()=>{const files=Array.from($("moduleImport").files);$("moduleImport").value="";const token=++moduleRevision;try{
 if(!files.length||files.length+modules.size>7)throw Error("limit");
 const entries=[],seen=new Set([...modules.keys()].map(n=>n.toLowerCase()));
 for(const f of files){if(!validModuleName(f.name)||seen.has(f.name.toLowerCase()))throw Error("name");seen.add(f.name.toLowerCase());const source=await selectedText(f,8192);encodeSource(source);entries.push([f.name,source]);}
 if(token!==moduleRevision)return;
 for(const [name,source] of entries)modules.set(name,source);moduleActive=entries[0][0];changedModules();renderModules();
 }catch{if(token===moduleRevision)moduleMessage("Archivos no válidos, nombres repetidos o límite superado.","Invalid or duplicate files, or module limit exceeded.");}});


const archiveTag="ebbloop-playground-project-v1";
let archiveRevision=0;
function archiveMessage(es,en){const el=$("projectState");el.dataset.es=es;el.dataset.en=en;text(el,es,en);}
function validateArchive(value){
 if(!Array.isArray(value)||value.length!==3||value[0]!==archiveTag||typeof value[1]!=="string"||!Array.isArray(value[2])||value[2].length>7)throw Error("format");
 encodeSource(value[1]);let size=moduleSize(value[1]);const seen=new Set(),entries=[];
 for(const pair of value[2]){
  if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=="string"||typeof pair[1]!=="string"||!validModuleName(pair[0])||seen.has(pair[0].toLowerCase()))throw Error("module");
  seen.add(pair[0].toLowerCase());encodeSource(pair[1]);size+=moduleSize(pair[1]);if(size>32768)throw Error("size");entries.push([pair[0],pair[1]]);
 }
 return [archiveTag,value[1],entries];
}
$("saveProject").addEventListener("click",()=>{try{
 const snapshot=validateArchive([archiveTag,code.value,[...modules]]);
 const href=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)+"\n"],{type:"application/json"}));
 const a=document.createElement("a");a.href=href;a.download="project.ebbproject.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
 archiveMessage("Proyecto descargado. Solo código y módulos locales.","Project downloaded. Local source and modules only.");
 }catch{archiveMessage("No se pudo guardar: revisa los nombres, módulos vacíos y límites de archivo.","Cannot save: check names, empty modules and file limits.");}});
$("projectFile").addEventListener("change",()=>{archiveRevision++;});
$("loadProject").addEventListener("click",async()=>{
 const token=++archiveRevision,old=revision,oldModules=moduleRevision,file=$("projectFile").files[0];
 try{
  if(!file||!/\.json$/i.test(file.name))throw Error("file");
  const parsed=validateArchive(JSON.parse(await selectedText(file,256*1024)));
  if(token!==archiveRevision||old!==revision||oldModules!==moduleRevision)return;
  // Replace only after the entire file has been validated. No code executes.
  modules.clear();for(const [name,source] of parsed[2])modules.set(name,source);
  moduleActive=modules.keys().next().value||"";activeLesson=null;setLessonState("none");
  dataRevision++;selectedData=null;$("dataFile").value="";$("dataFile").setAttribute("aria-invalid","false");dataLabel();
  code.value=parsed[1];lastValue=code.value;changedModules();sync();renderModules();$("projectFile").value="";
  archiveMessage("Proyecto cargado, sin ejecutar. Datos externos eliminados.","Project loaded, not executed. External data cleared.");
 }catch{if(token===archiveRevision)archiveMessage("Proyecto no válido. No se ha modificado el editor.","Invalid project. The editor has not changed.");}
});

// Named full-project library, only explicit browser-local source snapshots.
const libraryKey="ebbloop-opt-in-project-library-v1:",libraryFormat="ebbloop-project-slot-v1",libraryCapacity=5,libraryLimit=256*1024;
let libraryReview=null,libraryUndo=null,libraryToken=0,libraryAvailable=true;
function libraryMessage(es,en){const node=$("libraryState");node.dataset.es=es;node.dataset.en=en;text(node,es,en);}
function libraryPreview(es,en){const node=$("libraryPreview");node.dataset.es=es;node.dataset.en=en;text(node,es,en);}
function libraryName(value){
 if(typeof value!=="string"||!validUnicode(value)||value!==value.trim())throw Error("name");
 const name=value.normalize("NFC");if(Array.from(name).length<1||Array.from(name).length>32||!/^[_ .\-\p{L}\p{N}]+$/u.test(name))throw Error("name");return name;
}
function librarySlot(){const slot=Number($("librarySlot").value);if(!Number.isInteger(slot)||slot<0||slot>=libraryCapacity)throw Error("slot");return slot;}
function parseLibrary(raw){
 if(raw===null)return null;if(typeof raw!=="string"||raw.length>libraryLimit||moduleSize(raw)>libraryLimit)throw Error("size");
 const obj=JSON.parse(raw);if(!Array.isArray(obj)||obj.length!==3||obj[0]!==libraryFormat)throw Error("format");
 return {name:libraryName(obj[1]),archive:validateArchive(obj[2])};
}
function readLibrary(slot){
 const raw=localStorage.getItem(libraryKey+slot);
 if(raw===null)return {raw:null,item:null,bad:false};
 try{return {raw,item:parseLibrary(raw),bad:false};}catch{return {raw,item:null,bad:true};}
}
function validLibraryName(name,slot){for(let i=0;i<libraryCapacity;i++){if(i===slot)continue;const item=readLibrary(i).item;if(item&&item.name.toLowerCase()===name.toLowerCase())throw Error("duplicate");}}
function packLibrary(name,archive){
 const raw=JSON.stringify([libraryFormat,name,archive]);if(moduleSize(raw)>libraryLimit)throw Error("size");parseLibrary(raw);return raw;
}
function workingArchive(){return validateArchive([archiveTag,code.value,[...modules]]);}
function librarySummary(entry){let bytes=moduleSize(entry.archive[1]);for(const [,source] of entry.archive[2])bytes+=moduleSize(source);return [entry.archive[2].length+1,bytes];}
function libraryButtons(){
 if(!$("librarySlot"))return;
 let row={item:null,raw:null};try{row=readLibrary(librarySlot());}catch{}
 const lock=!libraryAvailable||active;
 for(const id of ["librarySlot","libraryName","librarySave","libraryImportFile","libraryImport"])$(id).disabled=lock;
 $("libraryLoad").disabled=$("libraryDownload").disabled=lock||!row.item;
 $("libraryDelete").disabled=lock||row.raw===null;
 $("libraryConfirm").disabled=lock||!libraryReview;
 $("libraryUndo").hidden=!libraryUndo||libraryUndo.revision!==revision;
 $("libraryUndo").disabled=lock||!libraryUndo||libraryUndo.revision!==revision;
}
function refreshLibrary(resetName=true){
 const select=$("librarySlot");if(!select)return;
 const chosen=Number(select.value)||0;select.replaceChildren();let occupied=0;
 try{
  libraryAvailable=true;
  for(let i=0;i<libraryCapacity;i++){
   const row=readLibrary(i),option=document.createElement("option");option.value=String(i);
   if(row.raw!==null)occupied++;
   option.textContent=(i+1)+" · "+(row.item?.name||(row.bad?tr("No válido","Invalid"):tr("Vacío","Empty")));
   select.append(option);
  }
  select.value=String(Math.min(Math.max(chosen,0),libraryCapacity-1));
  const row=readLibrary(librarySlot());
  if(resetName)$("libraryName").value=row.item?.name||"";
  if(row.item){const [count,bytes]=librarySummary(row.item);text($("librarySlotInfo"),count+" archivos · "+bytes+" bytes",count+" files · "+bytes+" bytes");}
  else text($("librarySlotInfo"),row.bad?"Proyecto no válido. Puedes eliminarlo.":"Espacio vacío.",row.bad?"Invalid project. You can delete it.":"Empty slot.");
 }catch{libraryAvailable=false;text($("librarySlotInfo"),"Almacenamiento local no disponible.","Local storage unavailable.");}
 text($("libraryOccupancy"),occupied+"/5 espacios",occupied+"/5 slots");libraryButtons();
}
function resetLibraryReview(){libraryReview=null;libraryToken++;$("libraryReview").hidden=true;libraryButtons();}
function invalidateLibrary(){if(libraryReview){resetLibraryReview();libraryMessage("El editor cambió. Vuelve a revisar.","Editor changed. Review again.");}else libraryToken++;
 if(libraryUndo&&libraryUndo.revision!==revision)libraryUndo=null;libraryButtons();}
function setLibraryReview(action,slot,row,prepared,preview){
 libraryReview={action,slot,oldRaw:row.raw,prepared,revision,typed:$("libraryName").value};libraryPreview(...preview);$("libraryReview").hidden=false;libraryButtons();
}
function writeLibrary(slot,raw){
 if(!libraryAvailable||active)throw Error("busy");
 const prepared=parseLibrary(raw);validLibraryName(prepared.name,slot);
 localStorage.setItem(libraryKey+slot,raw);resetLibraryReview();refreshLibrary(true);libraryMessage("Proyecto guardado en este navegador.","Project saved in this browser.");
}
function reviewLibrarySave(){
 if(active)return;resetLibraryReview();
 try{
  const slot=librarySlot(),name=libraryName($("libraryName").value);validLibraryName(name,slot);
  const archive=workingArchive(),row=readLibrary(slot),prepared=packLibrary(name,archive);
  if(row.raw===null){writeLibrary(slot,prepared);return;}
  setLibraryReview("save",slot,row,prepared,
   ["¿Sustituir el espacio "+(slot+1)+" por "+name+"? Solo código. El resto de espacios se conserva.","Replace slot "+(slot+1)+" with "+name+"? Source only. Other slots remain unchanged."]);
 }catch{libraryMessage("No se pudo guardar. Revisa el nombre, los módulos, el tamaño y el espacio disponible.","Could not save. Check the name, modules, size and available storage.");}
}
function reviewLibraryLoad(){
 if(active)return;resetLibraryReview();
 try{
  const slot=librarySlot(),row=readLibrary(slot);if(!row.item)throw Error("empty");
  const [count,bytes]=librarySummary(row.item),saved=new Map([["main.ebb",row.item.archive[1]],...row.item.archive[2]]);
  const current=new Map([["main.ebb",code.value],...modules]);let added=0,removed=0,changed=0;
  for(const [name,source] of saved){if(!current.has(name))added++;else if(current.get(name)!==source)changed++;}
  for(const name of current.keys())if(!saved.has(name))removed++;
  const delta=added+" + / "+removed+" − / "+changed+" ~";
  setLibraryReview("load",slot,row,null,
   [row.item.name+" · "+count+" archivos · "+bytes+" bytes. Cambios "+delta+". Sustituye el editor y limpia los datos externos, sin ejecutar. Deshacer solo conserva código válido.",
    row.item.name+" · "+count+" files · "+bytes+" bytes. Changes "+delta+". Replaces the editor and clears external data without running. Undo keeps valid source only."]);
 }catch{libraryMessage("No hay proyecto válido en ese espacio.","No valid project in that slot.");}
}
function applyLibraryArchive(archive){
 modules.clear();for(const [name,source] of archive[2])modules.set(name,source);
 moduleActive=modules.keys().next().value||"";activeLesson=null;setLessonState("none");
 dataRevision++;selectedData=null;$("dataFile").value="";$("dataFile").setAttribute("aria-invalid","false");dataLabel();
 code.value=archive[1];lastValue=code.value;changedModules();sync();renderModules();
}
function confirmLibrary(){
 const plan=libraryReview;if(!plan||active)return;
 try{
  const row=readLibrary(plan.slot);
  if(plan.slot!==librarySlot()||plan.oldRaw!==row.raw||plan.revision!==revision||plan.typed!==$("libraryName").value)throw Error("stale");
  if(plan.action==="save"||plan.action==="import"){writeLibrary(plan.slot,plan.prepared);$("libraryImportFile").value="";return;}
  if(plan.action==="delete"){localStorage.removeItem(libraryKey+plan.slot);resetLibraryReview();refreshLibrary(true);libraryMessage("Espacio eliminado; editor intacto.","Slot deleted; editor unchanged.");return;}
  if(plan.action!=="load"||!row.item)throw Error("invalid");
  let previous=null;try{previous=workingArchive();}catch{}
  resetLibraryReview();applyLibraryArchive(row.item.archive);libraryUndo=previous?{archive:previous,revision}:null;
  libraryButtons();libraryMessage("Proyecto cargado, sin ejecutar. Datos externos eliminados.","Project loaded, not executed. External data cleared.");
 }catch{resetLibraryReview();refreshLibrary(false);libraryMessage("La selección cambió o el almacenamiento falló. Vuelve a revisar.","Selection changed or storage failed. Review again.");}
}
function reviewLibraryDelete(){
 if(active)return;resetLibraryReview();
 try{const slot=librarySlot(),row=readLibrary(slot);if(row.raw===null)throw Error("empty");
  setLibraryReview("delete",slot,row,null,["¿Eliminar solo el espacio "+(slot+1)+"? Puedes descargar una copia del proyecto válido antes.","Delete slot "+(slot+1)+" only? You can download a copy of the valid project first."]);
 }catch{libraryMessage("Espacio vacío o no disponible.","Slot empty or unavailable.");}
}
async function reviewLibraryImport(){
 if(active)return;resetLibraryReview();const token=++libraryToken,stamp=revision;
 try{
  const slot=librarySlot(),name=libraryName($("libraryName").value),row=readLibrary(slot),file=$("libraryImportFile").files[0];
  if(!file||!/\.json$/i.test(file.name))throw Error("file");validLibraryName(name,slot);
  const archive=validateArchive(JSON.parse(await selectedText(file,libraryLimit))),prepared=packLibrary(name,archive);
  if(token!==libraryToken||stamp!==revision||active||slot!==librarySlot()||readLibrary(slot).raw!==row.raw)return;
  const [count,bytes]=librarySummary({archive});
  setLibraryReview("import",slot,row,prepared,[name+" · "+count+" archivos · "+bytes+" bytes. "+(row.raw===null?"Guardar":"Sustituir")+" espacio sin cargar ni ejecutar código.",
    name+" · "+count+" files · "+bytes+" bytes. "+(row.raw===null?"Save":"Replace")+" slot without loading or running source."]);
 }catch{if(token===libraryToken)libraryMessage("Archivo o nombre no válido. No se modificó el espacio.","Invalid file or name. Slot was not modified.");}
}
$("librarySave").addEventListener("click",reviewLibrarySave);
$("libraryLoad").addEventListener("click",reviewLibraryLoad);
$("libraryDelete").addEventListener("click",reviewLibraryDelete);
$("libraryImport").addEventListener("click",reviewLibraryImport);
$("libraryConfirm").addEventListener("click",confirmLibrary);
$("libraryCancel").addEventListener("click",()=>{resetLibraryReview();libraryMessage("Cancelado; editor y espacios intactos.","Cancelled; editor and slots unchanged.");});
$("libraryName").addEventListener("input",resetLibraryReview);
$("librarySlot").addEventListener("change",()=>{resetLibraryReview();refreshLibrary(true);});
$("libraryImportFile").addEventListener("change",resetLibraryReview);
$("libraryDownload").addEventListener("click",()=>{
 if(active)return;try{
  const slot=librarySlot(),row=readLibrary(slot);if(!row.item)throw Error("empty");
  const href=URL.createObjectURL(new Blob([JSON.stringify(row.item.archive,null,2)+"\n"],{type:"application/json"}));
  const a=document.createElement("a");a.href=href;a.download="project-slot-"+(slot+1)+".ebbproject.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
  libraryMessage("Copia del espacio descargada. Solo código.","Slot copy downloaded. Source only.");
 }catch{libraryMessage("No se pudo descargar ese espacio.","Could not download that slot.");}
});
$("libraryUndo").addEventListener("click",()=>{const undo=libraryUndo;if(!undo||undo.revision!==revision||active)return;
 libraryUndo=null;resetLibraryReview();applyLibraryArchive(undo.archive);libraryMessage("Carga deshecha. Los datos externos siguen eliminados.","Load undone. External data remains cleared.");
});
window.addEventListener("storage",event=>{if(event.key===null||event.key.startsWith(libraryKey)){resetLibraryReview();refreshLibrary(true);libraryMessage("Biblioteca actualizada desde otra pestaña. Revisa de nuevo.","Library changed in another tab. Review again.");}});
refreshLibrary(true);

// Offline stored output tests: isolated runtime, never the main console/session.
const regressionKey="ebbloop-output-case-v1:",regressionFormat="ebbloop-output-case-v1",regressionCapacity=5;
let regressionJob=null,regressionLast=null,regressionSerial=0,regressionDeletePlan=null,regressionAvailable=true;
function regressionMessage(es,en){const e=$("regressionState");e.dataset.es=es;e.dataset.en=en;text(e,es,en);}
function regressionSlot(){const slot=Number($("regressionSlot").value);if(!Number.isInteger(slot)||slot<0||slot>=regressionCapacity)throw Error("slot");return slot;}
function regressionText(value,max){if(!validUnicode(value)||value.length>max||moduleSize(value)>max)throw Error("text");return value;}
function validateRegression(raw){
 if(raw===null)return null;if(typeof raw!=="string"||raw.length>128*1024||moduleSize(raw)>128*1024)throw Error("size");
 const v=JSON.parse(raw);if(!Array.isArray(v)||v.length!==5||v[0]!==regressionFormat)throw Error("format");
 return {name:libraryName(v[1]),source:(encodeSource(v[2]),v[2]),expected:regressionText(v[3],8192),input:v[4]===null?null:regressionText(v[4],4096)};
}
function readRegression(slot){
 const raw=localStorage.getItem(regressionKey+slot);
 if(raw===null)return {raw:null,test:null,bad:false};
 try{return {raw,test:validateRegression(raw),bad:false};}catch{return {raw,test:null,bad:true};}
}
function regressionButtons(){
 if(!$("regressionSlot"))return;
 let row={test:null,raw:null},hasAny=false;try{row=readRegression(regressionSlot());for(let i=0;i<regressionCapacity;i++)if(readRegression(i).test)hasAny=true;}catch{}
 const lock=!regressionAvailable||!!regressionJob;
 for(const id of ["regressionSlot","regressionName","regressionEntry","regressionExpected","regressionUseInput","regressionCopy","regressionSave"])$(id).disabled=lock;
 $("regressionInput").disabled=lock||!$("regressionUseInput").checked;
 $("regressionInputWrap").hidden=!$("regressionUseInput").checked;
 $("regressionDelete").disabled=lock||row.raw===null;
 $("regressionRunOne").disabled=lock||active||!ready||!row.test;
 $("regressionRunAll").disabled=lock||active||!ready||!hasAny;
 $("regressionStop").hidden=!regressionJob;$("regressionStop").disabled=!regressionJob;
 run.disabled=active||!ready||!!regressionJob;
}
function resetRegressionDelete(){regressionDeletePlan=null;const e=$("regressionDelete");e.dataset.es="Eliminar caso";e.dataset.en="Delete case";text(e,e.dataset.es,e.dataset.en);}
function showRegression(test){
 $("regressionName").value=test?.name||"";$("regressionEntry").value=test?.source||"";$("regressionExpected").value=test?.expected||"";
 $("regressionUseInput").checked=test?.input!=null;$("regressionInput").value=test?.input??"";resetRegressionDelete();regressionButtons();
}
function refreshRegression(reset=true){
 const select=$("regressionSlot");if(!select)return;const chosen=Number(select.value)||0;select.replaceChildren();let occupied=0;
 try{
  regressionAvailable=true;
  for(let i=0;i<regressionCapacity;i++){
   const row=readRegression(i),opt=document.createElement("option");opt.value=String(i);if(row.raw!==null)occupied++;
   opt.textContent=(i+1)+" · "+(row.test?.name||(row.bad?tr("No válido","Invalid"):tr("Vacío","Empty")));select.append(opt);
  }
  select.value=String(Math.min(Math.max(chosen,0),regressionCapacity-1));
  if(reset)showRegression(readRegression(regressionSlot()).test);
 }catch{regressionAvailable=false;regressionMessage("Almacenamiento local no disponible.","Local storage unavailable.");}
 text($("regressionOccupancy"),occupied+"/5 casos",occupied+"/5 cases");regressionButtons();
}
function saveRegression(){
 if(regressionJob)return;
 try{
  const slot=regressionSlot(),name=libraryName($("regressionName").value);
  for(let i=0;i<regressionCapacity;i++){if(i===slot)continue;const row=readRegression(i).test;if(row&&row.name.toLowerCase()===name.toLowerCase())throw Error("duplicate");}
  const source=$("regressionEntry").value;encodeSource(source);
  const expected=regressionText($("regressionExpected").value,8192);
  const input=$("regressionUseInput").checked?regressionText($("regressionInput").value,4096):null;
  const raw=JSON.stringify([regressionFormat,name,source,expected,input]);validateRegression(raw);
  localStorage.setItem(regressionKey+slot,raw);refreshRegression(true);regressionMessage("Caso guardado localmente.","Case saved locally.");
 }catch{regressionMessage("No se guardó. Revisa nombre único, código/salida de 8192 bytes y argumento de 4096 bytes.","Not saved. Check unique name, source/output of 8192 bytes and argument of 4096 bytes.");}
}
function deleteRegression(){
 if(regressionJob)return;
 try{
  const slot=regressionSlot(),row=readRegression(slot);if(row.raw===null)throw Error("empty");
  if(!regressionDeletePlan||regressionDeletePlan.slot!==slot||regressionDeletePlan.raw!==row.raw){
   regressionDeletePlan={slot,raw:row.raw};const e=$("regressionDelete");e.dataset.es="Confirmar eliminación";e.dataset.en="Confirm deletion";text(e,e.dataset.es,e.dataset.en);
   regressionMessage("Confirma para eliminar únicamente este caso.","Confirm to delete only this case.");return;
  }
  localStorage.removeItem(regressionKey+slot);refreshRegression(true);regressionMessage("Caso eliminado.","Case deleted.");
 }catch{resetRegressionDelete();regressionMessage("No se pudo eliminar.","Could not delete case.");}
}
function clipRegression(value){
 if(value==="")return tr("(vacío)","(empty)");
 const chars=Array.from(value),body=chars.slice(0,180).map(c=>c==="\n"?"↵":c==="\r"?"␍":c==="\t"?"⇥":/[\p{C}]/u.test(c)?"?":c).join("");
 return body+(chars.length>180?"…":"");
}
function evaluateRegression(test,r){
 if(!r||typeof r!=="object")return {name:test.name,status:"invalid"};
 if(r.status==="ok"){
  if(r.truncated===true)return {name:test.name,status:"truncated"};
  if(!Array.isArray(r.lines)||r.lines.length>100||r.lines.some(v=>typeof v!=="string"))return {name:test.name,status:"invalid"};
  const actual=r.lines.join("\n");if(!validUnicode(actual)||moduleSize(actual)>8192)return {name:test.name,status:"invalid"};
  if(actual===test.expected)return {name:test.name,status:"passed",actual};
  const a=Array.from(actual),b=Array.from(test.expected);let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
  return {name:test.name,status:"different",actual,expected:test.expected,index:i+1};
 }
 if(r.status==="error"){
  if(typeof r.error!=="string"||r.error.length>4096||!validUnicode(r.error))return {name:test.name,status:"invalid"};
  const file=typeof r.file==="string"&&r.file.length<=48?r.file:"";
  const line=Number.isInteger(r.line)&&r.line>0?r.line:0,column=Number.isInteger(r.column)&&r.column>0?r.column:0;
  return {name:test.name,status:"error",error:r.error,file,line,column};
 }
 return {name:test.name,status:"invalid"};
}
function renderRegressionReport(){
 const record=regressionJob||regressionLast,parent=$("regressionReport"),list=$("regressionResults");if(!record){parent.hidden=true;return;}
 parent.hidden=false;list.replaceChildren();const count=record.results.filter(r=>r.status==="passed").length,total=record.tests.length;
 let summary=count+"/"+total+" "+tr("aprobados","passed")+" · "+record.results.length+" "+tr("ejecutados","completed");
 if(regressionJob)summary+=" · "+tr("En curso","Running");
 else if(record.reason)summary+=" · "+tr("Detenido","Stopped");
 else summary+=" · "+tr("Finalizado","Finished");
 if(record.revision!==revision)summary+=" · "+tr("Proyecto modificado","Project changed");
 $("regressionSummary").textContent=summary;$("regressionResults").setAttribute("aria-label",tr("Resultados de pruebas","Test results"));
 const states={passed:["APROBADO","PASSED"],different:["DIFERENTE","DIFFERENT"],error:["ERROR","ERROR"],truncated:["TRUNCADO","TRUNCATED"],invalid:["INVÁLIDO","INVALID"]};
 for(const item of record.results){
  const li=document.createElement("li"),title=document.createElement("strong"),body=document.createElement("pre");li.dataset.state=item.status;
  title.textContent=item.name+" · "+tr(...states[item.status]);
  if(item.status==="passed")body.textContent=tr("Salida exacta: ","Exact output: ")+clipRegression(item.actual);
  else if(item.status==="different")body.textContent=tr("Primer cambio: carácter ","First difference: character ")+item.index+"\n"+tr("Esperado: ","Expected: ")+clipRegression(item.expected)+"\n"+tr("Obtenido: ","Actual: ")+clipRegression(item.actual);
  else if(item.status==="error"){
   const canonical=item.file&&item.line?item.file+":"+item.line+(item.column?":"+item.column:"")+": ":"";
   const message=canonical&&item.error.startsWith(canonical)?item.error.slice(canonical.length):item.error;
   body.textContent=(item.file?item.file+" ":"")+(item.line?tr("Línea ","Line ")+item.line+(item.column?":"+item.column:"")+": ":"")+clipRegression(message);
  }
  else body.textContent=item.status==="truncated"?tr("Salida incompleta; no puede aprobarse.","Output incomplete; cannot pass."):tr("Respuesta del motor no válida.","Invalid engine response.");
  li.append(title,body);list.append(li);
 }
}
function stopRegression(reason=null){
 const job=regressionJob;if(!job)return;
 clearTimeout(job.timer);job.worker.terminate();regressionJob=null;job.reason=reason;regressionLast=job;
 renderRegressionReport();regressionButtons();
 if(reason)regressionMessage(...reason);
 else regressionMessage("Suite finalizada.","Suite finished.");
}
function invalidateRegression(){
 if(regressionJob&&regressionJob.revision!==revision)stopRegression(["El proyecto cambió. Pruebas detenidas.","Project changed. Tests stopped."]);
 if(regressionLast)renderRegressionReport();
}
function runRegression(all){
 if(regressionJob||active||!ready)return;
 try{
  const tests=[];if(all){for(let i=0;i<regressionCapacity;i++){const t=readRegression(i).test;if(t)tests.push(t);}}
  else {const t=readRegression(regressionSlot()).test;if(t)tests.push(t);}
  if(!tests.length)throw Error("empty");
  const frozen=[...modules];for(const t of tests)validateArchive([archiveTag,t.source,frozen]);
  const w=new Worker(new URL("worker.js",assetBase)),job={worker:w,tests,results:[],revision,modules:frozen.length?JSON.stringify(frozen):null,timer:null,pending:0,ready:false,reason:null};
  regressionJob=job;regressionLast=null;regressionButtons();renderRegressionReport();
  regressionMessage("Preparando motor de pruebas.","Preparing test engine.");
  const fail=(es,en)=>{if(regressionJob===job)stopRegression([es,en]);};
  const next=()=>{
   if(regressionJob!==job)return;if(job.revision!==revision){fail("El proyecto cambió.","Project changed.");return;}
   if(job.results.length===job.tests.length){stopRegression();return;}
   const test=job.tests[job.results.length],id=++regressionSerial;job.pending=id;
   regressionMessage("Ejecutando: "+test.name,"Running: "+test.name);
   job.timer=setTimeout(()=>fail("Tiempo máximo de prueba agotado.","Test time limit exceeded."),5000);
   w.postMessage({type:"run",id,source:test.source,...(job.modules===null?{}:{modules:job.modules}),...(test.input===null?{}:{input:test.input})});
  };
  job.timer=setTimeout(()=>fail("El motor no respondió.","Engine startup timed out."),25000);
  w.onerror=()=>fail("Error del motor de pruebas.","Test engine error.");
  w.onmessage=({data})=>{
   if(regressionJob!==job||!data)return;
   if(data.type==="ready"){if(job.ready)return;clearTimeout(job.timer);if(!validRuntimeVersion(data.version)||data.version!==runtimeVersion){fail("Versión del motor incompatible.","Engine version mismatch.");return;}job.ready=true;next();return;}
   if(data.type==="fatal"){fail("El motor de pruebas se detuvo.","Test engine stopped.");return;}
   if(data.type!=="result"||!job.ready||data.id!==job.pending)return;
   clearTimeout(job.timer);job.pending=0;job.results.push(evaluateRegression(job.tests[job.results.length],data.output));
   renderRegressionReport();next();
  };
 }catch{regressionMessage("No se pudo iniciar: revisa los casos y los módulos activos.","Could not start: check saved cases and active modules.");}
}
$("regressionSlot").addEventListener("change",()=>{refreshRegression(true);});
$("regressionCopy").addEventListener("click",()=>{$("regressionEntry").value=code.value;resetRegressionDelete();});
$("regressionSave").addEventListener("click",saveRegression);
$("regressionDelete").addEventListener("click",deleteRegression);
$("regressionRunOne").addEventListener("click",()=>runRegression(false));
$("regressionRunAll").addEventListener("click",()=>runRegression(true));
$("regressionStop").addEventListener("click",()=>stopRegression(["Pruebas canceladas.","Tests cancelled."]));
for(const id of ["regressionName","regressionEntry","regressionExpected","regressionInput"])$(id).addEventListener("input",resetRegressionDelete);
$("regressionUseInput").addEventListener("change",()=>{resetRegressionDelete();regressionButtons();});
window.addEventListener("storage",event=>{if(event.key===null||event.key.startsWith(regressionKey)){if(regressionJob)stopRegression(["Casos cambiados en otra pestaña.","Cases changed in another tab."]);refreshRegression(true);regressionMessage("Casos actualizados desde otra pestaña.","Cases updated from another tab.");}});
window.addEventListener("pagehide",()=>{if(regressionJob)stopRegression(["Página cerrada.","Page closed."]);});
refreshRegression(true);

// Format one editor buffer in an isolated worker, without execution or telemetry.
let formatJob=null, formatSeq=0;
const formatUndo={main:null,module:null};
function formatMessage(kind,es,en){const el=$(kind==="main"?"formatMainState":"formatModuleState");el.hidden=false;el.dataset.es=es;el.dataset.en=en;text(el,es,en);}
function formatTarget(kind){return kind==="main"?"main.ebb":moduleActive;}
function formatValue(kind){return kind==="main"?code.value:modules.get(moduleActive);}
function formatButtons(){
 for(const kind of ["main","module"]){const suffix=kind==="main"?"Main":"Module",undo=formatUndo[kind];$("format"+suffix).disabled=!!formatJob||(kind==="module"&&!moduleActive);$("undoFormat"+suffix).hidden=!undo||undo.file!==formatTarget(kind)||undo.revision!==revision||undo.after!==formatValue(kind);}
}
function setFormatted(kind,value){if(kind==="main"){code.value=value;changed();code.focus();}else{modules.set(moduleActive,value);moduleSource.value=value;changedModules();moduleSource.focus();}}
function projectFits(kind,value){const amount=moduleSize(kind==="main"?value:code.value)+[...modules].reduce((sum,[name,source])=>sum+moduleSize(kind==="module"&&name===moduleActive?value:source),0);return amount<=32768;}
function requestFormat(kind){
 if(formatJob)return;
 const source=formatValue(kind);if(typeof source!=="string"||!source.trim()||moduleSize(source)>8192){formatMessage(kind,"Código vacío o fuera del límite.","Empty source or source exceeds the limit.");return;}
 const file=formatTarget(kind),stamp=revision,id=++formatSeq;let w;
 try{w=new Worker(new URL("worker.js",assetBase));}catch{formatMessage(kind,"No se pudo iniciar el formateador.","Could not start formatter.");return;}
 const finish=()=>{if(formatJob?.id!==id)return false;clearTimeout(formatJob.timer);w.terminate();formatJob=null;formatButtons();return true;};
 const fail=()=>{if(finish())formatMessage(kind,"No se pudo formatear el código.","Could not format the source.");};
 formatJob={id,timer:setTimeout(fail,25000)};formatButtons();formatMessage(kind,"Formateando…","Formatting…");
 w.onerror=fail;
 w.onmessage=({data})=>{if(formatJob?.id!==id)return;if(data.type==="ready"){if(!validRuntimeVersion(data.version)||(runtimeVersion&&runtimeVersion!==data.version)){fail();return;}w.postMessage({type:"format",id,source});return;}if(data.type==="fatal"){fail();return;}if(data.type!=="formatted"||data.id!==id)return;
  if(!finish())return;
  if(stamp!==revision||file!==formatTarget(kind)||source!==formatValue(kind)){formatMessage(kind,"El editor cambió. No se modificó el código.","Editor changed. Source was not modified.");return;}
  const r=data.output;if(r?.status!=="ok"||typeof r.source!=="string"||!r.source.trim()||moduleSize(r.source)>8192||!projectFits(kind,r.source)){formatMessage(kind,"Código no válido o fuera del límite. No se modificó.","Invalid source or limit exceeded. Source was not modified.");return;}
  if(r.source===source){formatMessage(kind,"El código ya está formateado.","Source is already formatted.");return;}
  setFormatted(kind,r.source);formatUndo[kind]={file,before:source,after:r.source,revision};formatButtons();formatMessage(kind,"Formato aplicado sin ejecutar.","Formatting applied without running.");
 };
}
function undoFormatting(kind){const u=formatUndo[kind];if(!u||u.file!==formatTarget(kind)||u.revision!==revision||u.after!==formatValue(kind))return;formatUndo[kind]=null;setFormatted(kind,u.before);formatButtons();formatMessage(kind,"Formato deshecho.","Formatting undone.");}
for(const kind of ["main","module"]){const suffix=kind==="main"?"Main":"Module";$("format"+suffix).addEventListener("click",()=>requestFormat(kind));$("undoFormat"+suffix).addEventListener("click",()=>undoFormatting(kind));}

// Local project outline; canonical lexer runs in a separate WASM worker.
let outlineJob=null,outlineSeq=0,outlineStamp=null;
function outlineMessage(es,en){const e=$("projectOutlineState");e.hidden=false;e.dataset.es=es;e.dataset.en=en;text(e,es,en);}
function clearOutline(){const results=$("projectOutlineResults");results.replaceChildren();results.hidden=true;outlineStamp=null;}
function invalidateOutline(){if(outlineJob&&outlineJob.stamp!==revision){clearTimeout(outlineJob.timer);outlineJob.worker.terminate();outlineJob=null;$("projectOutline").disabled=false;clearOutline();outlineMessage("El proyecto cambió. Vuelve a buscar símbolos.","Project changed. List symbols again.");}else if(outlineStamp!==null&&outlineStamp!==revision){clearOutline();outlineMessage("El proyecto cambió. Vuelve a buscar símbolos.","Project changed. List symbols again.");}}
function jumpOutline(item,stamp){
 if(stamp!==revision)return;let source=item.file==="main.ebb"?code.value:modules.get(item.file);if(typeof source!=="string")return;
 source=source.replace(/\r\n?/g,"\n");const rows=source.split("\n");if(item.line<1||item.line>rows.length)return;
 let offset=0;for(let i=0;i<item.line-1;i++)offset+=rows[i].length+1;let row=rows[item.line-1];if(item.line===1&&row.startsWith("\uFEFF")){offset++;row=row.slice(1);}const chars=Array.from(row);if(item.column<1||item.column>chars.length)return;
 for(let i=0;i<item.column-1;i++)offset+=chars[i].length;let target=code;if(item.file!=="main.ebb"){moduleActive=item.file;renderModules();diagnostic();target=moduleSource;}
 if(target.value.slice(offset,offset+item.name.length)!==item.name)return;target.focus();target.setSelectionRange(offset,offset+item.name.length);target.scrollTop=Math.max(0,(item.line-2)*parseFloat(getComputedStyle(target).lineHeight));
}
function requestOutline(){
 if(outlineJob)return;clearOutline();const stamp=revision,id=++outlineSeq;let w;
 try{w=new Worker(new URL("worker.js",assetBase));}catch{outlineMessage("No se pudo iniciar el índice.","Could not start outline.");return;}
 const finish=()=>{if(outlineJob?.id!==id)return false;clearTimeout(outlineJob.timer);w.terminate();outlineJob=null;$("projectOutline").disabled=false;return true;};
 const fail=()=>{if(finish())outlineMessage("No se pudieron leer los símbolos.","Could not read symbols.");};
 outlineJob={id,stamp,worker:w,timer:setTimeout(fail,25000)};$("projectOutline").disabled=true;outlineMessage("Buscando símbolos…","Listing symbols…");
 const entry=code.value,files=JSON.stringify([...modules]);w.onerror=fail;w.onmessage=({data})=>{if(outlineJob?.id!==id)return;if(data.type==="ready"){if(!validRuntimeVersion(data.version)||(runtimeVersion&&runtimeVersion!==data.version)){fail();return;}w.postMessage({type:"outline",id,source:entry,modules:files});return;}if(data.type==="fatal"){fail();return;}if(data.type!=="outline"||data.id!==id)return;if(!finish()||stamp!==revision)return;
 const r=data.output;if(r?.status!=="ok"||!Array.isArray(r.symbols)||r.symbols.length>100||!Array.isArray(r.skipped)){outlineMessage("Proyecto fuera de límites.","Project exceeds outline limits.");return;}
 const list=$("projectOutlineResults");for(const item of r.symbols){if(typeof item.name!=="string"||!/^[A-Za-z_][A-Za-z0-9_]*$/.test(item.name)||!Number.isInteger(item.line)||!Number.isInteger(item.column)||typeof item.file!=="string")continue;const li=document.createElement("li"),button=document.createElement("button");button.type="button";button.className="quiet";button.textContent=item.name+" · "+item.file+":"+item.line;button.addEventListener("click",()=>jumpOutline(item,stamp));li.append(button);list.append(li);}
 outlineStamp=stamp;list.hidden=!list.children.length;const n=list.children.length+(r.truncated?"+":"");outlineMessage(n+" símbolos · "+r.skipped.length+" archivos omitidos",n+" symbols · "+r.skipped.length+" files skipped");
 };
}
$("projectOutline").addEventListener("click",requestOutline);

locale();loadExample();renderModules();result("ready");init();setupOffline();dataLabel();updateLink();formatButtons();
