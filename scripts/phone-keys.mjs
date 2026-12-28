// Locks the emulator and wakes it for the alerts test: http://127.0.0.1:4555/sleep and /wake.
// Maestro's own lock key does nothing on an emulator, and its power key turns a phone off that is already on.
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { promisify } from 'node:util';

const run = promisify(execFile);
const adb = async (...args) => (await run('adb', ['shell', ...args], { maxBuffer: 64 * 1024 * 1024 })).stdout;
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
const awake = async () => /mWakefulness=Awake/.test(await adb('dumpsys', 'power'));
// Only the power button locks at once. Any other way Android waits a while.
async function sleep() {
  await adb('locksettings', 'set-disabled', 'false'); await adb('settings', 'put', 'secure', 'lock_screen_lock_after_timeout', '0');
  if (await awake()) await adb('input', 'keyevent', 'KEYCODE_POWER');
  await pause(3000); return !(await awake());
}
async function wake() {
  await adb('svc', 'power', 'stayon', 'true'); await adb('input', 'keyevent', 'KEYCODE_WAKEUP'); await pause(3000);
  const says = (await adb('dumpsys', 'window')).split('\n').concat((await adb('dumpsys', 'window', 'policy')).split('\n')).filter((l) => /keyguard|showing=/i.test(l)).map((l) => l.trim());
  const locked = says.some((l) => /(keyguardShowing|showing|mDreamingLockscreen|mShowingLockscreen)=true/i.test(l));
  if (!locked) console.log('No lock screen. The phone says:\n' + [...new Set(says)].slice(0, 30).join('\n'));
  return locked;
}
/** The address only picks between the two. It never names what runs. */
async function answer(address) {
  if (address === '/sleep') return sleep();
  if (address === '/wake') return wake();
  return false;
}
createServer(async (req, res) => {
  const ok = await answer(req.url).catch((e) => { console.log(e.message); return false; });
  res.writeHead(ok ? 200 : 500).end();
}).listen(4555, '127.0.0.1');
