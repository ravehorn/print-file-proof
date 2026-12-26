'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const write=(id,value)=>{$(id).textContent=value};
  const names={
    cove:{title:'Cove',lead:'A tapered rim turns into a broad heel.',text:'One continuous surface runs through the opening.',
      medium:'Limestone study',alt:'Limestone render of an asymmetric loop with a tapered rim and a wide rounded foot.'},
    braid:{title:'Braid',lead:'One strand folds over itself three times.',text:'The narrow sections turn as the loop rises.',
      medium:'Bronze study',alt:'Bronze render of a continuous trefoil with a twisting oval cross-section.'}
  };
  const sets=SillageStudies.models;
  let index=location.hash==='#braid'?1:0,files=false;
  const viewer=new StudyViewer($('canvas'),s=>write('material',s),()=>inspect(false));
  const integer=n=>n.toLocaleString('en-US');
  const current=()=>sets[index];
  const info=()=>names[current().key];
  function show(){
    const d=current(),label=info(),order=String(index+1).padStart(2,'0');
    write('name',label.title);write('lead',label.lead);write('bodycopy',label.text);
    write('order',order);write('current',order);
    const src=d.key+'.jpg';
    if($('studio').getAttribute('src')!==src)$('studio').src=src;
    $('studio').alt=label.alt;
    for(const [i,id] of ['width','depth','height'].entries()){
      write(id,Number(d.extent_mm[i].toFixed(1))+' mm');
    }
    if(viewer.active)viewer.open(d.key);
    else write('material',label.medium);
    document.title=label.title+' · Sillage form studies';
    write('status',label.title+', study '+(index+1)+' of '+sets.length+'. '+label.lead);
  }
  function change(dir){
    index=(index+dir+sets.length)%sets.length;
    show();
    // Allow marked-up links to either study even in a local copy.
    if(location.protocol==='https:' || location.protocol==='http:')history.replaceState(null,'','#'+current().key);
  }
  function inspect(active){
    $('inspect').setAttribute('aria-pressed',String(active));
    $('inspect').querySelector('span').textContent=active?'Studio view':'Inspect in 3D';
    $('studio').hidden=active;
    $('inspection').hidden=!active;
    $('inspection').parentElement.classList.toggle('painting',active);
    if(active){
      viewer.open(current().key);
      $('canvas').focus({preventScroll:true});
      const box=$('inspection').getBoundingClientRect();
      if(box.top<0||box.bottom>innerHeight)$('inspection').scrollIntoView({block:'center'});
    }else{
      viewer.close();write('material',info().medium);
      $('inspect').focus({preventScroll:true});
    }
  }
  function dialog(download){
    files=download;
    const d=current();
    write('modelname',info().title+'  /  '+String(index+1).padStart(2,'0'));
    write('dialogtitle',files?'Download files':'File checks');
    $('links').hidden=!files;
    $('results').hidden=files;
    write('note',files?
      'Each file contains one model. Choose millimetres when opening the unitless STL. The pictured material is a rendering choice.':
      'The geometry was reopened in rhino3dm and Open CASCADE. Both CAD surfaces were checked against points evaluated from the original weighted control net.');
    $('switchdialog').querySelector('span').textContent=files?'File checks':'Download files';
    if(files){
      $('links').replaceChildren();
      for(const [ext,label] of [['3dm','Rhino 8 · 3DM'],['step','STEP · AP214'],['stl','STL · binary']]){
        const meta=d.files[ext];
        const a=document.createElement('a');
        a.className='option';a.href='models/'+meta.file;a.download=meta.file;
        const b=document.createElement('b'),small=document.createElement('small');
        b.textContent=label;
        small.textContent=meta.bytes<1e6?Math.round(meta.bytes/1000)+' kB':(meta.bytes/1e6).toFixed(1)+' MB';
        a.append(b,small,$('download').querySelector('svg').cloneNode(true));
        $('links').appendChild(a);
      }
    }else{
      $('findings').replaceChildren();
      for(const [label,detail] of [
        ['Rhino 8 and STEP','One closed solid each'],
        ['NURBS surface','Cubic · periodic in U, V'],
        ['Points compared per format',integer(d.samples)],
        ['Largest sampled error',Math.max(d.rhino_error,d.step_error)<1e-6?'< 0.000001 mm':'See check data'],
        ['STL mesh',integer(d.triangles)+' triangles'],
        ['STL open edges','0'],
        ['STL self-intersections',String(d.cg_intersections)],
        ['STL interpolation bound','< '+(Math.ceil(d.total_bound_mm*100)/100).toFixed(2)+' mm']
      ]){
        const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
        dt.textContent=label;dd.textContent=detail;div.append(dt,dd);$('findings').appendChild(div);
      }
    }
    if(!$('modal').open)$('modal').showModal();
    $('modal').scrollTop=0;$('cancel').focus({preventScroll:true});
  }
  $('prev').addEventListener('click',()=>change(-1));
  $('next').addEventListener('click',()=>change(1));
  $('inspect').addEventListener('click',()=>inspect(!viewer.active));
  $('report').addEventListener('click',()=>dialog(false));
  $('download').addEventListener('click',()=>dialog(true));
  $('switchdialog').addEventListener('click',()=>dialog(!files));
  $('cancel').addEventListener('click',()=>$('modal').close());
  $('modal').addEventListener('click',e=>{if(e.target===$('modal'))$('modal').close()});
  window.addEventListener('hashchange',()=>{index=location.hash==='#braid'?1:0;show()});
  window.addEventListener('keydown',e=>{
    if($('modal').open||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return;
    if(e.key==='Escape'&&viewer.active){inspect(false);return}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      change(e.key==='ArrowRight'?1:-1);e.preventDefault();
    }
  });
  show();
})();
