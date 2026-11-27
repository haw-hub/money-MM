// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
describe("service worker privacy boundary",() => {
  it("never intercepts private API, auth requests, or cross-origin resources",() => {
    const events: Record<string, (event: unknown) => void> = {};
    runInNewContext(readFileSync("public/sw.js","utf8"),{URL,self:{location:{origin:"https://money.example"},addEventListener:(name:string,handler:(event:unknown)=>void)=>{events[name]=handler;}}});
    for(const pathname of ["/api/profile","/api/auth/login","/app?_rsc=private","/auth/callback?code=secret","https://other.example/icons/icon.svg"]) {
      const respondWith = vi.fn();
      events.fetch({request:{method:"GET",url:pathname.startsWith("https")?pathname:`https://money.example${pathname}`,mode:"cors"},respondWith});
      expect(respondWith).not.toHaveBeenCalled();
    }
  });
  it("precache contains only public offline assets",async () => {
    const events: Record<string, (event: unknown) => void> = {};
    const addAll=vi.fn().mockResolvedValue(undefined);
    runInNewContext(readFileSync("public/sw.js","utf8"),{URL,self:{skipWaiting:vi.fn(),addEventListener:(name:string,handler:(event:unknown)=>void)=>{events[name]=handler;}},caches:{open:async()=>({addAll})}});
    let pending:Promise<void>|undefined;
    events.install({waitUntil:(promise:Promise<void>)=>{pending=promise;}});
    await pending;
    expect(addAll).toHaveBeenCalledWith(["/offline.html","/icons/icon.svg","/icons/icon-192.png","/icons/icon-512.png"]);
  });
});
