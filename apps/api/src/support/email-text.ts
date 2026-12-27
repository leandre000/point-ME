/** What people write may hold a phone number, a code, a map link or an exact place. None of that goes out by email. */
export const emailText = (text: string): string => text
  .replace(/https?:\/\/\S+|\bwww\.\S+|\bgeo:\S+/gi, '[link]')
  .replace(/-?\d{1,3}\.\d{4,}/g, '[place]')
  .replace(/\+?\d(?:[\s().-]?\d){5,}/g, '[number]')
  .replace(/(?<!\d)\d{4,5}(?!\d)/g, '[number]');
