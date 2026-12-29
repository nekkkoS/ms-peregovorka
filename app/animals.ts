import * as T from "three";

const fur = ["#ee792e","#995338","#e6d5c6","#878181","#dab27e","#f1e5cb"];
const scarf = ["#25877b","#d74e38","#a362bf","#3a80b6","#b24232","#498955"];
const dark = "#30212b";
const white = "#fff0d6";
const ball = new T.SphereGeometry(1,24,18);

export function animal(kind:number) {
  const body = new T.Group();
  const head = new T.Group();
  head.position.y = 1.24;
  body.add(head);
  const shade = fur[kind];
  const trim = [dark,"#6e3723","#dfb1b1",dark,"#996443",dark][kind];
  function shape(parent:T.Group,c:string,x:number,y:number,z:number,w:number,h:number,d:number) {
    const mesh = new T.Mesh(ball,new T.MeshStandardMaterial({color:c,roughness:1}));
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    parent.add(mesh);
    return mesh;
  }
  const face = (c:string,...args:[number,number,number,number,number,number]) => shape(head,c,...args);
  const part = (c:string,...args:[number,number,number,number,number,number]) => shape(body,c,...args);
  part(shade,0,.55,0,.39,.48,.33);
  part(white,0,.47,.17,.27,.34,.19);
  const legs:T.Mesh[] = [];
  for(const s of [-1,1]) {
    legs.push(part(trim,s*.19,.19,.08,.16,.2,.19));
    part(shade,s*.36,.57,.06,.135,.27,.15).rotation.z=s*.38;
    part(trim,s*.42,.42,.07,.13,.13,.14);
    if (kind===2) {
      face(shade,s*.29,.62,-.03,.16,.42,.13).rotation.z=-s*.24;
      face("#e68d89",s*.31,.63,.066,.095,.32,.065).rotation.z=-s*.24;
    } else if (kind===0 || kind===4) {
      const ear = new T.Mesh(new T.ConeGeometry(.24,.49,16), new T.MeshStandardMaterial({color:trim}));
      ear.position.set(s*.43,.41,0);
      ear.rotation.z=-s*.35;
      head.add(ear);
      face("#f3a08a",s*.43,.39,.115,.12,.17,.085).rotation.z=-s*.35;
    } else {
      face(trim,s*.43,.36,-.035,.236,.228,.14);
      if(kind!==5) face("#e99979",s*.43,.36,.075,.14,.14,.065);
    }
  }
  face(shade,0,0,0,.65,.53,.51);
  if(kind===0 || kind===3) {
    for(const s of [-1,1]) {
      face(white,s*.32,-.17,.25,.326,.225,.205).rotation.z=s*.35;
      face(white,s*.515,-.119,.14,.21,.12,.17).rotation.z=s*.32;
    }
  }
  for(const s of [-1,1]) {
    if(kind===3 || kind===5) face(dark,s*.265,.02,.432,.197,.155,.059).rotation.z=-s*.35;
    face(dark,s*.244,.04,.474,.058,.086,.042);
    face("#ffffff",s*.23,.073,.511,.016,.018,.009);
    face("#ed8d79",s*.39,-.102,.414,.079,.037,.024);
    if(kind===4) {
      for(let i=-1;i<=1;i++) face(trim,s*.48,-.105+i*.061,.34,.139,.012,.018).rotation.z=s*i*.18;
    }
  }
  face(kind===1?"#e7b084":white,0,-.156,.433,.215,.145,.129);
  face(dark,0,-.089,.553,.079,.052,.045);
  for (const s of [-1,1]) face(dark,s*.039,-.174,.561,.053,.013,.01).rotation.z=s*.35;
  if(kind===0 || kind===3 || kind===4) {
    part(shade,.37,.4,-.22,.184,.4,.166).rotation.z=-.83;
    part(kind===0?white:trim,.64,.65,-.24,.171,.24,.16).rotation.z=-.75;
  }
  const knot = part(scarf[kind],0,.825,0,.426,.12,.37);
  knot.rotation.x=.13;
  part(scarf[kind],.19,.675,.318,.103,.24,.055).rotation.z=.34;
  part("#f6bd67",.24,.541,.342,.103,.026,.05).rotation.z=.34;
  return {body,head,legs};
}
