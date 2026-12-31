/* ES5 bootstrap: do not parse the modern application in an unsupported engine. */
(function () {
  "use strict";
  var current = document.currentScript;
  var supported = typeof WebAssembly === "object" &&
    typeof Worker === "function" && typeof TextEncoder === "function" &&
    typeof TextDecoder === "function" && typeof globalThis !== "undefined" &&
    typeof Promise === "function" && typeof URL === "function" &&
    typeof BigInt === "function" && typeof BigInt64Array === "function" &&
    typeof fetch === "function" && typeof crypto === "object" &&
    typeof crypto.getRandomValues === "function" &&
    typeof Array.prototype.flatMap === "function" &&
    typeof String.prototype.replaceAll === "function";
  if (supported) {
    var script = document.createElement("script");
    script.src = current.src.replace(/legacy\.js(?:\?.*)?$/, "app.js");
    script.async = false;
    document.body.appendChild(script);
    return;
  }
  var byId = function (id) { return document.getElementById(id); };
  var code = byId("code");
  var status = byId("runtimeStatus");
  status.textContent = "Motor no disponible en este navegador";
  status.setAttribute("data-state", "unsupported");
  byId("run").disabled = true;
  byId("stop").hidden = true;
  byId("offlineStatus").textContent = "Acceso sin conexión no disponible";
  if (!code.value) code.value = 'print("Hello, Ebbloop")\n';
  var update = function () {
    var lines = code.value.split("\n").length;
    var numbers = [], i;
    for (i = 1; i <= Math.min(lines, 8193); i++) numbers.push(i);
    byId("numbers").textContent = numbers.join("\n");
    byId("counter").textContent = code.value.length + " caracteres";
  };
  code.addEventListener("input", update);
  code.addEventListener("scroll",function(){byId("numbers").scrollTop=code.scrollTop;});
  update();
  var unsupported = ["examples","shareSource","shareConsent","saveDraft","restoreDraft","clearDraft","dataFile","clearData","metricsConsent","metricsClear","checkLesson","lessonHint","language","reset","editorScale","moduleName","moduleAdd","moduleImport","moduleSelect","moduleRemove","moduleDownload","moduleSource","saveProject","projectFile","loadProject","lesson","loadLesson","leaveLesson","formatMain","undoFormatMain","formatModule","undoFormatModule","projectSearch","projectOutline","jump","downloadResult","loadSource","sourceFile","loadLink","metricsExport"];
  for (var k = 0; k < unsupported.length; k++) {
    var control = byId(unsupported[k]);
    if (control) control.disabled = true;
  }
  byId("copy").addEventListener("click",function(){
    code.focus();
    code.select();
    try { document.execCommand("copy"); } catch (e) { /* selection remains available */ }
  });
  var save=byId("saveSource");
  if (typeof Blob === "function" && window.URL && typeof window.URL.createObjectURL === "function") {
    save.addEventListener("click",function(){
      if (code.value.length > 8192) {
        byId("localState").textContent = "El código supera el límite local de 8192 caracteres.";
        return;
      }
      var url=window.URL.createObjectURL(new Blob([code.value],{type:"text/plain;charset=utf-8"}));
      var link=document.createElement("a");
      link.href=url;link.download="main.ebb";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function(){window.URL.revokeObjectURL(url);},1000);
    });
  } else {
    save.disabled=true;
  }
  byId("localState").textContent="Puedes conservar y descargar el código. Para ejecutarlo, abre Playground en un navegador compatible.";
}());
