// An owned helper double: no registration, native process, permission dialog or OS change.
import assert from 'node:assert/strict';
import computerUse from '../extensions/computer-use.ts';
import { ensureMacosReady } from '../src/platform/macos/permissions.ts';
import { macosHelper } from '../src/platform/macos/helper.ts';
import { REQUIRED_PLATFORM_INVARIANTS } from '../src/platform/architecture.ts';
const handlers = {}, probes = [], phases = [[false,false], [true,false], [true,true]];
let helperTouches = 0;
macosHelper.ensureInstalled = async () => { helperTouches++; };
macosHelper.ensureDaemon = async () => true;
macosHelper.ensureProtocol = async () => ({architectureVersion:1, invariants:REQUIRED_PLATFORM_INVARIANTS});
macosHelper.command = async () => { throw Error('A shared recheck must not launch or restart a helper'); };
macosHelper.daemonCommand = async (command, args) => {
  assert.equal(command, 'checkPermissions'); assert.ok(args.freshNonce); probes.push(args.freshNonce);
  const [accessibility,screenRecordingCapturable] = phases.shift();
  return {freshNonce:args.freshNonce,accessibility,screenRecordingCapturable,screenRecordingPreflight:true,source:{attribution:'helper-app',pid:77}};
};
const ctx = {cwd:process.cwd(), sessionManager:{getBranch:()=>[]},hasUI:true,
  ui:{select(){throw new Error('ordinary select cannot authorize verified repair');},notify(){}},
  async waitForMacPermissionRepair(facts, check){
    assert.deepEqual(facts,{pid:77,missing:['accessibility','screenRecording']});
    assert.equal(await check(),false); assert.equal(await check(),true); return true;
  }};
computerUse({registerTool(){},registerCommand(){},on:(event,fn)=>{handlers[event]=fn;}});
await handlers.session_start({},ctx);
assert.equal(helperTouches,0); assert.equal(probes.length,0);
const ready=await ensureMacosReady(ctx,{permissionStatus:undefined,lastPermissionCheckAt:0});
assert.ok(ready.permissionStatus.accessibility && ready.permissionStatus.screenRecording);
assert.equal(new Set(probes).size,3); assert.equal(phases.length,0);
console.log('PASS unused session stays quiet; fresh helper result, partial repair, independent worker verification; no permission mutation');
