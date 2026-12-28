// Puts the emulator to sleep and wakes it for the alerts test: http://127.0.0.1:4555/sleep and /wake.
// Maestro's own lock key does nothing on an emulator, and its power key turns a phone off that is already on.
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { promisify } from 'node:util';

const run = promisify(execFile);
const adb = async (...args) => (await run('adb', ['shell', ...args])).stdout;
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
const steps = {
  '/sleep': async () => { await adb('input', 'keyevent', 'KEYCODE_SLEEP'); await pause(2000); return !/mWakefulness=Awake/.test(await adb('dumpsys', 'power')); },
  '/wake': async () => { await adb('svc', 'power', 'stayon', 'true'); await adb('input', 'keyevent', 'KEYCODE_WAKEUP'); await pause(2000); return /(isKeyguardShowing|mDreamingLockscreen|showing)=true/.test(await adb('dumpsys', 'window')); },
};
createServer(async (req, res) => {
  const ok = await steps[req.url]?.().catch(() => false);
  res.writeHead(ok ? 200 : 500).end();
}).listen(4555, '127.0.0.1');
