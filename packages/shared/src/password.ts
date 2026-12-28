/** Longer is better than stranger. A super admin's opens everything, so it is longer. */
export const PASSWORD_MIN = 10;
export const SUPER_PASSWORD_MIN = 14;
export const PASSWORD_MAX = 200;
/** How long the staff pages stay open for a super admin after their password. */
export const STAFF_OPEN_HOURS = 8;

export type PasswordProblem = 'PASSWORD_SHORT' | 'PASSWORD_SHORT_STAFF' | 'PASSWORD_LONG' | 'PASSWORD_COMMON';

/** What leaked lists are made of: these words with numbers, signs or letters swapped for look-alikes. */
const COMMON = 'ilove love password passwort motdepasse passw passcode ijambobanga letmein welcome iloveyou admin administrator superadmin login master secret changeme default qwerty qwertyuiop qwertyui azerty azertyuiop asdfghjkl asdfgh zxcvbnm zxcvbn qazwsx qazwsxedc trustno superman batman spiderman dragon monkey football baseball basketball princess sunshine shadow michael jennifer jordan charlie computer internet whatever freedom starwars pokemon samsung iphone google facebook instagram whatsapp liverpool arsenal chelsea barcelona manchester manchesterunited realmadrid jesus jesuschrist godisgood blessed church family mother father brother sister loveyou mylove hello murakoze mwaramutse amakuru rwanda rwandan kigali kimironko nyamirambo remera kacyiru gisozi gasabo kicukiro nyarugenge umuganda amahoro imana urukundo bonjour soleil doudou loulou chouchou jetaime marseille pointme pointmerw worker client test testing tester example sample user username guest root access temp temporary january february march april june july august september october november december monday tuesday wednesday thursday friday saturday sunday summer winter spring autumn'.split(' ');
const LOOKS: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };
const RUNS = ['0123456789012345678901234567890', '9876543210987654321098765432109', 'abcdefghijklmnopqrstuvwxyzabcdefghijkl', 'qwertyuiopasdfghjklzxcvbnm', 'azertyuiopqsdfghjklmwxcvbn', '1q2w3e4r5t6y7u8i9o0p', '1qaz2wsx3edc4rfv5tgb6yhn7ujm'];

const letters = (s: string) => s.replace(/[^a-z]/g, '');
/** One short piece again and again, such as "abcabcabcabc" or "1111111111". */
const repeats = (s: string) => [1, 2, 3, 4, 5, 6].some((n) => s.length >= n * 2 && s === s.slice(0, n).repeat(Math.ceil(s.length / n)).slice(0, s.length));
/** What is left when known words are taken out, so "Kigali2026!" and "ilovekigali" have almost nothing of their own. */
function own(s: string, words: string[]): number { let rest = s; for (const w of words) rest = rest.split(w).join(''); return rest.length; }

/** Null when the password is fine. Nothing is sent anywhere to decide this. */
export function passwordProblem(password: string, about: { email?: string; name?: string; min?: number } = {}): PasswordProblem | null {
  const min = about.min ?? PASSWORD_MIN;
  if ([...password].length < min) return min > PASSWORD_MIN ? 'PASSWORD_SHORT_STAFF' : 'PASSWORD_SHORT';
  if (password.length > PASSWORD_MAX) return 'PASSWORD_LONG';
  const low = password.toLowerCase();
  const plain = low.replace(/\s/g, '');
  if (repeats(plain) || RUNS.some((r) => r.includes(plain)) || new Set(plain).size < 5) return 'PASSWORD_COMMON';
  const mine = [about.email?.split('@')[0] ?? '', ...(about.name ?? '').split(/\s+/)].map((x) => letters(x.toLowerCase())).filter((x) => x.length > 3);
  const words = [...mine, ...COMMON].sort((a, b) => b.length - a.length);
  const swapped = letters([...plain].map((c) => LOOKS[c] ?? c).join(''));
  // Numbers and signs around a known word are what people add first, and what lists try first. Real words of one's own remain.
  if (letters(plain).length > 3 && (own(letters(plain), words) < 3 || own(swapped, words) < 3)) return 'PASSWORD_COMMON';
  // A phone number is known to everyone who ever called.
  const digits = plain.replace(/\D/g, '');
  if (!letters(plain) && (/^(?:250)?0?7[2389]\d{7}$/.test(digits) || RUNS.some((r) => digits.length > 7 && r.includes(digits.slice(0, 8))))) return 'PASSWORD_COMMON';
  return null;
}
