"use strict";
const examples={
 hello:'# Your first Ebbloop program\nlet name = "Ebbloop"\nprint("Hello, " + name)\nprint(2 + 3 * 4)\n',
 csv:'# Paid orders from an inline CSV\nlet rows = csvDecode("Estado,Importe\\npagado,15\\npendiente,20\\npagado,29\\npagado,30")\nlet paid = filter(slice(rows, 1, len(rows)), fn(row) { row[0] == "pagado" })\nlet total = sum(for row in paid { parseInt(row[1]) })\nprint("Pagados: " + toText(len(paid)))\nprint("Total: " + toText(total) + " EUR")\n',
 functions:'fn factorial(n: Int) -> Int {\n    return if n < 2 { 1 } else { n * factorial(n - 1) }\n}\n\nprint(factorial(6))\n',
 collections:'fn prices(items: Dict[List[Int]]) -> List[Int] {\n    for price in items["games"] { price * 2 }\n}\nlet catalog = dict { "games": [5, 12, 20] }\nprint(jsonEncode(prices(catalog)))\n'
};
const $=id=>document.getElementById(id);
let lang="es",worker=null,ready=false,active=false,timer=null,seq=0;
try{lang=localStorage.getItem("ebbloop-language")==="en"?"en":"es";}catch{}
const tr=(a,b)=>lang==="es"?a:b;
const code=$("code"),output=$("output"),run=$("run"),stop=$("stop"),status=$("runtimeStatus");
function text(el,es,en){el.textContent=tr(es,en);}
function updateStatus(state){status.dataset.state=state;text(status.querySelector("span"),...({loading:["Preparando motor…","Loading engine…"],ready:["Motor listo","Engine ready"],error:["Motor no disponible","Engine unavailable"]}[state]));}
function locale(){
 document.documentElement.lang=lang;$("language").textContent=lang==="es"?"EN":"ES";
 for(const el of document.querySelectorAll("[data-es]")){let t=el.dataset[lang];if(t.includes("<br>")){const parts=t.split("<br>");el.replaceChildren(document.createTextNode(parts[0]),document.createElement("br"),document.createTextNode(parts[1]));}else el.textContent=t;}
 $("examples").options[0].textContent=tr("Hola, Ebbloop","Hello, Ebbloop");
 $("examples").options[2].textContent=tr("Funciones","Functions");
 $("examples").options[3].textContent=tr("Colecciones","Collections");updateStatus(ready?"ready":status.dataset.state||"loading");
}
function sync(){const n=code.value.split("\n").length;$("numbers").textContent=Array.from({length:n},(_,i)=>i+1).join("\n");$("numbers").scrollTop=code.scrollTop;$("counter").textContent=new TextEncoder().encode(code.value).length+" / 8192 bytes";}
function loadExample(){code.value=examples[$("examples").value];sync();}
function log(message,err=false){output.textContent=message;output.classList.toggle("error",err);}
function busy(b){active=b;run.disabled=b||!ready;stop.hidden=!b;}
function init(){
 if(worker)worker.terminate();ready=false;busy(false);updateStatus("loading");worker=new Worker("worker.js");const current=worker;
 clearTimeout(timer);timer=setTimeout(()=>{if(worker===current&&!ready){worker.terminate();updateStatus("error");log(tr("No se pudo cargar el intérprete. Recarga la página.","Could not load the interpreter. Reload the page."),true);}},25000);
 worker.onmessage=({data})=>{if(worker!==current)return;if(data.type==="ready"){clearTimeout(timer);ready=true;busy(false);updateStatus("ready");text($("resultStatus"),"Listo · Pulsa Ejecutar","Ready · Press Run");return;}
 if(data.type==="result"&&data.id===seq&&active){clearTimeout(timer);busy(false);const r=data.output;if(r.status==="ok"){log(r.lines.map(v=>"› "+v).join("\n")+(r.truncated?"\n…":""));text($("resultStatus"),"Ejecución correcta","Execution succeeded");}else{log(r.error||"Error",true);text($("resultStatus"),"No se pudo ejecutar","Execution failed");}return;}
 if(data.type==="fatal"){clearTimeout(timer);ready=false;busy(false);updateStatus("error");log(tr("Error del motor: ","Engine error: ")+data.error,true);}
 };worker.onerror=()=>{clearTimeout(timer);ready=false;busy(false);updateStatus("error");log(tr("No se pudo ejecutar el motor.","Engine error."),true);};
}
function execute(){if(!ready||active)return;const source=code.value;if(new TextEncoder().encode(source).length>8192||!source.trim()){log(tr("Introduce entre 1 y 8192 bytes de código.","Enter between 1 and 8192 bytes of code."),true);return;}busy(true);log(tr("Ejecutando…","Running…"));const id=++seq;worker.postMessage({type:"run",id,source});timer=setTimeout(()=>{if(active&&seq===id){log(tr("Tiempo de ejecución agotado.","Execution timed out."),true);text($("resultStatus"),"Límite alcanzado","Limit reached");init();}},5000);}
$("language").addEventListener("click",()=>{lang=lang==="es"?"en":"es";try{localStorage.setItem("ebbloop-language",lang);}catch{}locale();});
$("examples").addEventListener("change",loadExample);$("reset").addEventListener("click",loadExample);
$("copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(code.value);text($("resultStatus"),"Código copiado","Code copied");}catch{code.select();text($("resultStatus"),"Pulsa Ctrl+C","Press Ctrl+C");}});
code.addEventListener("input",sync);code.addEventListener("scroll",()=>{$("numbers").scrollTop=code.scrollTop;});code.addEventListener("keydown",ev=>{if(ev.key==="Tab"){ev.preventDefault();code.setRangeText("  ",code.selectionStart,code.selectionEnd,"end");sync();}if(ev.ctrlKey&&ev.key==="Enter"){ev.preventDefault();execute();}});
run.addEventListener("click",execute);stop.addEventListener("click",()=>{if(active){clearTimeout(timer);log(tr("Ejecución cancelada.","Execution cancelled."));init();}});
locale();loadExample();init();

