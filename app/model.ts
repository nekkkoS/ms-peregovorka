export const animals = ["Лис", "Медведь", "Заяц", "Енот", "Кот", "Панда", "Волк", "Олень", "Пингвин", "Сова", "Снеговик", "Звездочёт"];
export type Action = "jump" | "throw";
export type Motion = {action:Action; x:number; z:number; yaw:number};
export const boardFrame = {x:0,y:2.15,z:-5.35,width:4.98,height:3.18,depth:.12};
export const goldenTime = 12000;
export const burnTime = 26000;
export type Player = {
  name:string; id:string; avatar:number; x:number; z:number; yaw:number; seat:number; mic:boolean; roast:number;
};
export type Chat = {id:number; name:string; payload:string; sender:string; target:string|null};
export const colors = ["#24273b","#e64239","#1463d2","#12874b","#ef921b","#953bb5","#ffffff"];
export type Stroke = {token:string; color:number; points:number[]};
export type BoardChange = Stroke | {token:string; clear:true};
export const logs = [0,1,2].map(i => (i-1)*1.84);
export const seats = logs.flatMap(angle => [-.72,.72].map(offset => ({
  x: Math.sin(angle)*2.65 + Math.cos(angle)*offset,
  z: -Math.cos(angle)*2.65 + Math.sin(angle)*offset,
  yaw: -angle - Math.atan2(offset,2.65)
})));
