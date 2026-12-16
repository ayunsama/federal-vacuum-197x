/* Federal Vacuum | standalone browser component, no external dependencies */
(function(){
'use strict';
const root=new URL('.',document.currentScript.src||document.baseURI),files=['art/wing0.webp','art/wing1.webp'].map(p=>new URL(p,root).href),activeFiles=['art/wing0_active.webp','art/wing1_active.webp'].map(p=>new URL(p,root).href);
const activeClips={
  red_box:[0,0,420,348],
  wax_dossier:[0,346,288,358],
  presidium_seal:[276,346,144,358],
  chairman_watch:[0,700,420,350],
  red_phone:[0,0,420,348],
  wiretap_reel:[0,346,420,354],
  tactical_compass:[0,698,420,352]
};

/**
 * 纯离线 Web Audio API 7 器物硬核机械音效引擎（金属棘轮 / 擒纵机构 / 钢铁卡榫 / 胶木叉簧）
 * 告别柔和电子哔哔音，全部采用短瞬态金属冲击 + 高Q值非谐波金属共振腔合成。
 */
const DeskSfx=(function(){
  let ctx=null,lastAt=0,watchTimer=null,watchTickFlip=false;
  function ensureCtx(){
    if(ctx){if(ctx.state==='suspended')ctx.resume().catch(()=>{});return ctx}
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return null;
    try{ctx=new AC();if(ctx.state==='suspended')ctx.resume().catch(()=>{});}catch{return null}
    return ctx;
  }
  function noiseBurst(c,t0,dur,freq,q,gainVal,type='bandpass'){
    const len=Math.max(1,Math.floor(c.sampleRate*dur));
    const buf=c.createBuffer(1,len,c.sampleRate);
    const ch=buf.getChannelData(0);
    for(let i=0;i<len;i++)ch[i]=(Math.random()*2-1)*Math.exp(-i/(len*0.26));
    const src=c.createBufferSource();src.buffer=buf;
    const flt=c.createBiquadFilter();flt.type=type;flt.frequency.setValueAtTime(freq,t0);flt.Q.setValueAtTime(q,t0);
    const g=c.createGain();g.gain.setValueAtTime(gainVal,t0);g.gain.exponentialRampToValueAtTime(0.0006,t0+dur);
    src.connect(flt).connect(g).connect(c.destination);
    src.start(t0);src.stop(t0+dur+0.015);
  }
  /** 精密金属微齿/擒纵卡榫瞬间敲击（真机械感核心原语） */
  function metalClick(c,t0,baseFreq=2800,vol=0.14,decay=0.022){
    noiseBurst(c,t0,decay,baseFreq,6.5,vol);
    noiseBurst(c,t0,decay*0.75,baseFreq*1.63,9.0,vol*0.7);
    const o=c.createOscillator(),g=c.createGain();
    o.type='triangle';o.frequency.setValueAtTime(baseFreq*0.72,t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(120,baseFreq*0.28),t0+decay*0.9);
    g.gain.setValueAtTime(vol*0.32,t0);g.gain.exponentialRampToValueAtTime(0.0005,t0+decay);
    o.connect(g).connect(c.destination);o.start(t0);o.stop(t0+decay+0.01);
  }
  /** 连续机械棘轮过齿阵（如黄铜罗盘旋转表圈、怀表上弦、机械拨号盘回弹） */
  function ratchet(c,t0,count,stepSec,baseFreq,vol){
    for(let i=0;i<count;i++){
      const jitter=1+(i%2===0?0.06:-0.05);
      metalClick(c,t0+i*stepSec,baseFreq*jitter,vol*(0.85+0.15*(i/Math.max(1,count))),0.018);
    }
  }
  /** 重型冷战钢铁/黄铜杠杆双段卡锁声（咔-噔） */
  function heavyLatch(c,t0,vol=0.18){
    metalClick(c,t0,1950,vol,0.028);
    noiseBurst(c,t0+0.024,0.065,480,2.2,vol*0.95);
    const o=c.createOscillator(),g=c.createGain();
    o.type='triangle';o.frequency.setValueAtTime(195,t0+0.022);o.frequency.exponentialRampToValueAtTime(68,t0+0.095);
    g.gain.setValueAtTime(vol*0.75,t0+0.022);g.gain.exponentialRampToValueAtTime(0.0008,t0+0.10);
    o.connect(g).connect(c.destination);o.start(t0+0.022);o.stop(t0+0.11);
  }
  function stopWatchTick(){
    if(watchTimer){clearInterval(watchTimer);watchTimer=null}
  }
  function startWatchTick(){
    stopWatchTick();
    watchTimer=setInterval(()=>{
      const c=ensureCtx();if(!c)return;
      watchTickFlip=!watchTickFlip;
      metalClick(c,c.currentTime,watchTickFlip?3850:3120,0.085,0.015);
    },380);
  }
  function play(id,phase){
    const nowMs=performance.now();
    if(phase==='hover'&&nowMs-lastAt<75)return;
    lastAt=nowMs;
    const c=ensureCtx();if(!c)return;
    const t=c.currentTime;
    if(id==='chairman_watch'){
      if(phase==='hover'){
        // 怀表发条 3 齿轻上弦 + 启动连续机械擒纵滴答走表
        ratchet(c,t,3,0.042,3550,0.11);
        startWatchTick();
      }else if(phase==='leave'){
        stopWatchTick();
        metalClick(c,t,2650,0.08,0.02);
      }else{
        // 按下：黄铜表盖弹簧咔嚓弹扣 + 高速棘轮上弦校准
        stopWatchTick();
        metalClick(c,t,4300,0.16,0.026);
        ratchet(c,t+0.035,5,0.032,3300,0.12);
      }
      return;
    }
    if(id==='tactical_compass'){
      if(phase==='hover'){
        // 军用黄铜单向旋转表圈：清脆 6 齿精密棘轮连响 + 磁针归北轻敲锁定
        ratchet(c,t,6,0.044,2950,0.13);
        metalClick(c,t+0.30,4200,0.11,0.028);
      }else if(phase==='leave'){
        // 移走：表圈 3 齿回位机械轻响
        ratchet(c,t,3,0.04,2450,0.085);
      }else{
        // 按下：沉重黄铜卡扣咔哒锁死方位
        heavyLatch(c,t,0.19);
        metalClick(c,t+0.075,3800,0.13,0.024);
      }
      return;
    }
    if(id==='red_phone'){
      if(phase==='hover'){
        // 胶木听筒摘机：双段金属叉簧弹起机械咔嗒
        metalClick(c,t,1650,0.15,0.028);
        metalClick(c,t+0.045,2550,0.13,0.024);
      }else if(phase==='leave'){
        // 听筒落座：沉重胶木与铁座机撞击咔咚挂机声
        heavyLatch(c,t,0.16);
      }else{
        // 按下：老式机械转盘 6 齿齿轮回弹哒哒哒
        ratchet(c,t,6,0.032,2150,0.14);
      }
      return;
    }
    if(id==='red_box'){
      if(phase==='hover'){
        // 双黄铜弹簧箱扣先后清脆弹开（咔哒-咔哒）
        metalClick(c,t,2600,0.15,0.025);
        metalClick(c,t+0.075,2950,0.15,0.025);
      }else if(phase==='press'){
        // 重型钢匣合页与锁芯开启机械闷响
        heavyLatch(c,t,0.20);
      }
      return;
    }
    if(id==='wax_dossier'){
      if(phase==='hover'){
        // 金属夹扣微弹 + 厚牛皮纸翻页摩擦
        metalClick(c,t,3200,0.07,0.016);
        noiseBurst(c,t+0.015,0.11,2400,1.3,0.095);
      }else if(phase==='press'){
        metalClick(c,t,2300,0.12,0.022);
        noiseBurst(c,t+0.018,0.09,1700,1.4,0.13);
      }
      return;
    }
    if(id==='presidium_seal'){
      if(phase==='hover'){
        // 黄铜印章提起金属轻敲声
        metalClick(c,t,3400,0.11,0.024);
      }else if(phase==='press'){
        // 重型木柄铜印沉重「咔-咚」机械压印
        heavyLatch(c,t,0.22);
      }
      return;
    }
    if(id==='wiretap_reel'){
      if(phase==='hover'){
        // 磁带机金属拨杆接通 + 3 齿齿轮咬合启动
        heavyLatch(c,t,0.13);
        ratchet(c,t+0.07,3,0.045,1850,0.09);
      }else if(phase==='press'){
        // 重型苏式铁片录放键咔噔锁死
        heavyLatch(c,t,0.21);
      }
    }
  }
  return {play,ensureCtx,stopWatchTick};
})();
const {data,body}={"data":[{"id":"red_box","name":"红匣子","wing":0,"x":210,"y":332,"d":"M25 119 Q23 98 49 96 L326 26 Q343 23 354 48 L410 154 Q417 173 403 234 L246 286 Q219 303 208 289 L105 307 Q89 311 82 295 L24 177Z","mask":"layers/red_box_mask.svg","highlight":"layers/red_box_light.svg"},{"id":"wax_dossier","name":"机密卷宗","wing":0,"x":137,"y":690,"d":"M67 360L291 387L274 513L269 663L44 664L15 610L39 506L36 398L60 390Z","mask":"layers/wax_dossier_mask.svg","highlight":"layers/wax_dossier_light.svg"},{"id":"presidium_seal","name":"主席团印章","wing":0,"x":339,"y":690,"d":"M301 529Q299 509 326 500L331 474L330 437C293 342 423 344 393 431L372 466L378 502Q407 554 361 557Q310 558 301 529Z M287 608A49 43 0 1 0 385 608A49 43 0 1 0 287 608","mask":"layers/presidium_seal_mask.svg","highlight":"layers/presidium_seal_light.svg"},{"id":"chairman_watch","name":"主席怀表","wing":0,"x":213,"y":1010,"d":"M27 821Q44 714 121 718Q166 712 155 799Q178 773 242 781Q245 737 279 738L327 758L311 829Q326 851 352 879L326 931L294 927Q230 1022 141 938L120 876Q30 962 27 821Z","mask":"layers/chairman_watch_mask.svg","highlight":"layers/chairman_watch_light.svg"},{"id":"red_phone","name":"红机直线","wing":1,"x":210,"y":332,"d":"M18 192Q30 151 64 81L82 73C134 5 312 17 372 72Q409 135 356 154L314 289Q311 302 283 297L90 281L85 248Q9 267 18 192Z","mask":"layers/red_phone_mask.svg","highlight":"layers/red_phone_light.svg"},{"id":"wiretap_reel","name":"双盘录音机","wing":1,"x":210,"y":690,"d":"M20 598L33 388Q35 361 59 362H350Q378 360 381 393L396 600Q390 650 367 646L266 645Q249 664 150 653L140 646H43Q18 640 20 598Z","mask":"layers/wiretap_reel_mask.svg","highlight":"layers/wiretap_reel_light.svg"},{"id":"tactical_compass","name":"军用罗盘","wing":1,"x":210,"y":1010,"d":"M79 772Q44 737 88 727Q151 712 132 772C245 814 187 989 65 944C-4 911 0 802 79 772Z M203 852L359 713L399 742L390 790L255 938L204 908Z M284 987L303 898L396 928L307 955L295 986Z","mask":"layers/tactical_compass_mask.svg","highlight":"layers/tactical_compass_light.svg"}],"body":["<g transform=\"translate(218 867) scale(1 1.024)\"><defs><radialGradient id=\"dialpaper\"><stop stop-color=\"#ffebbf\"/><stop offset=\"1\" stop-color=\"#e8bd81\"/></radialGradient></defs><circle r=\"76\" fill=\"url(#dialpaper)\" stroke=\"#936133\" stroke-width=\"1.8\"/><circle r=\"71\" fill=\"none\" stroke=\"#4e280e\" stroke-width=\"0.8\"/><g transform=\"rotate(0)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(6)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(12)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(18)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(24)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(30)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(36)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(42)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(48)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(54)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(60)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(66)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(72)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(78)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(84)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(90)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(96)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(102)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(108)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(114)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(120)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(126)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(132)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(138)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(144)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(150)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(156)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(162)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(168)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(174)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(180)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(186)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(192)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(198)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(204)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(210)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(216)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(222)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(228)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(234)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(240)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(246)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(252)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(258)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(264)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(270)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(276)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(282)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(288)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(294)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(300)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(306)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(312)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(318)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(324)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(330)\"><path d=\"M0 -70v6\" stroke=\"#482510\" stroke-width=\"1.6\"/></g><g transform=\"rotate(336)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(342)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(348)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(354)\"><path d=\"M0 -70v3\" stroke=\"#482510\" stroke-width=\"0.7\"/></g><g transform=\"rotate(0)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">XII</text></g></g><g transform=\"rotate(30)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">I</text></g></g><g transform=\"rotate(60)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">II</text></g></g><g transform=\"rotate(90)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">III</text></g></g><g transform=\"rotate(120)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">IV</text></g></g><g transform=\"rotate(150)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">V</text></g></g><g transform=\"rotate(180)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">VI</text></g></g><g transform=\"rotate(210)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">VII</text></g></g><g transform=\"rotate(240)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">VIII</text></g></g><g transform=\"rotate(270)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">IX</text></g></g><g transform=\"rotate(300)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">X</text></g></g><g transform=\"rotate(330)\"><g transform=\"translate(0 -54)\"><text text-anchor=\"middle\" y=\"5.1000000000000005\" fill=\"#301706\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"15\">XI</text></g></g><g transform=\"translate(0 -25)\"><text text-anchor=\"middle\" y=\"2.04\" fill=\"#754817\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"6\">AURORA</text></g><g transform=\"translate(0 29)\"><circle r=\"11\" fill=\"none\" stroke=\"#925f33\" stroke-width=\"0.6\"/><g transform=\"rotate(0)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g transform=\"rotate(30)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g transform=\"rotate(60)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g transform=\"rotate(90)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g transform=\"rotate(120)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g transform=\"rotate(150)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g transform=\"rotate(180)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g transform=\"rotate(210)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g transform=\"rotate(240)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g transform=\"rotate(270)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g transform=\"rotate(300)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g transform=\"rotate(330)\"><path d=\"M0 -11v2\" stroke=\"#825023\"/></g><g class=\"fv-subsec\"><path d=\"M0 2L0 -9\" stroke=\"#8c2618\" stroke-width=\"1.2\" stroke-linecap=\"round\"/><circle r=\"1.4\" fill=\"#5a3213\"/></g></g><circle class=\"fv-watch-ring\" r=\"68\" fill=\"none\" stroke=\"#c98c3a\" stroke-width=\"1\" stroke-dasharray=\"3 6\"/><g data-hand=\"hour\"><path d=\"M-1.4 10L-1.5 -12L-3 -24.8L0 -40L3 -24.8L1.5 -12L1.4 10Z\" fill=\"#271913\" stroke=\"#a56b29\" stroke-width=\".5\"/></g><g data-hand=\"minute\"><path d=\"M-1.4 10L-1.5 -12L-3 -38.44L0 -62L3 -38.44L1.5 -12L1.4 10Z\" fill=\"#271913\" stroke=\"#a56b29\" stroke-width=\".5\"/></g><g class=\"fv-watch-sec\"><path d=\"M0 14L0 -64\" stroke=\"#9c2418\" stroke-width=\"1.1\" stroke-linecap=\"round\"/><circle cy=\"11\" r=\"2.2\" fill=\"#9c2418\"/></g><circle r=\"4\" fill=\"#5a3213\" stroke=\"#dfae5c\" stroke-width=\"1.6\"/></g>","<g transform=\"translate(210 180) scale(1 .98)\"><circle r=\"45\" fill=\"none\" stroke=\"#875022\" stroke-width=\"24\"/><circle r=\"45\" fill=\"none\" stroke=\"#bd894e\" stroke-width=\"21\"/><g transform=\"rotate(-125)\"><g transform=\"translate(0 -44)\"><g transform=\"rotate(125)\"><circle r=\"10.1\" fill=\"#f4d49a\" stroke=\"#42210c\" stroke-width=\"1.6\"/><text text-anchor=\"middle\" y=\"4.42\" fill=\"#371c0f\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"13\">0</text></g></g></g><g transform=\"rotate(-100)\"><g transform=\"translate(0 -44)\"><g transform=\"rotate(100)\"><circle r=\"10.1\" fill=\"#f4d49a\" stroke=\"#42210c\" stroke-width=\"1.6\"/><text text-anchor=\"middle\" y=\"4.42\" fill=\"#371c0f\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"13\">9</text></g></g></g><g transform=\"rotate(-75)\"><g transform=\"translate(0 -44)\"><g transform=\"rotate(75)\"><circle r=\"10.1\" fill=\"#f4d49a\" stroke=\"#42210c\" stroke-width=\"1.6\"/><text text-anchor=\"middle\" y=\"4.42\" fill=\"#371c0f\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"13\">8</text></g></g></g><g transform=\"rotate(-50)\"><g transform=\"translate(0 -44)\"><g transform=\"rotate(50)\"><circle r=\"10.1\" fill=\"#f4d49a\" stroke=\"#42210c\" stroke-width=\"1.6\"/><text text-anchor=\"middle\" y=\"4.42\" fill=\"#371c0f\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"13\">7</text></g></g></g><g transform=\"rotate(-25)\"><g transform=\"translate(0 -44)\"><g transform=\"rotate(25)\"><circle r=\"10.1\" fill=\"#f4d49a\" stroke=\"#42210c\" stroke-width=\"1.6\"/><text text-anchor=\"middle\" y=\"4.42\" fill=\"#371c0f\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"13\">6</text></g></g></g><g transform=\"rotate(0)\"><g transform=\"translate(0 -44)\"><g transform=\"rotate(0)\"><circle r=\"10.1\" fill=\"#f4d49a\" stroke=\"#42210c\" stroke-width=\"1.6\"/><text text-anchor=\"middle\" y=\"4.42\" fill=\"#371c0f\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"13\">5</text></g></g></g><g transform=\"rotate(25)\"><g transform=\"translate(0 -44)\"><g transform=\"rotate(-25)\"><circle r=\"10.1\" fill=\"#f4d49a\" stroke=\"#42210c\" stroke-width=\"1.6\"/><text text-anchor=\"middle\" y=\"4.42\" fill=\"#371c0f\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"13\">4</text></g></g></g><g transform=\"rotate(50)\"><g transform=\"translate(0 -44)\"><g transform=\"rotate(-50)\"><circle r=\"10.1\" fill=\"#f4d49a\" stroke=\"#42210c\" stroke-width=\"1.6\"/><text text-anchor=\"middle\" y=\"4.42\" fill=\"#371c0f\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"13\">3</text></g></g></g><g transform=\"rotate(75)\"><g transform=\"translate(0 -44)\"><g transform=\"rotate(-75)\"><circle r=\"10.1\" fill=\"#f4d49a\" stroke=\"#42210c\" stroke-width=\"1.6\"/><text text-anchor=\"middle\" y=\"4.42\" fill=\"#371c0f\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"13\">2</text></g></g></g><g transform=\"rotate(100)\"><g transform=\"translate(0 -44)\"><g transform=\"rotate(-100)\"><circle r=\"10.1\" fill=\"#f4d49a\" stroke=\"#42210c\" stroke-width=\"1.6\"/><text text-anchor=\"middle\" y=\"4.42\" fill=\"#371c0f\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"13\">1</text></g></g></g></g><g transform=\"translate(277 237)\"><g class=\"fv-call\"><radialGradient id=\"hotlight\"><stop stop-color=\"#fffce0\"/><stop offset=\".19\" stop-color=\"#ffbe40\"/><stop offset=\".48\" stop-color=\"#ff4700\" stop-opacity=\".75\"/><stop offset=\"1\" stop-color=\"#ff4314\" stop-opacity=\"0\"/></radialGradient><circle r=\"29\" fill=\"url(#hotlight)\"/></g></g><g transform=\"translate(105 851) scale(1 .916)\"><defs><radialGradient id=\"compassface\"><stop stop-color=\"#f5dfad\"/><stop offset=\".78\" stop-color=\"#dfb878\"/><stop offset=\"1\" stop-color=\"#ba8a4a\"/></radialGradient></defs><circle r=\"54\" fill=\"url(#compassface)\" stroke=\"#73461a\" stroke-width=\"1.6\"/><circle r=\"49\" fill=\"none\" stroke=\"#573010\" stroke-width=\".7\" stroke-dasharray=\"2 3\"/><g opacity=\".72\"><path d=\"M0 -45L7 -7L45 0L7 7L0 45L-7 7L-45 0L-7 -7Z\" fill=\"#6b4118\"/><path d=\"M0 -32L5 -5L32 0L5 5L0 32L-5 5L-32 0L-5 -5Z\" fill=\"#c89650\" transform=\"rotate(45)\"/></g><g class=\"fv-compass-bezel\"><circle r=\"63\" fill=\"none\" stroke=\"#dfb373\" stroke-width=\"18\"/><g transform=\"rotate(0)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(5.625)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(11.25)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(16.875)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(22.5)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(28.125)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(33.75)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(39.375)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(45)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(50.625)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(56.25)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(61.875)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(67.5)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(73.125)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(78.75)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(84.375)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(90)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(95.625)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(101.25)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(106.875)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(112.5)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(118.125)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(123.75)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(129.375)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(135)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(140.625)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(146.25)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(151.875)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(157.5)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(163.125)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(168.75)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(174.375)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(180)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(185.625)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(191.25)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(196.875)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(202.5)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(208.125)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(213.75)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(219.375)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(225)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(230.625)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(236.25)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(241.875)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(247.5)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(253.125)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(258.75)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(264.375)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(270)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(275.625)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(281.25)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(286.875)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(292.5)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(298.125)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(303.75)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(309.375)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(315)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(320.625)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(326.25)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(331.875)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(337.5)\"><path d=\"M0 -71v6\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(343.125)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(348.75)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(354.375)\"><path d=\"M0 -71v3\" stroke=\"#573010\" stroke-width=\".9\"/></g><g transform=\"rotate(0)\"><g transform=\"translate(0 -59)\"><text text-anchor=\"middle\" y=\"2.72\" fill=\"#aa2117\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"8\">N</text></g></g><g transform=\"rotate(45)\"><g transform=\"translate(0 -59)\"><text text-anchor=\"middle\" y=\"2.72\" fill=\"#44260c\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"8\">NE</text></g></g><g transform=\"rotate(90)\"><g transform=\"translate(0 -59)\"><text text-anchor=\"middle\" y=\"2.72\" fill=\"#44260c\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"8\">E</text></g></g><g transform=\"rotate(135)\"><g transform=\"translate(0 -59)\"><text text-anchor=\"middle\" y=\"2.72\" fill=\"#44260c\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"8\">SE</text></g></g><g transform=\"rotate(180)\"><g transform=\"translate(0 -59)\"><text text-anchor=\"middle\" y=\"2.72\" fill=\"#44260c\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"8\">S</text></g></g><g transform=\"rotate(225)\"><g transform=\"translate(0 -59)\"><text text-anchor=\"middle\" y=\"2.72\" fill=\"#44260c\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"8\">SW</text></g></g><g transform=\"rotate(270)\"><g transform=\"translate(0 -59)\"><text text-anchor=\"middle\" y=\"2.72\" fill=\"#44260c\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"8\">W</text></g></g><g transform=\"rotate(315)\"><g transform=\"translate(0 -59)\"><text text-anchor=\"middle\" y=\"2.72\" fill=\"#44260c\" font-family=\"Georgia,serif\" font-weight=\"bold\" font-size=\"8\">NW</text></g></g></g><g class=\"fv-compass-needle\"><path d=\"M0 -49L6 0L0 6L-6 0Z\" fill=\"#bf261a\" stroke=\"#5c120a\" stroke-width=\"1\"/><path d=\"M0 49L6 0L0 -6L-6 0Z\" fill=\"#2a231f\" stroke=\"#120e0c\" stroke-width=\"1\"/><circle r=\"7.5\" fill=\"#c79144\" stroke=\"#4e2a0c\" stroke-width=\"1.4\"/><circle r=\"3.2\" fill=\"#f5d792\"/></g></g><defs><clipPath id=\"clipleft\"><circle r=\"1\"/></clipPath></defs><g transform=\"translate(121 434) scale(80 69)\" clip-path=\"url(#clipleft)\"><g class=\"fv-reel\"><image href=\"@art1\" x=\"-1.5125\" y=\"-6.2898550724637685\" width=\"5.25\" height=\"15.217391304347826\" preserveAspectRatio=\"none\"/></g></g><defs><clipPath id=\"clipright\"><circle r=\"1\"/></clipPath></defs><g transform=\"translate(295 434) scale(80 69)\" clip-path=\"url(#clipright)\"><g class=\"fv-reel\"><image href=\"@art1\" x=\"-3.6875\" y=\"-6.2898550724637685\" width=\"5.25\" height=\"15.217391304347826\" preserveAspectRatio=\"none\"/></g></g>"]};
const ns='http://www.w3.org/2000/svg';
function layout(side){
 const items=data.filter(a=>a.wing===side);
 const activeLayers=items.map(({id})=>{
  const [cx,cy,cw,ch]=activeClips[id]||[0,0,420,1050];
  return '<defs><clipPath id="fv-ac-'+id+'"><rect x="'+cx+'" y="'+cy+'" width="'+cw+'" height="'+ch+'"/></clipPath></defs><g class="fv-active-layer" data-active-for="'+id+'" clip-path="url(#fv-ac-'+id+')"><image href="'+activeFiles[side]+'" width="420" height="1050" preserveAspectRatio="none"/></g>';
 }).join('');
 const group=items.map(({x,y,id,name,d})=>
  '<g role="button" tabindex="0" focusable="true" class="fv-item" data-prop="'+id+'" aria-label="'+name+'"><path class="fv-hit" d="'+d+'"/><g transform="translate('+x+' '+y+')"><rect class="fv-tag" x="-73" y="-18" width="146" height="36" rx="7"/><text class="fv-name" y="7">'+name+'</text><g class="fv-count" transform="translate('+(name.length*10+16)+' -3)"><circle r="13" fill="#a63020" stroke="#df9360"/><text y="5"></text></g></g></g>').join('');
 return '<svg class="fv-side" role="group" aria-label="'+(side?'通信与军务':'机要与政务')+'" viewBox="0 0 420 1050" preserveAspectRatio="none" xmlns="'+ns+'"><image href="'+files[side]+'" width="420" height="1050" preserveAspectRatio="none"/>'+activeLayers+body[side].replaceAll('@art1',files[1])+group+'</svg>'
}
function mount({host=document.body,onOpen,center,state={}}={}){
 const el=document.createElement('div');el.className='fv-desk';
 el.innerHTML='<button type="button" class="fv-show" aria-expanded="false">办公桌</button><div class="fv-wings"><button type="button" class="fv-back" aria-label="收起办公桌">×</button>'+layout(0)+layout(1)+'</div>';
 host.append(el);
 const $=s=>el.querySelector(s),show=$('.fv-show'),wings=$('.fv-wings'),back=$('.fv-back');
 const ctrl=new AbortController(),listen=(target,event,fn)=>target.addEventListener(event,fn,{signal:ctrl.signal});
 let current={minutes:610,counts:{},playing:false,ringing:false},last,small;
 function resize(){
  const vw=document.documentElement.clientWidth,vh=window.innerHeight;
  const hdr=document.querySelector('header');
  const topPad=hdr?Math.max(0,Math.round(hdr.getBoundingClientRect().bottom)):0;
  const availH=Math.max(200,vh-topPad-8);
  const rect=center?.getBoundingClientRect(),space=rect?Math.min(rect.left,vw-rect.right):vw*.22;
  small=space<214||vh<560||vw<1000;
  const width=Math.min(space-8,availH*.436);
  const height=Math.min(availH,width*2.72);
  el.style.setProperty('--fv-top',topPad+'px');
  el.style.setProperty('--fv-w',Math.max(1,width)+'px');
  el.style.setProperty('--fv-h',Math.max(1,height)+'px');
  el.style.setProperty('--fv-gap',Math.max(0,(space-width)*.64)+'px');
  el.classList.toggle('fv-small',small);
  const rail=small&&document.querySelector('main .rail-btns');
  if(rail){
   if(show.parentNode!==rail)rail.prepend(show);
  }else if(show.parentNode!==el)el.prepend(show);
  if(!small)drawer(false,false);
 }
 function setBackgroundInert(flag){
  for(const node of document.body.children){
   if(node===el||node.tagName==='SCRIPT'||node.tagName==='STYLE'||node.id==='deskFocusOverlay'||node.tagName==='DIALOG')continue;
   node.inert=!!flag;
  }
 }
 function drawer(open,focus=true){
  el.classList.toggle('fv-expanded',open);show.setAttribute('aria-expanded',String(open));
  setBackgroundInert(open);
  if(focus)(open?back:show).focus({preventScroll:true})
 }
 function activate(item){
  last=item;
  DeskSfx.play(item.dataset.prop,'press');
  if(small)drawer(false,false);
  const info=data.find(a=>a.id===item.dataset.prop);
  if(onOpen)onOpen(info.id,info.name);else el.dispatchEvent(new CustomEvent('fv:open',{detail:info,bubbles:true}))
 }
 // 绑定悬停/聚焦/按下时的局部切图变化与专属物理音效
 let hoveredId=null;
 function setPropVisual(id,on,down=false){
  const layer=el.querySelector('[data-active-for="'+id+'"]');
  const item=el.querySelector('[data-prop="'+id+'"]');
  if(layer){layer.classList.toggle('is-on',!!on);layer.classList.toggle('is-down',!!down)}
  if(item){item.classList.toggle('is-down',!!down)}
  el.classList.toggle('fv-hover-'+id,!!on);
  el.classList.toggle('fv-down-'+id,!!down);
 }
 el.querySelectorAll('[data-prop]').forEach(item=>{
  const id=item.dataset.prop;
  listen(item,'pointerenter',()=>{
   hoveredId=id;
   setPropVisual(id,true,false);
   DeskSfx.play(id,'hover');
  });
  listen(item,'pointerleave',()=>{
   if(hoveredId===id)hoveredId=null;
   setPropVisual(id,false,false);
   if(id==='red_phone'||id==='chairman_watch'||id==='tactical_compass')DeskSfx.play(id,'leave');
  });
  listen(item,'pointerdown',()=>{
   DeskSfx.ensureCtx();
   setPropVisual(id,true,true);
  });
  listen(item,'pointerup',()=>{
   setPropVisual(id,hoveredId===id,false);
  });
  listen(item,'focus',()=>setPropVisual(id,true,false));
  listen(item,'blur',()=>{setPropVisual(id,false,false);if(id==='chairman_watch')DeskSfx.stopWatchTick()});
 });
 listen(show,'click',()=>drawer(true));listen(back,'click',()=>drawer(false));
 listen(el,'click',e=>{const item=e.target.closest('[data-prop]');if(item)activate(item)});
 listen(el,'keydown',e=>{
  if(e.key==='Escape'&&el.classList.contains('fv-expanded')){e.preventDefault();drawer(false)}
  if(e.key==='Tab'&&el.classList.contains('fv-expanded')){
   const end=el.querySelector('[data-prop="tactical_compass"]');
   if(e.shiftKey&&e.target===back){e.preventDefault();end.focus()}
   else if(!e.shiftKey&&e.target===end){e.preventDefault();back.focus()}
  }
  const item=e.target.closest('[data-prop]');
  if(item&&['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)activate(item)}
 });
 function update(patch){
  current={...current,...patch};
  const {minutes,playing,ringing,counts}=current;
  for(const [k,a] of [['hour',minutes*.5],['minute',minutes*6]])$('[data-hand="'+k+'"]').setAttribute('transform','rotate('+(a%360)+')');
  el.classList.toggle('fv-running',!!playing);el.classList.toggle('fv-calling',!!ringing);
  let total=0;
  for(const {id,name} of data){
   const num=Math.max(0,Math.floor(Number(counts?.[id])||0)),g=$('[data-prop="'+id+'"]'),badge=g.querySelector('.fv-count');
   badge.style.display=num?'':'none';badge.querySelector('text').textContent=num>9?'9+':String(num);
   g.setAttribute('aria-label',name+(num?'，待办 '+num+' 项':''));total+=num
  }
  show.textContent='办公桌'+(total?' · '+total:'')
 }
 const obs=new ResizeObserver(resize);obs.observe(center||document.documentElement);
 listen(window,'resize',resize);listen(window,'scroll',resize);
 function visibility(){el.classList.toggle('fv-sleep',document.hidden)}
 listen(document,'visibilitychange',visibility);visibility();resize();update(state);
 return {el,update,resize,restoreFocus(){(small?show:last)?.focus({preventScroll:true})},destroy(){DeskSfx.stopWatchTick();setBackgroundInert(false);obs.disconnect();ctrl.abort();show.remove();el.remove()}}
}
window.FederalDeskV3={mount,layout};
})();
