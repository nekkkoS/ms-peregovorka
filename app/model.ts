export const animals = ["Лис", "Медведь", "Заяц", "Енот", "Кот", "Панда"];
export type Player = {
  name:string; id:string; avatar:number; x:number; z:number; yaw:number; seat:number; mic:boolean;
};
export type Chat = {id:number; name:string; payload:string; sender:string; target:string|null};
export const logs = [0,1,2].map(i => (i-1)*1.84);
export const seats = logs.flatMap(angle => [-.72,.72].map(offset => ({
  x: Math.sin(angle)*2.65 + Math.cos(angle)*offset,
  z: -Math.cos(angle)*2.65 + Math.sin(angle)*offset,
  yaw: -angle
})));
