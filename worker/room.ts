import { z } from "zod";
import {animals} from "../app/model";

const uuid = z.string().uuid();
const requestSchema = z.object({
  id: uuid, secret: uuid, name: z.string().trim().min(1).max(20),
  avatar: z.number().int().min(0).max(animals.length-1),
  x: z.number().int().min(-650).max(650),
  z: z.number().int().min(-650).max(650),
  yaw: z.number().int().min(-315).max(315),
  seat: z.number().int().min(-1).max(5),
  roast: z.number().int().min(0).max(60000).default(0),
  boardCursor: z.number().int().nonnegative().default(0),
  strokes: z.array(z.union([z.object({
    token: uuid,
    color: z.number().int().min(0).max(6),
    points: z.array(z.number().int().min(0).max(1200)).min(2).max(256).refine(p=>p.length%2===0),
  }), z.object({token:uuid,clear:z.literal(true)})])).max(16).default([]),
  mic: z.boolean(), cursor: z.number().int().nonnegative(),
  leave: z.boolean().optional(),
  action: z.enum(["jump","throw"]).optional(),
  message: z.string().trim().min(1).max(400).optional(),
  signals: z.array(z.object({
    target: uuid, data: z.string().max(16000)
  })).max(16).default([]),
});

export async function room(request: Request, db: D1Database) {
  const reply = (data: unknown, status = 200) => Response.json(data, {
    status, headers: {"Cache-Control": "no-store"}
  });
  if (request.method !== "POST" || request.headers.get("Sec-Fetch-Site") === "cross-site") {
    return reply({}, 403);
  }
  const body = await request.text();
  if (body.length > 100000) return reply({}, 413);
  let data:unknown;
  try { data=JSON.parse(body); } catch { return reply({},400); }
  const parsed = requestSchema.safeParse(data);
  if (!parsed.success) return reply({}, 400);
  const p = parsed.data;
  const now = Date.now();
  if (p.leave) {
    await db.prepare("DELETE FROM players WHERE id=? AND secret=?").bind(p.id,p.secret).run();
    return reply({});
  }
  const update = db.prepare(`
    INSERT INTO players(id,secret,name,avatar,x,z,yaw,seat,mic,seen,roast)
    SELECT ?,?,?,?,?,?,?,?,?,?,?
    WHERE EXISTS (SELECT 1 FROM players WHERE id=?)
       OR (SELECT count(*) FROM players WHERE seen>?) < 10
    ON CONFLICT(id) DO UPDATE SET x=excluded.x,z=excluded.z,yaw=excluded.yaw,
      seat=excluded.seat,mic=excluded.mic,seen=excluded.seen,roast=excluded.roast
    WHERE players.secret=excluded.secret
  `).bind(p.id,p.secret,p.name,p.avatar,p.x,p.z,p.yaw,p.seat,+p.mic,now,p.seat===-1?0:p.roast,p.id,now-12000);
  const result = await update.run();
  if (!result.meta.changes) return reply({error:"В комнате уже 10 участников"},409);

  const insert = (target:string|null, payload:string) =>
    db.prepare("INSERT INTO events(sender,target,name,payload,created) VALUES(?,?,?,?,?)")
      .bind(p.id,target,p.name,payload,now);
  const queries = p.signals.map(s => insert(s.target,s.data));
  for(const s of p.strokes){
    queries.push(db.prepare("INSERT OR IGNORE INTO strokes(token,path,created) VALUES(?,?,?)")
      .bind(s.token,JSON.stringify(s),now));
    if("clear" in s){
      queries.push(db.prepare("DELETE FROM strokes WHERE id < (SELECT id FROM strokes WHERE token=?)").bind(s.token));
    }
  }
  if(p.action){
    queries.push(insert("motion",JSON.stringify({action:p.action,x:p.x,z:p.z,yaw:p.yaw})));
  }
  if (p.message) queries.push(insert(null,p.message));
  if (Math.random() < 0.04) {
    queries.push(db.prepare("DELETE FROM strokes WHERE created<?").bind(now-86400000));
    queries.push(db.prepare("DELETE FROM players WHERE seen<?").bind(now-12000));
    queries.push(db.prepare("DELETE FROM events WHERE created<? OR (target IS NOT NULL AND created<?)")
      .bind(now-3600000,now-30000));
  }
  queries.push(db.prepare("SELECT id,name,avatar,x,z,yaw,seat,mic,roast FROM players WHERE seen>? ORDER BY id").bind(now-12000));
  queries.push(db.prepare(`
    SELECT id,sender,name,payload,target FROM events
    WHERE id>? AND (target=? OR (target IS NULL AND created>?) OR (target='motion' AND created>?))
    ORDER BY id LIMIT 100
  `).bind(p.cursor,p.id,now-3600000,now-1600));
  queries.push(db.prepare("SELECT id,path FROM strokes WHERE id>? AND created>? ORDER BY id LIMIT 250").bind(p.boardCursor,now-86400000));
  const results = await db.batch(queries);
  return reply({players:results.at(-3)?.results,events:results.at(-2)?.results,strokes:results.at(-1)?.results});
}
